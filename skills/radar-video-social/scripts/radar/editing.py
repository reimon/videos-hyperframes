"""Reviewable transcript edit plans. Derived media never replaces the original."""
import json
import os
import re
import subprocess
from pathlib import Path
from .common import atomic, digest, file_map, identity, identifier, local, locked, now, read, require, sha
from .manifest import norm


def word_list(data):
    words=data if isinstance(data,list) else data.get('words')
    if words is None:words=[w for s in data['segments'] for w in s.get('words',[])]
    return [{'text':w.get('text',w.get('word','')).strip(),'start':float(w['start']),'end':float(w['end'])} for w in words]


def suggest(words,threshold=.8):
    result=[]
    for i in range(len(words)-1):
        if words[i+1]['start']-words[i]['end']>threshold:
            result.append({'kind':'pause','start':words[i]['end'],'end':words[i+1]['start'],
                           'reason':'Gap between ASR words; may be an intentional pause','selected':False})
    # Exact repeated sentences/phrases are candidates, never automatic deletion or a quality ranking.
    seen={};tokens=[norm(w['text']) for w in words]
    for i in range(max(0,len(words)-3)):
        phrase=tuple(tokens[i:i+4])
        if phrase in seen and i-seen[phrase]>=4:
            a=seen[phrase]
            result.append({'kind':'possible-repeat','word_ranges':[[a,a+3],[i,i+3]],
                           'text':' '.join(w['text'] for w in words[i:i+4]),'selected':False,
                           'take_candidates':[{'start':words[n]['start'],'end':words[n+3]['end'],
                                               'text':' '.join(w['text'] for w in words[n:n+4])} for n in (a,i)],
                           'preferred_take':None,
                           'reason':'Same four words; compare takes and context manually. No best take inferred.'})
        else:seen[phrase]=i
    return result


def tool_files(helper):
    helper=Path(helper).resolve();require(helper.is_file(),'Installed transcript-cut helper is missing')
    files=[helper]+sorted((helper.parent/'lib').glob('*.mjs'))
    return {str(p):sha(p) for p in files}


def create(project,media,transcript,out,helper,options=None):
    project=Path(project).resolve();options=options or {};words=word_list(read(local(project,transcript)))
    require(bool(words),'Empty transcript')
    allowed={'remove','removeWords','removeFillers','cutSilence','keep'}
    require(set(options)<=allowed,'Unsupported cut option')
    probe=subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','json',str(local(project,media))])
    duration=float(json.loads(probe)['format']['duration'])
    compiler=Path(helper).resolve().parent/'lib/cutlist.mjs';require(compiler.is_file(),'Cut compiler missing')
    code="import {pathToFileURL} from 'node:url'; const {compileCutList}=await import(pathToFileURL(process.argv[1])); console.log(JSON.stringify(compileCutList(JSON.parse(process.argv[2]),JSON.parse(process.argv[3]))));"
    kept=json.loads(subprocess.check_output(['node','--input-type=module','-e',code,str(compiler),json.dumps(words),json.dumps(options|{'totalDuration':duration})]))
    plan={'schema_version':1,'kind':'transcript-edit','project':identity(project),'media':media,'transcript':transcript,
          'inputs':file_map(project,[media,transcript]),'tools':tool_files(helper),'helper':str(Path(helper).resolve()),
          'options':options,'kept':kept,'duration':duration,'suggestions':suggest(words),
          'review_note':'Only kept ranges are applied; suggestions are unselected. Revise the options and create a new plan to accept suggestions.'}
    target=local(project,out);require(not target.exists(),'Preserve the previous edit plan; choose a new filename')
    atomic(target,plan);return plan


def approval(project,plan_file,evidence):
    require(evidence.strip(),'Record the actual review decision')
    plan=read(local(project,plan_file));require(plan['project']==identity(project),'Wrong project')
    data={'project':identity(project),'plan_sha256':sha(local(project,plan_file)), 'evidence':evidence,'at':now()}
    atomic(local(project,plan_file+'.approval.json'),data);return data


def validated(project,plan_file,kind):
    plan=read(local(project,plan_file));approved=read(local(project,plan_file+'.approval.json'))
    require(plan['project']==identity(project) and approved['project']==identity(project),'Plan belongs to another project')
    require(plan['kind']==kind and approved['plan_sha256']==sha(local(project,plan_file)),'Plan changed after review')
    return plan


def apply(project,plan_file):
    project=Path(project).resolve()
    with locked(project/'.radar/edit.lock',blocking=False):
        plan=validated(project,plan_file,'transcript-edit');key=sha(local(project,plan_file))
        require(file_map(project,plan['inputs'])==plan['inputs'],'Edit source changed after review')
        require(tool_files(plan['helper'])==plan['tools'],'Cut tooling changed after review')
        d=project/'edits'/key;receipt=d/'receipt.json'
        if receipt.exists():
            r=read(receipt);require(sha(local(project,r['output']))==r['sha256'],'Derived output changed');return r
        require(not d.exists(),'Interrupted edit has uncertain output; inspect it and create a fresh reviewed plan before retry')
        require(bool(plan['kept']),'No kept ranges')
        d.mkdir(parents=True);words=word_list(read(local(project,plan['transcript'])))
        # The installed CLI bounds --keep by the last transcript word. This internal boundary
        # preserves trailing room tone. It is never emitted as a subtitle or a claimed spoken word.
        helper_words=words+[{'text':'[source-boundary]','start':max(0,plan['duration']-.0001),'end':plan['duration']}]
        atomic(d/'cut-input.json',helper_words)
        extension=local(project,plan['media']).suffix.lower();output=d/('derived'+extension)
        ranges=','.join(f"{s['start']}-{s['end']}" for s in plan['kept'])
        cmd=['node',plan['helper'],'--input',str(local(project,plan['media'])),'--transcript',str(d/'cut-input.json'),
             '--keep',ranges,'--out',str(output),'--json']
        proc=subprocess.run(cmd,capture_output=True,text=True,env=dict(os.environ,HYPERFRAMES_NO_TELEMETRY='1',DO_NOT_TRACK='1'))
        (d/'tool.stdout.log').write_text(proc.stdout);(d/'tool.stderr.log').write_text(proc.stderr)
        require(proc.returncode==0 and output.is_file(),proc.stderr or 'Cut failed; inspect retained attempt')
        result=json.loads(proc.stdout);require(result.get('ok') is True,'Cut helper did not confirm success')
        require(file_map(project,plan['inputs'])==plan['inputs'],'Original changed during edit')
        adjusted=[];cursor=0
        for seg in plan['kept']:
            for w in words:
                if w['start']>=seg['start'] and w['end']<=seg['end']:
                    adjusted.append(w|{'source_start':w['start'],'source_end':w['end'],
                                      'start':round(cursor+w['start']-seg['start'],6),'end':round(cursor+w['end']-seg['start'],6)})
            cursor+=seg['end']-seg['start']
        atomic(d/'transcript.json',{'words':adjusted,'requires_review':True,'source_plan':plan_file})
        previous=read(project/'.radar/active-edit.json') if (project/'.radar/active-edit.json').exists() else None
        r={'project':identity(project),'plan':plan_file,'plan_sha256':key,'output':str(output.relative_to(project)),
           'sha256':sha(output),'source_hashes':plan['inputs'],'previous':previous,'status':'derived-for-review',
           'requires_manifest_realignment':True}
        atomic(receipt,r);atomic(project/'.radar/active-edit.json',{'receipt':str(receipt.relative_to(project)),'sha256':sha(receipt)})
        return r


def undo(project):
    project=Path(project).resolve()
    with locked(project/'.radar/edit.lock'):
        p=project/'.radar/active-edit.json';active=read(p);require(active,'No active derived edit')
        receipt=local(project,active['receipt']);require(sha(receipt)==active['sha256'],'Edit receipt changed')
        r=read(receipt);require(r['project']==identity(project),'Wrong project')
        atomic(p,r['previous']);return {'status':'undone','retained_derivative':r['output'],'originals_unchanged':file_map(project,r['source_hashes'])==r['source_hashes']}
