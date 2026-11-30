import copy
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch

BASE=Path(__file__).resolve().parents[1]
SCRIPTS=BASE/'scripts' if (BASE/'scripts').exists() else BASE/'skill/scripts'
sys.path.insert(0,str(SCRIPTS))
from radar import artifacts, capture, catalog, editing, history, manifest, pipeline, quality
from radar.common import atomic, digest, file_map, local, read, sha
spec=importlib.util.spec_from_file_location('campaign',SCRIPTS/'campaign.py')
campaign=importlib.util.module_from_spec(spec);spec.loader.exec_module(campaign)


def approve_sources(p,state):
    for stage in ('script','final'):
        fp,files=campaign.fingerprint(p,state['files'][stage])
        state['approvals'][stage]={'fingerprint':fp,'files':files,'evidence':'TEST FIXTURE ONLY',
                                   'actions':['render','publish'] if stage=='final' else []}
    state['approvals']['final']['script_fingerprint']=state['approvals']['script']['fingerprint']
    atomic(p/'campaign.json',state)


class WorkflowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.media_tmp=tempfile.TemporaryDirectory();d=Path(cls.media_tmp.name)
        subprocess.run(['ffmpeg','-y','-v','error','-f','lavfi','-i','sine=frequency=337:sample_rate=24000:duration=6',str(d/'audio.wav')],check=True)
        subprocess.run(['ffmpeg','-y','-v','error','-f','lavfi','-i','color=c=blue:s=64x64:r=10:d=6','-i',str(d/'audio.wav'),'-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',str(d/'video.mp4')],check=True)
    @classmethod
    def tearDownClass(cls):cls.media_tmp.cleanup()
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.p=(Path(self.tmp.name)/'ca-01-fixture').resolve();self.p.mkdir()
        p=self.p;(p/'exports').mkdir();(p/'assets').mkdir();(p/'compositions/frames').mkdir(parents=True)
        shutil.copy2(Path(self.media_tmp.name)/'audio.wav',p/'assets/audio.wav')
        shutil.copy2(Path(self.media_tmp.name)/'video.mp4',p/'exports/video.mp4')
        text='Olá mundo teste agora. Olá mundo teste agora.';(p/'roteiro.txt').write_text(text)
        words=[{'word':w,'start':round(i*.4+(1.4 if i>=4 else 0),3),'end':round(i*.4+(1.4 if i>=4 else 0)+.3,3),'alignment':'asr-match'} for i,w in enumerate(text.split())]
        scenes=[{'id':'f01','title':'Fixture','start':0,'duration':6,'words':words}]
        groups=[{'id':f'cap-{i}','start':i*3,'end':(i+1)*3,'words':words[i*4:(i+1)*4]} for i in range(2)]
        atomic(p/'video.json',{'id':'ca01','title':'Fixture','width':64,'height':64,'fps':10,'duration':6,
                             'audio':'assets/audio.wav','narration_duration':6,'voice':'Charon','scenes':scenes})
        atomic(p/'legendas.json',{'words':words,'groups':groups})
        (p/'compositions/frames/f01.html').write_text('<section id="f01-root" data-duration="6"></section><script>const words='+json.dumps(words)+";rise('x',at('mundo',.3));</script>")
        html=['<div id="slot-f01" data-start="0" data-duration="6"></div>'];timing=[]
        for g in groups:
            html.append(f'<div id="{g["id"]}" data-start="{g["start"]}" data-duration="{g["end"]-g["start"]}">')
            for n,w in enumerate(g['words']):
                ident=f'{g["id"]}-word-{n}';html.append(f'<span id="{ident}">{w["word"]}</span>')
                timing.extend([f"tl.set('#{ident}',{{color:'#ffd500'}},{w['start']});",f"tl.set('#{ident}',{{color:'#f3f6fc'}},{w['end']});"])
            html.append('</div>')
        (p/'index.html').write_text(''.join(html)+'<script>'+''.join(timing)+'</script>')
        (p/'frame.md').write_text('# CA-01 fixture')
        self.state={'id':p.name,'version':1,'files':{'script':['roteiro.txt'],'final':['index.html','assets/audio.wav','video.json','legendas.json','compositions/frames/f01.html']},
                    'approvals':{},'exports':{},'publications':{},'plan':None,'events':[]}
        approve_sources(p,self.state)
        manifest.import_legacy(p)
    def qa(self):
        result=quality.run(self.p,'exports/video.mp4');self.assertEqual(result['status'],'passed',result)
        return result
    def receipt(self,platform=None):
        self.qa();return artifacts.register(self.p,self.state,'v1','exports/video.mp4','exports/qa-standard.json',platform=platform)
    def pipeline_spec(self,sleep=0):
        (self.p/'input.txt').write_text('a')
        command="from pathlib import Path; import time; time.sleep("+str(sleep)+"); Path('result.txt').write_text(Path('{project}/input.txt').read_text()); f=Path('{project}/runs.txt'); f.write_text(f.read_text()+'x' if f.exists() else 'x')"
        data={'schema_version':1,'project_id':self.p.name,'stages':[
          {'id':'source','inputs':['input.txt'],'outputs':['result.txt'],'argv':[sys.executable,'-c',command]},
          {'id':'child','deps':['source'],'inputs':[],'outputs':['child.txt'],'argv':[sys.executable,'-c',"from pathlib import Path; Path('child.txt').write_text(Path('{dep:source}/result.txt').read_text())"]}]}
        atomic(self.p/'pipeline.json',data);return data
    def test_export_without_publication_plan_and_exact_bytes(self):
        r=self.receipt();self.assertIsNone(self.state['plan']);self.assertTrue(r['complete_decode'])
        artifacts.approve(self.p,self.state,'v1','TEST review',['review'])
        original=(self.p/'exports/video.mp4').read_bytes();(self.p/'exports/video.mp4').write_bytes(original+b'changed')
        with self.assertRaisesRegex(ValueError,'bytes changed'):artifacts.current(self.p,self.state,'v1')
    def test_qa_and_source_mutation_invalidate_review(self):
        self.receipt();artifacts.approve(self.p,self.state,'v1','TEST review',['publish'])
        q=self.p/'exports/qa-standard.json';q.write_text(q.read_text()+' ')
        with self.assertRaisesRegex(ValueError,'QA bytes'):artifacts.current(self.p,self.state,'v1')
        self.qa();artifacts.register(self.p,self.state,'v2','exports/video.mp4','exports/qa-standard.json')
        (self.p/'index.html').write_text('changed')
        with self.assertRaisesRegex(ValueError,'inputs changed'):artifacts.current(self.p,self.state,'v2')
    def test_duplicate_export_registration_preserves_review(self):
        self.receipt();review=artifacts.approve(self.p,self.state,'v1','TEST',['review'])
        r=artifacts.register(self.p,self.state,'v1','exports/video.mp4','exports/qa-standard.json')
        self.assertEqual(r['review'],review);self.assertNotIn('artifact_history',self.state)
    def test_publication_unknown_never_retries(self):
        p=self.p;(p/'caption.txt').write_text('fixture');(p/'cover.png').write_bytes(b'fixture')
        plan={'destinations':[{'platform':'instagram','handle':'fixture','visibility':'private','account_id':'fixture',
              'mode':'publish','media_file':'exports/video.mp4','caption_file':'caption.txt','cover_file':'cover.png'}]}
        atomic(p/'plan.json',plan);self.state['plan']='plan.json';self.state['files']['final']+=['plan.json','caption.txt','cover.png']
        approve_sources(p,self.state);self.receipt('instagram')
        with self.assertRaisesRegex(ValueError,'no publication approval'):campaign.guard(self.state,p,'publish','instagram')
        artifacts.approve(p,self.state,'v1','TEST publish approval',['publish'])
        first=campaign.run(SimpleNamespace(command='begin-publish',platform='instagram'),p,self.state)
        campaign.run(SimpleNamespace(command='receipt',platform='instagram',status='unknown',evidence='TEST timeout',remote_id=None,url=None),p,self.state)
        with self.assertRaisesRegex(ValueError,'incerto'):campaign.run(SimpleNamespace(command='begin-publish',platform='instagram'),p,self.state)
        self.assertEqual(self.state['publications']['instagram']['attempt'],1)
        self.assertEqual(first['idempotency_key'],self.state['publications']['instagram']['idempotency_key'])
    def test_project_isolation(self):
        self.receipt();other=Path(self.tmp.name)/'ca-02-other';shutil.copytree(self.p,other)
        with self.assertRaisesRegex(ValueError,'another project'):artifacts.current(other,self.state,'v1')
        with self.assertRaisesRegex(ValueError,'another project'):manifest.validate(other,read(other/'episode.json'))
        with self.assertRaises(ValueError):local(self.p,'../outside')
    def test_manifest_roundtrip_and_drift(self):
        m=read(self.p/'episode.json');self.assertEqual(len(m['words']),8)
        self.assertEqual(m['cues'][0]['word_id'],'w0001')
        manifest.materialize(self.p,'episode.json','derived-timing')
        self.assertEqual(len(read(self.p/'derived-timing/legendas.json')['words']),8)
        with self.assertRaises(ValueError):manifest.materialize(self.p,'episode.json','derived-timing')
        (self.p/'legendas.json').write_text('{}')
        with self.assertRaisesRegex(ValueError,'source changed'):manifest.validate(self.p,m)
    def test_identity_qa_finds_foreign_episode(self):
        (self.p/'frame.md').write_text('# CA-02 copied')
        result=quality.run(self.p,'exports/video.mp4');self.assertEqual(result['checks']['identity']['status'],'failed')
        with self.assertRaises(ValueError):artifacts.register(self.p,self.state,'v1','exports/video.mp4','exports/qa-standard.json')
    def test_pipeline_cache_dependency_invalidation(self):
        self.pipeline_spec();first=pipeline.run(self.p,'pipeline.json',5);self.assertTrue(first['complete'])
        keys=[x['key'] for x in first['stages']]
        second=pipeline.run(self.p,'pipeline.json',5);self.assertEqual([x['key'] for x in second['stages']],keys)
        self.assertEqual((self.p/'runs.txt').read_text(),'x')
        (self.p/'input.txt').write_text('b');third=pipeline.run(self.p,'pipeline.json',5)
        self.assertTrue(third['complete']);self.assertTrue(all(a!=b for a,b in zip(keys,[x['key'] for x in third['stages']])))
        self.assertEqual((self.p/'runs.txt').read_text(),'xx')
    def test_pipeline_survives_coordinator_kill_without_duplicate(self):
        self.pipeline_spec(1)
        proc=subprocess.Popen([sys.executable,str(SCRIPTS/'workflow.py'),'--project',str(self.p),'pipeline-run','--wait','55'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        deadline=time.monotonic()+5
        while time.monotonic()<deadline:
            state=self.p/'.radar/pipeline.json'
            if state.exists() and read(state)['stages'].get('source',{}).get('status')=='running':break
            time.sleep(.02)
        proc.kill();proc.wait()
        time.sleep(1.3)
        resumed=pipeline.run(self.p,'pipeline.json',5);self.assertTrue(resumed['complete'])
        self.assertEqual((self.p/'runs.txt').read_text(),'x')
    def test_unknown_job_not_replayed(self):
        self.pipeline_spec();pipeline.run(self.p,'pipeline.json',5)
        state=read(self.p/'.radar/pipeline.json');d=Path(state['stages']['source']['attempt_dir'])
        (d/'result.json').unlink()
        result=pipeline.run(self.p,'pipeline.json',5)
        self.assertEqual(result['stages'][0]['status'],'unknown');self.assertEqual((self.p/'runs.txt').read_text(),'x')
        pipeline.reconcile(self.p,'source','TEST confirmed no worker/child and no usable output')
        result=pipeline.run(self.p,'pipeline.json',5,retry_failed=True);self.assertTrue(result['complete'])
        self.assertEqual((self.p/'runs.txt').read_text(),'xx')
    def test_history_reversible_and_conflicts(self):
        p=self.p/'frame.md';original=p.read_bytes();cp=history.checkpoint(self.p,['frame.md'],'fixture edit')
        p.write_text('changed');history.commit(self.p,cp['id']);history.undo(self.p,cp['id']);self.assertEqual(p.read_bytes(),original)
        cp=history.checkpoint(self.p,['frame.md'],'fixture conflict');p.write_text('a');history.commit(self.p,cp['id']);p.write_text('b')
        with self.assertRaisesRegex(ValueError,'conflict'):history.undo(self.p,cp['id'])
        self.assertEqual(p.read_text(),'b')
    def test_reviewed_edit_preserves_original_and_is_idempotent(self):
        helper=Path.home()/'.agents/skills/media-use/scripts/transcript-cut.mjs'
        if not helper.exists():self.skipTest('Installed helper unavailable')
        before=sha(self.p/'assets/audio.wav')
        plan=editing.create(self.p,'assets/audio.wav','legendas.json','edit.json',helper,{'cutSilence':.8})
        self.assertTrue(any(s['kind']=='possible-repeat' for s in plan['suggestions']))
        self.assertTrue(all(not s['selected'] for s in plan['suggestions']))
        with self.assertRaises(OSError):editing.apply(self.p,'edit.json')
        editing.approval(self.p,'edit.json','TEST reviewed kept ranges')
        result=editing.apply(self.p,'edit.json');again=editing.apply(self.p,'edit.json');self.assertEqual(result,again)
        self.assertEqual(before,sha(self.p/'assets/audio.wav'));self.assertTrue(result['requires_manifest_realignment'])
        editing.undo(self.p);self.assertIsNone(read(self.p/'.radar/active-edit.json'));self.assertTrue(local(self.p,result['output']).exists())
        changed=read(self.p/'edit.json');changed['kept']=[];atomic(self.p/'edit.json',changed)
        with self.assertRaisesRegex(ValueError,'changed after review'):editing.apply(self.p,'edit.json')
    def test_catalog_version_cache_and_reuse(self):
        library=Path(self.tmp.name)/'library';(self.p/'preview.png').write_bytes(b'fixture existing preview')
        a=catalog.add(library,self.p,'demo',['index.html'],'preview.png','Test component')
        b=catalog.add(library,self.p,'demo',['index.html'],'preview.png','Test component');self.assertEqual(a,b)
        self.assertEqual(len(read(library/'catalog.json')['assets']),1)
        catalog.reuse(library,'demo',a['version'],self.p,'reused')
        with self.assertRaises(ValueError):catalog.reuse(library,'demo',a['version'],self.p,'reused')
        local(library,a['directory']+'/index.html').write_text('broken')
        with self.assertRaisesRegex(ValueError,'damaged'):catalog.reuse(library,'demo',a['version'],self.p,'reused2')
    def test_capture_validation_and_no_repeated_send(self):
        cli=self.p/'fake-hf';cli.write_text('#!'+sys.executable+'\nimport sys,json\nfrom pathlib import Path\np=Path(sys.argv[sys.argv.index("-o")+1]);p.mkdir(parents=True);(p/"index.html").write_text("fixture");(p/"screen.png").write_bytes(b"png");print(json.dumps({"ok":True}))\n');cli.chmod(0o755)
        capture.plan(self.p,'https://example.invalid',cli,'capture.json');editing.approval(self.p,'capture.json','TEST fixture capture')
        a=capture.run(self.p,'capture.json');b=capture.run(self.p,'capture.json');self.assertEqual(a,b);self.assertEqual(a['status'],'completed')
        cli.write_text(cli.read_text()+'\n');
        with self.assertRaisesRegex(ValueError,'CLI changed'):capture.run(self.p,'capture.json')

    def test_capture_blocked_output_is_not_success(self):
        cli=self.p/'fake-blocked';cli.write_text('#!'+sys.executable+'\nimport sys,json\nfrom pathlib import Path\np=Path(sys.argv[sys.argv.index("-o")+1]);p.mkdir(parents=True);(p/"BLOCKED.md").write_text("fixture block");print(json.dumps({"ok":True}))\n');cli.chmod(0o755)
        capture.plan(self.p,'https://example.invalid',cli,'capture-blocked.json');editing.approval(self.p,'capture-blocked.json','TEST')
        result=capture.run(self.p,'capture-blocked.json');self.assertEqual(result['status'],'failed')
        with self.assertRaises(ValueError):capture.run(self.p,'capture-blocked.json')
    def test_pipeline_detects_cycle_and_running_repeated_request(self):
        spec=self.pipeline_spec(1);pipeline.run(self.p,'pipeline.json',0)
        time.sleep(.15);second=pipeline.run(self.p,'pipeline.json',0)
        self.assertEqual(second['stages'][0]['status'],'running')
        time.sleep(1.2);pipeline.run(self.p,'pipeline.json',5)
        self.assertEqual((self.p/'runs.txt').read_text(),'x')
        spec['stages'][0]['deps']=['child']
        with self.assertRaisesRegex(ValueError,'cycle'):pipeline.order(spec)
    def test_generated_pipeline_runs_qa_and_uses_cache(self):
        pipeline.configure(self.p,'exports/video.mp4')
        first=pipeline.run(self.p,'pipeline.json',15);self.assertTrue(first['complete'],first)
        second=pipeline.run(self.p,'pipeline.json',5);self.assertTrue(all(x['status']=='cached' for x in second['stages']))

    def test_destination_cannot_borrow_review_after_export_id_reused(self):
        p=self.p;(p/'caption.txt').write_text('fixture');(p/'cover.png').write_bytes(b'fixture')
        plan={'destinations':[{'platform':'instagram','handle':'fixture','visibility':'private','account_id':'fixture',
              'mode':'publish','media_file':'exports/video.mp4','caption_file':'caption.txt','cover_file':'cover.png'}]}
        atomic(p/'plan.json',plan);self.state['plan']='plan.json';self.state['files']['final']+=['plan.json','caption.txt','cover.png']
        approve_sources(p,self.state);self.receipt('instagram')
        self.assertEqual(set(self.state['exports']['instagram']),{'artifact_id','receipt_fingerprint'})
        artifacts.approve(p,self.state,'v1','TEST A',['publish'])
        self.assertTrue(campaign.guard(self.state,p,'publish','instagram')['ready'])
        shutil.copy2(p/'exports/video.mp4',p/'exports/B.mp4')
        quality.run(p,'exports/B.mp4','exports/qa-B.json')
        artifacts.register(p,self.state,'v1','exports/B.mp4','exports/qa-B.json')
        artifacts.approve(p,self.state,'v1','TEST B',['publish'])
        with self.assertRaisesRegex(ValueError,'Destination export receipt changed'):
            campaign.guard(self.state,p,'publish','instagram')
        with self.assertRaisesRegex(ValueError,'Destination export receipt changed'):
            campaign.run(SimpleNamespace(command='begin-publish',platform='instagram'),p,self.state)

    def test_destination_rejects_old_copied_receipt_and_qa_substitution(self):
        receipt=self.receipt('instagram');ref=copy.deepcopy(self.state['exports']['instagram'])
        self.state['exports']['instagram']=dict(receipt,artifact_id='v1')
        with self.assertRaisesRegex(ValueError,'exact export reference'):
            artifacts.for_destination(self.p,self.state,'instagram')
        self.state['exports']['instagram']=ref
        self.state['artifacts']['v1']['qa_sha256']='different'
        with self.assertRaisesRegex(ValueError,'receipt fields changed'):
            artifacts.for_destination(self.p,self.state,'instagram')

    def test_preset_invalidates_all_approved_inputs_and_approval_evidence(self):
        p=self.p
        names=['assets/font.ttf','assets/logo.svg','assets/gsap.js','index.motion.json','approval-source.md']
        for name in names:(p/name).write_text('{}')
        self.state['files']['final']+=names;approve_sources(p,self.state)
        pipeline.configure(p,'exports/video.mp4')
        result=pipeline.run(p,'pipeline.json',15);self.assertTrue(result['complete'],result)
        previous=[s['key'] for s in result['stages']]
        for name in names:
            with self.subTest(input=name):
                (p/name).write_text('{"changed":true}');approve_sources(p,self.state)
                result=pipeline.run(p,'pipeline.json',15);self.assertTrue(result['complete'],result)
                keys=[s['key'] for s in result['stages']]
                self.assertTrue(all(a!=b for a,b in zip(previous,keys)));previous=keys
        self.state['approvals']['final']['evidence']='TEST new approval, identical source bytes'
        atomic(p/'campaign.json',self.state)
        result=pipeline.run(p,'pipeline.json',15);self.assertTrue(result['complete'],result)
        self.assertTrue(all(a!=b for a,b in zip(previous,[s['key'] for s in result['stages']])))
        previous=[s['key'] for s in result['stages']]
        self.state['events'].append({'event':'receipt-only'});self.state['artifacts']={'unrelated':{}}
        atomic(p/'campaign.json',self.state)
        result=pipeline.run(p,'pipeline.json',15)
        self.assertEqual(previous,[s['key'] for s in result['stages']]);self.assertTrue(all(s['status']=='cached' for s in result['stages']))

    def test_preset_invalidates_new_assets_and_historical_qa(self):
        pipeline.configure(self.p,'exports/video.mp4');result=pipeline.run(self.p,'pipeline.json',15)
        previous=[s['key'] for s in result['stages']]
        for name in ('assets/new.svg','work/check-delivery.json'):
            (self.p/name).parent.mkdir(exist_ok=True);(self.p/name).write_text('{}')
            result=pipeline.run(self.p,'pipeline.json',15);self.assertTrue(result['complete'],result)
            self.assertTrue(all(a!=b for a,b in zip(previous,[s['key'] for s in result['stages']])));previous=[s['key'] for s in result['stages']]

    def test_manifest_rejects_millisecond_caption_and_scene_outside_words(self):
        original=read(self.p/'episode.json')
        for name in ('caption-short','caption-after-word','scene-end','duplicate-caption','nan'):
            with self.subTest(case=name):
                m=copy.deepcopy(original)
                if name=='caption-short':m['captions'][0]['end']=.001
                elif name=='caption-after-word':m['captions'][0]['start']=.1
                elif name=='scene-end':m['scenes'][0]['duration']=1
                elif name=='duplicate-caption':m['captions'][1]['id']=m['captions'][0]['id']
                else:m['captions'][0]['end']=float('nan')
                with self.assertRaises(ValueError):manifest.validate(self.p,m,check_files=False)

    def test_qa_compares_saved_json_group_word_and_scene_timings(self):
        p=self.p;m=read(p/'episode.json');original=(p/'index.html').read_text()
        replacements=[('data-duration="3"','data-duration="0.001"'),
                      ("color:'#ffd500'},0.4)","color:'#ffd500'},0.5)"),
                      ('id="slot-f01" data-start="0"','id="slot-f01" data-start="0.1"')]
        for before,after in replacements:
            with self.subTest(replacement=before):
                self.assertIn(before,original);(p/'index.html').write_text(original.replace(before,after,1))
                with self.assertRaises(ValueError):manifest.compare_saved(p,m)
                approve_sources(p,self.state);q=quality.run(p,'exports/video.mp4')
                self.assertEqual(q['checks']['captions']['status'],'failed')
        (p/'index.html').write_text(original)
        raw=read(p/'legendas.json');raw['groups'][0]['end']=.001;atomic(p/'legendas.json',raw)
        with self.assertRaisesRegex(ValueError,'Timing differs'):manifest.compare_saved(p,m)

    def test_builder_reads_canonical_manifest_with_stale_legacy_json(self):
        p=self.p;m=read(p/'episode.json');m['words'][1]['start']=.45;m['cues'][0]['local_time']=.37
        atomic(p/'episode.json',m);(p/'video.json').write_text('invalid old snapshot');(p/'legendas.json').write_text('invalid old snapshot')
        before=sha(p/'index.html')
        with patch.object(sys,'argv',['build.py','--out','builds/test']):
            dest,video,groups,used=manifest.prepare_build(p)
        self.assertEqual(video['scenes'][0]['words'][1]['start'],.45)
        self.assertEqual(groups[0]['words'][1]['start'],.45)
        self.assertEqual(manifest.scene_cues(used,'f01')['mundo'],.37)
        manifest.compare_data(m,read(dest/'video.json'),read(dest/'legendas.json'))
        self.assertEqual(before,sha(p/'index.html'))

    def test_canonical_containment_repair_keeps_delivered_sources(self):
        p=self.p;m=read(p/'episode.json');m['captions'][0]['end']=1.46
        before=file_map(p,['index.html','video.json','legendas.json','exports/video.mp4'])
        repaired=manifest.repair_containment(m);manifest.validate(p,repaired,check_derived=False)
        self.assertEqual(repaired['captions'][0]['end'],1.5)
        self.assertEqual(before,file_map(p,before))

    def test_import_decodes_unicode_gsap_phrase_before_anchoring(self):
        path=self.p/'compositions/frames/f01.html'
        path.write_text(path.read_text().replace("at('mundo',.3)",'at("Ol\\u00e1",.3)'))
        (self.p/'episode.json').unlink()
        m=manifest.import_legacy(self.p)
        self.assertEqual(m['cues'][0]['phrase'],'Olá')
        self.assertEqual(m['cues'][0]['word_id'],'w0000')
        self.assertFalse(m['cues'][0]['estimated'])
    def test_failed_stage_requires_explicit_retry(self):
        spec=self.pipeline_spec();spec['stages'][0]['argv']=[sys.executable,'-c',"raise SystemExit(7)"]
        atomic(self.p/'pipeline.json',spec);pipeline.run(self.p,'pipeline.json',5)
        failed=pipeline.run(self.p,'pipeline.json',5);self.assertEqual(failed['stages'][0]['status'],'failed')
        self.assertEqual(read(self.p/'.radar/pipeline.json')['stages']['source']['attempt'],1)
    def test_checkpoint_recovers_interrupted_undo(self):
        cp=history.checkpoint(self.p,['frame.md','index.html'],'TEST');original=(self.p/'frame.md').read_bytes()
        (self.p/'frame.md').write_text('change');(self.p/'index.html').write_text('change');history.commit(self.p,cp['id'])
        entry=self.p/'.radar/history'/cp['id']/'entry.json';data=read(entry);data['status']='undoing';atomic(entry,data)
        shutil.copy2(entry.parent/'files/frame.md',self.p/'frame.md')
        result=history.recover_undo(self.p,cp['id']);self.assertEqual(result['status'],'undone');self.assertEqual((self.p/'frame.md').read_bytes(),original)


if __name__=='__main__':unittest.main(verbosity=2)
