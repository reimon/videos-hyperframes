"""Durable, project-scoped local jobs with content keys and explicit reconciliation."""
import json
import os
import subprocess
import sys
import time
import threading
import uuid
from pathlib import Path
from .common import atomic, digest, file_map, identity, identifier, local, locked, now, read, require, sha, input_snapshot


def order(spec):
    rows=spec['stages']; by_id={identifier(s['id']):s for s in rows}
    require(len(rows)==len(by_id),'Duplicate stage IDs')
    result=[]; visiting=set(); seen=set()
    def visit(k):
        require(k in by_id,'Unknown dependency: '+k)
        require(k not in visiting,'Dependency cycle')
        if k in seen:return
        visiting.add(k)
        for dep in by_id[k].get('deps',[]):visit(dep)
        visiting.remove(k);seen.add(k);result.append(by_id[k])
    for k in by_id:visit(k)
    return result


def outputs_valid(directory, result):
    return result.get('status')=='completed' and all(
        local(directory,n).is_file() and sha(local(directory,n))==h
        for n,h in result['outputs'].items())


def worker(request_path):
    request_path=Path(request_path);d=request_path.parent
    with locked(d/'worker.lock'):
        if (d/'result.json').exists():return read(d/'result.json')
        req=read(request_path)
        atomic(d/'started.json',{'pid':os.getpid(),'at':now(),'token':req['token']})
        try:
            require(input_snapshot(req['project'],req['input_spec'])==req['input_snapshot'],
                    'Inputs changed before stage execution')
            with (d/'stdout.log').open('wb') as out,(d/'stderr.log').open('wb') as err:
                proc=subprocess.run(req['argv'],cwd=req['cwd'],stdout=out,stderr=err,check=False)
            require(proc.returncode==0,'Command exit '+str(proc.returncode))
            require(input_snapshot(req['project'],req['input_spec'])==req['input_snapshot'],
                    'Inputs changed while stage was running')
            require(all(sha(local(req['project'],n))==h for n,h in req.get('dependency_files',{}).items()),
                    'Dependency outputs changed while stage was running')
            result={'status':'completed','outputs':file_map(d,req['outputs']),'finished_at':now()}
        except Exception as exc:
            result={'status':'failed','error':str(exc),'finished_at':now()}
        result['token']=req['token'];atomic(d/'result.json',result)
        return result


def busy(directory):
    try:
        with locked(Path(directory)/'worker.lock',blocking=False):return False
    except BlockingIOError:return True


def run(project, spec_path, wait_seconds=0, retry_failed=False):
    project=Path(project).resolve();spec=read(local(project,spec_path));ident=identity(project)
    require(spec.get('schema_version')==1,'Unknown pipeline schema')
    require(spec.get('project_id')==ident['id'],'Pipeline belongs to another project')
    state_path=project/'.radar/pipeline.json';deadline=time.monotonic()+wait_seconds
    with locked(project/'.radar/pipeline.lock',blocking=False):
        state=read(state_path) if state_path.exists() else {'project':ident,'stages':{},'events':[]}
        require(state['project']==ident,'Pipeline state belongs to another project')
        ready={};summary=[]
        for stage in order(spec):
            sid=stage['id'];deps=stage.get('deps',[])
            if any(dep not in ready for dep in deps):
                summary.append({'stage':sid,'status':'blocked-dependency'});continue
            require(stage.get('effect','local')=='local','External/paid/publication jobs are not automatic pipeline stages')
            require(isinstance(stage.get('argv'),list) and stage['argv'] and all(isinstance(a,str) for a in stage['argv']), 'argv must be an argument list')
            require(bool(stage.get('outputs')),'Declare at least one output')
            for output in stage['outputs']:
                require(not Path(output).is_absolute() and output.split('/')[0] not in
                        ('request.json','result.json','worker.lock','started.json','stdout.log','stderr.log'), 'Reserved output')
                local(project,output)
            input_spec={k:stage[k] for k in ('inputs','input_set') if k in stage}
            inputs=input_snapshot(project,input_spec)
            dep_fps={dep:{'key':ready[dep]['key'],
                         'outputs':read(Path(ready[dep]['attempt_dir'])/'result.json')['outputs']}
                     for dep in deps}
            toolkit={str(f.relative_to(Path(__file__).parents[1])):sha(f)
                     for f in Path(__file__).parents[1].rglob('*.py')}
            key=digest({'project':ident,'definition':stage,'inputs':inputs,'dependencies':dep_fps,
                        'toolkit':toolkit})
            record=state['stages'].get(sid)
            if record and record['key']!=key:
                # Do not start a successor until the previous execution is resolved.
                last=Path(record['attempt_dir'])
                require((last/'result.json').exists() or record.get('reconciled')=='failed',
                        f'{sid}: previous inputs changed while outcome remains unresolved')
                state['events'].append({'at':now(),'stage':sid,'invalidated_key':record['key']})
                record=None
            job=project/'.radar/jobs'/sid/key
            if record is None:
                # A previous valid content-addressed result can be reused after reverting inputs.
                candidates=sorted(job.glob('*/result.json'),reverse=True) if job.exists() else []
                hit=next((x for x in candidates if outputs_valid(x.parent,read(x))),None)
                record={'key':key,'attempt':int(hit.parent.name) if hit else 0,
                        'attempt_dir':str(hit.parent) if hit else '', 'status':'cached' if hit else 'pending'}
                state['stages'][sid]=record
            d=Path(record['attempt_dir']) if record['attempt_dir'] else None
            if d and (d/'result.json').exists():
                result=read(d/'result.json')
                if outputs_valid(d,result):
                    record['status']='completed';ready[sid]=record
                    summary.append({'stage':sid,'status':'cached','key':key});continue
                record['status']='failed' if result['status']=='failed' else 'invalid-output'
                if not retry_failed:
                    summary.append({'stage':sid,'status':record['status'],'error':result.get('error','Output bytes changed')});continue
            elif d:
                if record.get('reconciled')!='failed':
                    record['status']='running' if busy(d) else 'unknown'
                    summary.append({'stage':sid,'status':record['status'],'job':str(d)});continue
                if not retry_failed:
                    summary.append({'stage':sid,'status':'failed-reconciled'});continue
            attempt=record['attempt']+1;d=job/str(attempt);d.mkdir(parents=True,exist_ok=False)
            argv=[]
            for arg in stage['argv']:
                arg=arg.replace('{project}',str(project)).replace('{job}',str(d))
                for dep in deps:arg=arg.replace('{dep:'+dep+'}',ready[dep]['attempt_dir'])
                argv.append(arg)
            req={'token':uuid.uuid4().hex,'argv':argv,'cwd':str(d),'project':str(project),
                 'input_snapshot':inputs,'input_spec':input_spec,'outputs':stage['outputs'],
                 'dependency_files':{str((Path(ready[dep]['attempt_dir'])/n).relative_to(project)):h
                                     for dep in deps for n,h in dep_fps[dep]['outputs'].items()}}
            atomic(d/'request.json',req)
            record.update(attempt=attempt,attempt_dir=str(d),status='launching');record.pop('reconciled',None)
            atomic(state_path,state)  # Durable intent before spawning. Unknown is never auto-replayed.
            cli=Path(__file__).resolve().parents[1]/'workflow.py'
            with (d/'worker.log').open('ab') as log:
                proc=subprocess.Popen([sys.executable,str(cli),'worker',str(d/'request.json')],
                                      stdout=log,stderr=log,start_new_session=True)
            threading.Thread(target=proc.wait,daemon=True).start()
            record.update(pid=proc.pid,status='running');atomic(state_path,state)
            while time.monotonic()<deadline and not (d/'result.json').exists():time.sleep(.05)
            if (d/'result.json').exists():
                finished=read(d/'result.json')
                if outputs_valid(d,finished):
                    record['status']='completed';ready[sid]=record
                else:record['status']='failed' if finished['status']=='failed' else 'invalid-output'
            summary.append({'stage':sid,'status':record['status'],'key':key,'job':str(d)})
        atomic(state_path,state)
        return {'project':ident,'stages':summary,'complete':len(ready)==len(spec['stages'])}


def configure(project,media,out='pipeline.json',manifest='episode.json',replace=False):
    project=Path(project).resolve();m=read(local(project,manifest));cli=Path(__file__).parents[1]/'workflow.py'
    target=local(project,out);require(replace or not target.exists(),'Pipeline spec exists; edit it explicitly')
    source_files=[manifest]
    qa_inputs=[manifest,media]
    spec={'schema_version':1,'project_id':project.name,'stages':[
       {'id':'manifest','deps':[],'effect':'local','inputs':source_files,'input_set':{'kind':'episode','manifest':manifest},'outputs':['manifest-check.json'],
        'argv':[sys.executable,str(cli),'--project','{project}','--result','{job}/manifest-check.json','manifest-check','--manifest',manifest]},
       {'id':'qa','deps':['manifest'],'effect':'local','inputs':qa_inputs,'input_set':{'kind':'episode','manifest':manifest},'outputs':['qa.json'],
        'argv':[sys.executable,str(cli),'--project','{project}','qa','--manifest',manifest,'--media',media,'--out','{job}/qa.json']}],
       'note':'No render, paid generation or publication. Register the completed QA receipt separately.'}
    atomic(target,spec);return spec


def reconcile(project,stage,evidence):
    require(evidence.strip(),'Record inspection evidence before retry')
    p=Path(project)/'.radar/pipeline.json'
    with locked(Path(project)/'.radar/pipeline.lock',blocking=False):
        state=read(p);require(state['project']==identity(project),'Wrong project')
        item=state['stages'][stage];d=Path(item['attempt_dir'])
        require(not busy(d),'Worker is still running')
        require(not (d/'result.json').exists(),'A result exists; inspect it with pipeline run')
        # Worker death does not prove its child command stopped. Explicit inspection is required.
        item['reconciled']='failed';item['status']='failed';item['evidence']=evidence
        state['events'].append({'at':now(),'stage':stage,'reconciled':'failed','evidence':evidence})
        atomic(p,state);return item
