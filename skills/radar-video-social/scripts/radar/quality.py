"""Shared automated QA. Human visual/listening reviews remain explicit not-run checks."""
import array
import math
import re
import subprocess
from pathlib import Path
from .common import atomic, digest, identity, local, now, read, require, sha, source_revision, input_snapshot
from .manifest import validate, compare_saved


def command(args):
    p=subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=False)
    require(p.returncode==0,p.stderr.decode(errors='replace')[-2000:])
    return p.stdout


def verify_media(path,width,height,fps,duration):
    import json
    probe=json.loads(command(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(path)]))
    v=next(s for s in probe['streams'] if s['codec_type']=='video')
    a=next(s for s in probe['streams'] if s['codec_type']=='audio')
    n,d=map(int,v['avg_frame_rate'].split('/'))
    require((v['width'],v['height'])==(width,height),'Wrong resolution')
    require(abs(n/d-fps)<.001,'Wrong FPS')
    require(v['codec_name']=='h264' and v['pix_fmt']=='yuv420p' and a['codec_name']=='aac','Wrong codecs')
    require(abs(float(probe['format']['duration'])-duration)<.15,'Wrong duration')
    p=subprocess.run(['ffmpeg','-v','error','-i',str(path),'-map','0:v:0','-map','0:a:0','-f','null','-'],capture_output=True)
    require(p.returncode==0 and not p.stderr.strip(),'Full decode failed')
    return {'width':width,'height':height,'fps':n/d,'duration':float(probe['format']['duration']),
            'complete_decode':True,'video_codec':v['codec_name'],'audio_codec':a['codec_name']}


def corr(x,y):
    n=min(len(x),len(y));require(n>1,'Empty audio sample')
    x=x[:n];y=y[:n];mx=sum(x)/n;my=sum(y)/n
    den=math.sqrt(sum((v-mx)**2 for v in x)*sum((v-my)**2 for v in y))
    require(den>0,'Silent audio cannot demonstrate synchronization')
    return sum((a-mx)*(b-my) for a,b in zip(x,y))/den


def audio_sync(source,media,duration):
    def pcm(path):
        a=array.array('h');a.frombytes(command(['ffmpeg','-v','error','-i',str(path),'-vn','-ar','1000','-ac','1','-f','s16le','-']))
        return a
    x=pcm(source);y=pcm(media);samples=[]
    for at in [0,max(0,duration/2-1.5),max(0,duration-3.5)]:
        start=int((at+.2)*1000);end=min(len(x),start+2500)
        scores=[(corr(x[start:end],y[start+lag:end+lag]),lag) for lag in range(-100,101) if start+lag>=0 and end+lag<=len(y)]
        score,lag=max(scores)
        require(abs(lag)<=80 and score>.97,'Audio transport/sync failed')
        samples.append({'start':at,'offset_ms':lag,'correlation':round(score,6)})
    return samples


def run(project,media,out='exports/qa-standard.json',manifest='episode.json'):
    project=Path(project).resolve();ident=identity(project);revision=source_revision(project)
    path=local(project,media);m=read(local(project,manifest));checks={}
    dependency_spec={'inputs':[media,manifest],'input_set':{'kind':'episode','manifest':manifest}}
    inputs=input_snapshot(project,dependency_spec)
    def check(name,fn):
        try:checks[name]={'status':'passed','details':fn()}
        except Exception as exc:checks[name]={'status':'failed','error':str(exc)}
    check('manifest',lambda:validate(project,m,check_derived=False))
    def identity_check():
        frame=project/'frame.md'
        expected=re.search(r'ca-0*(\d+)',ident['id'])
        if frame.exists() and expected:
            labels=set(re.findall(r'\bCA-0*(\d+)\b',frame.read_text(),re.I))
            require(not labels or labels=={expected[1]},'frame.md names another episode')
        require(ident['id']==m['project']['id'],'Wrong project identity')
        return {'project_id':ident['id']}
    check('identity',identity_check)
    check('media',lambda:verify_media(path,**m['format']))
    check('audio_sync',lambda:audio_sync(local(project,m['audio']['file']),path,m['audio']['duration']))
    check('captions',lambda:compare_saved(project,m))
    checks['visual_review']={'status':'not_run','reason':'Human inspection of preview and decoded frames must be recorded separately'}
    checks['listening_review']={'status':'not_run','reason':'Signal comparison does not assess semantics or voice preference'}
    native=project/'work/check-delivery.json'
    checks['hyperframes']={'status':'not_run','reason':'No fresh native check invoked by this QA command'}
    if native.exists():
        data=read(native)
        checks['hyperframes']['historical_evidence']={'file':str(native.relative_to(project)), 'sha256':sha(native),
          'results':{k:{a:data.get(k,{}).get(a) for a in ['ok','errorCount','warningCount']} for k in ['lint','runtime','layout','motion','contrast']}}
    report={'schema_version':1,'project':ident,'created_at':now(),'source_fingerprint':revision,
            'inputs_fingerprint':digest(inputs),
            'manifest_sha256':sha(local(project,manifest)),
            'media':{'file':media,'sha256':sha(path),'bytes':path.stat().st_size},'checks':checks,
            'status':'failed' if any(v['status']=='failed' for v in checks.values()) else 'passed',
            'review_status':'blocked-by-failed-checks' if any(v['status']=='failed' for v in checks.values()) else 'awaiting-user-review'}
    require(source_revision(project)==revision,'Sources changed during QA')
    require(input_snapshot(project,dependency_spec)==inputs,'QA dependencies changed during verification')
    atomic(local(project,out),report);return report
