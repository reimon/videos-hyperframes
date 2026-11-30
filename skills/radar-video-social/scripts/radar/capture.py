"""Reviewed website capture through the installed CLI; never overwrites an episode."""
import json
import os
import subprocess
from pathlib import Path
from urllib.parse import urlsplit
from .common import atomic, file_map, identity, local, locked, now, read, require, sha
from .editing import validated


def plan(project,url,cli,out,budget=90000):
    u=urlsplit(url);require(u.scheme in ('https','http') and u.hostname and not u.username and not u.password,'Use a public URL without embedded credentials')
    cli=Path(cli).resolve();require(cli.is_file(),'Installed HyperFrames executable missing')
    require(1000<=budget<=300000,'Capture budget must be 1000..300000 ms')
    p=local(project,out);require(not p.exists(),'Choose a new plan path')
    data={'schema_version':1,'kind':'website-capture','project':identity(project),'url':url,
          'cli':str(cli),'cli_sha256':sha(cli),'budget_ms':budget,'skip_vision':True,
          'created_at':now(),'review_note':'Capture only this site into a fresh folder. No login, upload, paid vision or publishing.'}
    atomic(p,data);return data


def run(project,plan_file):
    project=Path(project).resolve()
    with locked(project/'.radar/capture.lock',blocking=False):
        spec=validated(project,plan_file,'website-capture')
        require(sha(spec['cli'])==spec['cli_sha256'],'CLI changed after capture review')
        d=project/'captures'/sha(local(project,plan_file));receipt=d/'receipt.json'
        if receipt.exists():
            r=read(receipt)
            require(r['status']=='completed','Capture failed or uncertain: inspect it, then create a fresh reviewed plan')
            require(file_map(d,r['files'])==r['files'],'Captured files changed')
            return r
        require(not d.exists(),'Prior capture outcome unknown; inspect before a new plan')
        d.mkdir(parents=True);atomic(receipt,{'status':'unknown','project':identity(project),'at':now()})
        output=d/'source'
        cmd=[spec['cli'],'capture',spec['url'],'-o',str(output),'--json','--skip-vision','--capture-budget',str(spec['budget_ms'])]
        try:
            proc=subprocess.run(cmd,capture_output=True,text=True,timeout=spec['budget_ms']/1000+60,
                                env=dict(os.environ,HYPERFRAMES_NO_TELEMETRY='1',DO_NOT_TRACK='1',HYPERFRAMES_SKIP_SKILLS='1'))
            (d/'stdout.log').write_text(proc.stdout);(d/'stderr.log').write_text(proc.stderr)
            results=[]
            decoder=json.JSONDecoder()
            for i,c in enumerate(proc.stdout):
                if c=='{':
                    try:results.append(decoder.raw_decode(proc.stdout[i:])[0])
                    except ValueError:pass
            require(proc.returncode==0 and any(isinstance(r,dict) and r.get('ok') is True for r in results),'Capture did not report ok:true')
            require(not list(output.rglob('BLOCKED.md')),'Capture reported BLOCKED.md')
            images=[p for p in output.rglob('*') if p.suffix.lower() in ('.png','.jpg','.webp')]
            require((output/'index.html').is_file() and images,'Capture has no usable composition/screenshots')
            files=[str(p.relative_to(d)) for p in output.rglob('*') if p.is_file()]
            r={'status':'completed','project':identity(project),'url':spec['url'],'at':now(),
               'plan_sha256':sha(local(project,plan_file)),'files':file_map(d,files),'review_status':'awaiting-visual-review'}
        except subprocess.TimeoutExpired:
            r={'status':'unknown','project':identity(project),'reason':'Timeout; inspect retained output/processes before retry'}
        except Exception as exc:
            r={'status':'failed','project':identity(project),'reason':str(exc)}
        atomic(receipt,r);return r
