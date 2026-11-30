"""Canonical CA timing data, derived consumers and strict saved-output comparisons."""
import argparse
import copy
import json
import math
import re
import shutil
import unicodedata
from html.parser import HTMLParser
from pathlib import Path
from .common import atomic, digest, file_map, identity, local, read, require, sha

EPS = .001001  # CA emitters round milliseconds; never a word-length tolerance.


def norm(text):
    return ''.join(c for c in unicodedata.normalize('NFKD', text.lower()) if c.isalnum() or c.isspace())


def literal_phrase(body,quote='"'):
    """Decode generated JS string literals without executing JavaScript."""
    if quote=='"':return json.loads('"'+body+'"')
    escapes={'n':'\n','r':'\r','t':'\t','b':'\b','f':'\f','v':'\v','0':'\0',"'":"'",'"':'"','\\':'\\'}
    return re.sub(r'\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[nrtbfv0\'"\\])',
                  lambda m:chr(int(m[1][1:],16)) if m[1][0] in ('u','x') else escapes[m[1]],body)


def close(a,b,label):
    require(isinstance(a,(int,float)) and isinstance(b,(int,float)) and math.isfinite(a) and
            math.isfinite(b) and abs(a-b)<=EPS, 'Timing differs: '+label)


def scene_cues(m,sid):
    result={}
    for cue in m['cues']:
        if cue['scene_id']==sid:
            key=norm(cue['phrase']).strip()
            if key in result:close(result[key],cue['local_time'],'duplicate cue phrase')
            result[key]=cue['local_time']
    return result


def validate(project,m,check_files=True,check_derived=True):
    require(m['schema_version']==1,'Unknown manifest schema')
    require(m['project']==identity(project),'Manifest belongs to another project')
    words=m['words'];ids=[w['id'] for w in words];lookup={w['id']:w for w in words}
    require(len(ids)==len(set(ids)) and bool(ids),'Word IDs must be unique and nonempty')
    require(norm(m['script']['text']).split()==[norm(w['text']) for w in words],'Script/words differ')
    duration=m['format']['duration'];audio_duration=m['audio']['duration']
    require(math.isfinite(duration) and 0<audio_duration<=duration and math.isfinite(audio_duration),'Invalid audio/video duration')
    require(all(isinstance(m['format'][k],int) and m['format'][k]>0 for k in ('width','height')) and
            math.isfinite(m['format']['fps']) and m['format']['fps']>0,'Invalid format')
    previous=0
    for w in words:
        require(math.isfinite(w['start']) and math.isfinite(w['end']) and
                previous<=w['start']<w['end']<=audio_duration+EPS,'Invalid word timing: '+w['id'])
        previous=w['end']
    for key in ('scenes','captions','cues'):
        values=[x['id'] for x in m[key]]
        require(len(values)==len(set(values)),'Duplicate '+key+' IDs')
    covered=[];previous=0
    for scene in m['scenes']:
        start=scene['start'];end=start+scene['duration'];refs=scene['word_ids']
        require(math.isfinite(start) and math.isfinite(end) and 0<=start<end<=duration+EPS,'Invalid scene bounds')
        close(start,previous,'scene gap/overlap');previous=end
        require(bool(refs) and all(w in lookup for w in refs),'Unknown scene word')
        require(all(start<=lookup[w]['start']+EPS and end+EPS>=lookup[w]['end'] for w in refs),
                'Scene does not contain its words: '+scene['id'])
        covered+=refs
    require(covered==ids,'Scene coverage differs');close(previous,duration,'scene end')
    covered=[];previous=0
    for cap in m['captions']:
        refs=cap['word_ids'];start=cap['start'];end=cap['end']
        require(bool(refs) and all(w in lookup for w in refs),'Unknown caption word')
        require(math.isfinite(start) and math.isfinite(end) and previous<=start<end<=duration,
                'Caption overlap or invalid time')
        require(start<=lookup[refs[0]]['start']+EPS and end+EPS>=lookup[refs[-1]]['end'],
                'Caption does not contain its words: '+cap['id'])
        require(len(refs)<=5 and len(' '.join(lookup[w]['text'] for w in refs))<=42,'Caption exceeds limits')
        previous=end;covered+=refs
    require(covered==ids,'Caption coverage differs')
    for cue in m['cues']:
        scene=next((s for s in m['scenes'] if s['id']==cue['scene_id']),None)
        require(scene is not None,'Unknown cue scene')
        require(math.isfinite(cue['local_time']) and 0<=cue['local_time']<=scene['duration'],'Cue outside scene')
        if cue.get('word_id'):
            require(cue['word_id'] in scene['word_ids'],'Cue anchor outside scene')
            at=scene['word_ids'].index(cue['word_id']);phrase=norm(cue['phrase']).split()
            require(phrase==[norm(lookup[i]['text']) for i in scene['word_ids'][at:at+len(phrase)]],
                    'Cue phrase differs from its word anchor')
            expected=max(0,lookup[cue['word_id']]['start']-scene['start']+cue['offset'])
            close(cue['local_time'],expected,'stale cue '+cue['id'])
    if check_files:
        require(local(project,m['script']['file']).read_text().strip()==m['script']['text'],'Script file differs from canonical text')
        require(sha(local(project,m['audio']['file']))==m['audio']['sha256'],'Audio hash differs')
        # These are authoritative non-generated inputs. Legacy snapshots are checked separately.
        for name,h in m.get('input_files',{}).items():
            require(sha(local(project,name))==h,'Manifest input changed: '+name)
        if check_derived:
            for name,h in m.get('source_files',{}).items():
                require(sha(local(project,name))==h,'Manifest source changed: '+name)
            compare_saved(project,m)
    return {'ok':True,'project':m['project'],'fingerprint':digest(m),
            'scenes':len(m['scenes']),'words':len(words),'captions':len(m['captions'])}


def derived_data(m):
    words={w['id']:{'word':w['text'],'start':w['start'],'end':w['end'],'alignment':w['alignment']} for w in m['words']}
    groups=[{'id':c['id'],'start':c['start'],'end':c['end'],'words':[words[i] for i in c['word_ids']],
             'text':' '.join(words[i]['word'] for i in c['word_ids'])} for c in m['captions']]
    video=m['format']|{'id':m.get('composition_id',m['project']['id']),'title':m.get('title',m['project']['id']),
          'audio':m['audio']['file'],'voice':m['audio']['voice'],'model':m['audio']['model'],
          'speedAdjusted':m['audio']['speed_adjusted'],'narration_duration':m['audio']['duration'],
          'scenes':[{k:s[k] for k in ('id','title','start','duration')}|
                    {'words':[words[i] for i in s['word_ids']],
                     'narration':' '.join(words[i]['word'] for i in s['word_ids'])} for s in m['scenes']]}
    return video,{'words':list(words.values()),'groups':groups}


def compare_data(m,video,captions):
    expected_v,expected_c=derived_data(m)
    for key in ('width','height','fps','duration','narration_duration'):close(video[key],expected_v[key],'video.'+key)
    require(video['audio']==expected_v['audio'],'Materialized audio differs')
    def compare_words(actual,expected,label):
        require(len(actual)==len(expected),'Word coverage differs: '+label)
        for a,b in zip(actual,expected):
            require(a['word']==b['word'],'Word text differs: '+label)
            for key in ('start','end'):close(a[key],b[key],label+'.'+key)
    compare_words(captions['words'],expected_c['words'],'captions.words')
    for key,actual,expected in [('scenes',video['scenes'],expected_v['scenes']),('captions',captions['groups'],expected_c['groups'])]:
        require(len(actual)==len(expected),'Materialized count differs: '+key)
        for a,b in zip(actual,expected):
            require(a['id']==b['id'],'Materialized ID differs: '+key)
            for field in ('start','duration') if key=='scenes' else ('start','end'):close(a[field],b[field],a['id']+'.'+field)
            compare_words(a['words'],b['words'],a['id'])
            if 'text' in a:require(a['text']==b['text'],'Caption text differs')
    return {'canonical_data_matches':True}


class Elements(HTMLParser):
    def __init__(self,html):
        super().__init__(convert_charrefs=True);self.by_id={};self.stack=[];self.feed(html)
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs);ident=attrs.get('id')
        if ident:
            require(ident not in self.by_id,'Duplicate HTML ID: '+ident)
            self.by_id[ident]={'attrs':attrs,'text':''}
        if tag not in ('area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'):
            self.stack.append((tag,ident))
    def handle_endtag(self,tag):
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i][0]==tag:self.stack=self.stack[:i];break
    def handle_data(self,data):
        for _,ident in self.stack:
            if ident:self.by_id[ident]['text']+=data


def compare_saved(project,m):
    project=Path(project)
    compare_data(m,read(project/'video.json'),read(project/'legendas.json'))
    html=(project/'index.html').read_text();elements=Elements(html).by_id;lookup={w['id']:w for w in m['words']}
    def timed(ident,start,end):
        require(ident in elements,'Timed HTML element missing: '+ident)
        attrs=elements[ident]['attrs']
        require('data-start' in attrs and 'data-duration' in attrs,'HTML timing missing: '+ident)
        actual=float(attrs['data-start']);close(actual,start,ident+'.start')
        close(actual+float(attrs['data-duration']),end,ident+'.end')
    for cap in m['captions']:
        timed(cap['id'],cap['start'],cap['end'])
        for n,ref in enumerate(cap['word_ids']):
            ident=f"{cap['id']}-word-{n}";w=lookup[ref]
            require(ident in elements and elements[ident]['text']==w['text'],'Caption HTML text differs: '+ident)
            for color,key in (('#ffd500','start'),('#f3f6fc','end')):
                pattern=r"tl\.set\(\s*['\"]#"+re.escape(ident)+r"['\"]\s*,\s*\{\s*color:\s*['\"]"+color+r"['\"]\s*\}\s*,\s*([\d.]+)\s*\)"
                hits=re.findall(pattern,html)
                require(len(hits)==1,'Word highlight timing missing/ambiguous: '+ident+'.'+key)
                close(float(hits[0]),w[key],ident+'.'+key)
    for scene in m['scenes']:
        timed('slot-'+scene['id'],scene['start'],scene['start']+scene['duration'])
        source=local(project,scene['composition']).read_text();frame=Elements(source).by_id
        require(scene['id']+'-root' in frame,'Scene root missing')
        close(float(frame[scene['id']+'-root']['attrs']['data-duration']),scene['duration'],'scene root')
        match=re.search(r'\bwords\s*=\s*',source);require(match,'Scene timing words missing')
        actual=json.JSONDecoder().raw_decode(source[match.end():])[0]
        expected=[{'word':lookup[i]['text'],'start':lookup[i]['start'],'end':lookup[i]['end']} for i in scene['word_ids']]
        require(len(actual)==len(expected),'Scene word coverage differs')
        for a,b in zip(actual,expected):
            require(a['word']==b['word'],'Scene word differs')
            close(a['start'],b['start'],'scene word start');close(a['end'],b['end'],'scene word end')
        cue_match=re.search(r'\bcues\s*=\s*',source)
        if cue_match:
            actual=json.JSONDecoder().raw_decode(source[cue_match.end():])[0];expected=scene_cues(m,scene['id'])
            require(set(actual)==set(expected),'GSAP cue inventory differs')
            for key in expected:close(actual[key],expected[key],'GSAP cue '+key)
            used={norm(literal_phrase(x[2],x[1])).strip() for x in re.finditer(r'''at\((['"])(.*?)\1\s*,\s*([\d.]+)\)''',source)}
            require(used==set(expected),'Generated GSAP calls differ from canonical cue phrases')
    return {'groups':len(m['captions']),'words':len(m['words']),'estimated_words':sum(w['alignment'].startswith('estimated') for w in m['words']),
            'json_matches':True,'html_group_timing_matches':True,'html_word_timing_matches':True,'scene_timing_matches':True}


def repair_containment(m):
    """Explicit canonical migration only. Does not rewrite delivered JSON/HTML/media."""
    m=copy.deepcopy(m);lookup={w['id']:w for w in m['words']};changes=[]
    for i,scene in enumerate(m['scenes']):
        if i:
            previous=m['scenes'][i-1];floor=lookup[previous['word_ids'][-1]]['end']
            if scene['start']<floor:
                changes.append({'scene':scene['id'],'old_start':scene['start'],'new_start':floor});scene['start']=floor
    for i,scene in enumerate(m['scenes']):
        scene['duration']=round((m['scenes'][i+1]['start'] if i+1<len(m['scenes']) else m['format']['duration'])-scene['start'],6)
    previous=0
    for cap in m['captions']:
        start=max(previous,cap['start']);end=max(cap['end'],lookup[cap['word_ids'][-1]]['end'])
        if (start,end)!=(cap['start'],cap['end']):changes.append({'caption':cap['id'],'old':[cap['start'],cap['end']],'new':[start,end]})
        cap['start']=start;cap['end']=end;previous=end
    for cue in m['cues']:
        # Older importers retained JSON unicode escapes as text; resolve them to spoken words.
        before={k:cue[k] for k in ('phrase','word_id','estimated','local_time')}
        if '\\' in cue['phrase']:cue['phrase']=literal_phrase(cue['phrase'])
        scene=next(s for s in m['scenes'] if s['id']==cue['scene_id']);phrase=norm(cue['phrase']).split()
        anchor=next((scene['word_ids'][i] for i in range(len(scene['word_ids']))
                     if [norm(lookup[n]['text']) for n in scene['word_ids'][i:i+len(phrase)]]==phrase),None)
        cue['word_id']=anchor;cue['estimated']=anchor is None
        if anchor:
            cue['local_time']=round(max(0,lookup[cue['word_id']]['start']-scene['start']+cue['offset']),6)
        after={k:cue[k] for k in before}
        if before!=after:changes.append({'cue':cue['id'],'old':before,'new':after})
    if changes:m['timing_reconciliation']={'status':'canonical-corrected; delivered-files-preserved','changes':changes}
    return m


def import_legacy(project,out='episode.json'):
    project=Path(project).resolve();v=read(project/'video.json');caps=read(project/'legendas.json');text=(project/'roteiro.txt').read_text().strip()
    require('scenes' in v and 'words' in caps and 'groups' in caps,'Importer supports CA scene/word format')
    words=[dict(id=f'w{i:04d}',text=w['word'],start=w['start'],end=w['end'],alignment=w.get('alignment','unreviewed')) for i,w in enumerate(caps['words'])]
    cursor=0;scenes=[];cues=[];files=['video.json','legendas.json','roteiro.txt',v['audio'],'index.html']
    for s in v['scenes']:
        refs=[w['id'] for w in words[cursor:cursor+len(s['words'])]]
        require([w['word'] for w in s['words']]==[w['text'] for w in words[cursor:cursor+len(refs)]],'Scene words differ from captions')
        cursor+=len(refs);src=f"compositions/frames/{s['id']}.html";html=local(project,src).read_text();files.append(src)
        scenes.append({k:s[k] for k in ('id','title','start','duration')}|{'word_ids':refs,'composition':src})
        for i,match in enumerate(re.finditer(r'''at\((['"])(.*?)\1\s*,\s*([\d.]+)\)''',html)):
            phrase=literal_phrase(match[2],match[1]);parts=norm(phrase).split();anchor=None
            for n,w in enumerate(s['words']):
                if [norm(x['word']) for x in s['words'][n:n+len(parts)]]==parts:anchor=refs[n];break
            t=max(0,next(w['start'] for w in words if w['id']==anchor)-s['start']-.08) if anchor else min(s['duration']-.35,float(match[3]))
            cues.append({'id':f"{s['id']}-cue-{i:03d}",'scene_id':s['id'],'phrase':phrase,'word_id':anchor,'offset':-.08,
                         'local_time':round(t,6),'estimated':anchor is None,'composition':src})
    cursor=0;groups=[]
    for c in caps['groups']:
        refs=[w['id'] for w in words[cursor:cursor+len(c['words'])]];cursor+=len(refs)
        groups.append({'id':c['id'],'start':c['start'],'end':c['end'],'word_ids':refs})
    m={'schema_version':1,'project':identity(project),'composition_id':v.get('id',project.name),'title':v.get('title',project.name),
       'format':{k:v[k] for k in ('width','height','fps','duration')},'script':{'file':'roteiro.txt','text':text},
       'audio':{'file':v['audio'],'sha256':sha(local(project,v['audio'])),'duration':v['narration_duration'],'voice':v.get('voice','Charon'),
                'model':v.get('model','gemini-3.8-flash-tts'),'speed_adjusted':v.get('speedAdjusted',False)},
       'words':words,'scenes':scenes,'captions':groups,'cues':cues,'source_files':file_map(project,files),
       'input_files':file_map(project,['roteiro.txt',v['audio']]),'provenance':'Imported CA source; strict timing validation; no rebuild or approval'}
    validate(project,m,check_derived=False);compare_data(m,v,caps)
    path=local(project,out)
    if path.exists():require(read(path)==m,'Manifest exists with changes; preserve before reimporting')
    else:atomic(path,m)
    return m


def materialize(project,manifest,out):
    m=read(local(project,manifest));validate(project,m,check_derived=False)
    dest=local(project,out);require(not dest.exists(),'Derived output already exists');dest.mkdir(parents=True)
    v,c=derived_data(m);atomic(dest/'video.json',v);atomic(dest/'legendas.json',c)
    compare_data(m,read(dest/'video.json'),read(dest/'legendas.json'))
    payload=json.dumps({'cues':m['cues'],'words':m['words']},ensure_ascii=False).replace('</','<\\/')
    (dest/'timing.js').write_text('window.RadarTiming = Object.freeze('+payload+');\n')
    return {'output':str(dest),'manifest_sha256':sha(local(project,manifest))}


def prepare_build(project,expected_format=None):
    """Called by both real CA builders; episode.json is the only timing source."""
    parser=argparse.ArgumentParser(description='Build from canonical episode.json into a fresh folder; preserve Studio edits')
    parser.add_argument('--manifest',default='episode.json');parser.add_argument('--out')
    args=parser.parse_args();project=Path(project).resolve();m=read(local(project,args.manifest))
    validate(project,m,check_derived=False)
    if expected_format:
        require((m['format']['width'],m['format']['height'],m['format']['fps'])==expected_format,
                'Builder format differs; adapt the layout explicitly')
    out=args.out or 'builds/'+digest(m)
    dest=Path(materialize(project,args.manifest,out)['output'])
    (dest/'compositions/frames').mkdir(parents=True)
    if (project/'assets').exists():shutil.copytree(project/'assets',dest/'assets')
    for name in ('dados-ficticios.json','package.json','meta.json'):
        if (project/name).is_file():shutil.copy2(project/name,dest/name)
    atomic(dest/'build-source.json',{'project':identity(project),'manifest_file':args.manifest,
           'manifest_sha256':sha(local(project,args.manifest)),'source':'canonical episode.json'})
    video,captions=derived_data(m)
    return dest,video,captions['groups'],m
