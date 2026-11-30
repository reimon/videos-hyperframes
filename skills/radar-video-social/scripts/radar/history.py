"""Explicit local checkpoints with conflict-safe undo. Native HF history is also exposed."""
import os
import shutil
import subprocess
import uuid
from pathlib import Path
from .common import atomic, file_map, identity, identifier, local, locked, now, read, require, sha


def checkpoint(project,names,label):
    project=Path(project).resolve();identity(project)
    key=uuid.uuid4().hex;d=project/'.radar/history'/key
    with locked(project/'.radar/history.lock'):
        before=file_map(project,names)
        for name in before:
            dst=local(d/'files',name);dst.parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(local(project,name),dst)
        entry={'id':key,'project':identity(project),'label':label,'at':now(),'before':before,'after':None,'status':'open'}
        atomic(d/'entry.json',entry)
    return entry


def commit(project,key):
    p=Path(project)/'.radar/history'/identifier(key)/'entry.json'
    with locked(Path(project)/'.radar/history.lock'):
        e=read(p);require(e['project']==identity(project),'Checkpoint belongs to another project')
        require(e['status']=='open','Checkpoint already committed')
        e['after']=file_map(project,e['before']);e['status']='committed';atomic(p,e)
    return e


def undo(project,key):
    p=Path(project)/'.radar/history'/identifier(key)/'entry.json'
    with locked(Path(project)/'.radar/history.lock'):
        e=read(p);require(e['project']==identity(project),'Checkpoint belongs to another project')
        require(e['status']=='committed','Only a committed checkpoint can be undone')
        require(file_map(project,e['after'])==e['after'],'Later edits conflict; preserve or reconcile them first')
        require(file_map(p.parent/'files',e['before'])==e['before'],'Checkpoint content damaged')
        # A recoverable transaction: interrupted undo can be completed with recover-undo.
        e['status']='undoing';atomic(p,e)
        return recover_undo(project,key,already_locked=True)


def recover_undo(project,key,already_locked=False):
    if not already_locked:
        with locked(Path(project)/'.radar/history.lock'):
            return recover_undo(project,key,True)
    p=Path(project)/'.radar/history'/identifier(key)/'entry.json';e=read(p)
    require(e['project']==identity(project) and e['status']=='undoing','No interrupted undo')
    for name,h in e['before'].items():
        target=local(project,name);current=sha(target)
        require(current in (h,e['after'][name]),'Concurrent edit during undo: '+name)
        source=local(p.parent/'files',name);require(sha(source)==h,'Checkpoint damaged')
    for name in e['before']:
        target=local(project,name);tmp=target.with_name('.'+target.name+'.radar-restore')
        shutil.copy2(local(p.parent/'files',name),tmp);os.replace(tmp,target)
    e['status']='undone';e['undone_at']=now();atomic(p,e);return e


def native(project,cli,action,who,label=None):
    require(action in ('begin','end','undo','list'),'Unsupported native history action')
    cli=Path(cli).resolve();require(cli.is_file(),'Use an installed HyperFrames executable, no npx install')
    args=[str(cli),'history']
    if action!='list':args.append(action)
    if action!='end':args+=['--who',who]
    if action=='begin':args+=['--label',label or 'Radar edit']
    p=subprocess.run(args,cwd=project,capture_output=True,text=True,
                     env=dict(os.environ,HYPERFRAMES_NO_TELEMETRY='1',DO_NOT_TRACK='1',HYPERFRAMES_SKIP_SKILLS='1'))
    require(p.returncode==0,p.stderr or p.stdout)
    return {'status':'completed','output':p.stdout}
