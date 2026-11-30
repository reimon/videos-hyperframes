#!/usr/bin/env python3
"""Radar local: manifests, resumable jobs, QA, reversible edits and reusable components."""
import argparse
import json
import sys
from pathlib import Path
from radar import manifest, pipeline, quality, editing, history, catalog, capture
from radar.common import atomic, local, read


def parser():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--project',default='.')
    p.add_argument('--result',help='Optional JSON result file inside this project')
    sub=p.add_subparsers(dest='command',required=True)
    a=sub.add_parser('manifest-import');a.add_argument('--out',default='episode.json')
    a=sub.add_parser('manifest-check');a.add_argument('--manifest',default='episode.json')
    a=sub.add_parser('manifest-materialize');a.add_argument('--manifest',default='episode.json');a.add_argument('--out',required=True)
    a=sub.add_parser('pipeline-run');a.add_argument('--spec',default='pipeline.json');a.add_argument('--wait',type=float,default=0);a.add_argument('--retry-failed',action='store_true')
    a=sub.add_parser('pipeline-config');a.add_argument('--media',required=True);a.add_argument('--out',default='pipeline.json');a.add_argument('--manifest',default='episode.json')
    a=sub.add_parser('pipeline-reconcile');a.add_argument('--stage',required=True);a.add_argument('--evidence',required=True)
    a=sub.add_parser('worker');a.add_argument('request')
    a=sub.add_parser('qa');a.add_argument('--media',required=True);a.add_argument('--out',default='exports/qa-standard.json');a.add_argument('--manifest',default='episode.json')
    a=sub.add_parser('edit-plan');a.add_argument('--media',required=True);a.add_argument('--transcript',required=True);a.add_argument('--out',required=True)
    a.add_argument('--helper',default=str(Path.home()/'.agents/skills/media-use/scripts/transcript-cut.mjs'));a.add_argument('--options',default='{}',help='JSON: remove, removeWords, removeFillers, cutSilence or keep')
    a=sub.add_parser('plan-approve');a.add_argument('--plan',required=True);a.add_argument('--evidence',required=True)
    a=sub.add_parser('edit-apply');a.add_argument('--plan',required=True)
    sub.add_parser('edit-undo')
    a=sub.add_parser('checkpoint');a.add_argument('--files',nargs='+',required=True);a.add_argument('--label',required=True)
    for name in ('checkpoint-commit','checkpoint-undo','checkpoint-recover-undo'):
        a=sub.add_parser(name);a.add_argument('--id',required=True)
    a=sub.add_parser('native-history');a.add_argument('--cli',required=True);a.add_argument('--action',choices=['begin','end','undo','list'],required=True);a.add_argument('--who',default='radar');a.add_argument('--label')
    a=sub.add_parser('capture-plan');a.add_argument('--url',required=True);a.add_argument('--cli',required=True);a.add_argument('--out',required=True);a.add_argument('--budget',type=int,default=90000)
    a=sub.add_parser('capture-run');a.add_argument('--plan',required=True)
    a=sub.add_parser('catalog-add');a.add_argument('--library',required=True);a.add_argument('--id',required=True);a.add_argument('--files',nargs='+',required=True);a.add_argument('--preview',required=True);a.add_argument('--description',required=True)
    a=sub.add_parser('catalog-reuse');a.add_argument('--library',required=True);a.add_argument('--id',required=True);a.add_argument('--version',required=True);a.add_argument('--out',required=True)
    return p


def main():
    a=parser().parse_args();p=Path(a.project).resolve();c=a.command
    if c=='manifest-import':result=manifest.import_legacy(p,a.out)
    elif c=='manifest-check':result=manifest.validate(p,read(local(p,a.manifest)),check_derived=False)
    elif c=='manifest-materialize':result=manifest.materialize(p,a.manifest,a.out)
    elif c=='pipeline-run':result=pipeline.run(p,a.spec,min(max(a.wait,0),55),a.retry_failed)
    elif c=='pipeline-config':result=pipeline.configure(p,a.media,a.out,a.manifest)
    elif c=='pipeline-reconcile':result=pipeline.reconcile(p,a.stage,a.evidence)
    elif c=='worker':result=pipeline.worker(a.request)
    elif c=='qa':result=quality.run(p,a.media,a.out,a.manifest)
    elif c=='edit-plan':result=editing.create(p,a.media,a.transcript,a.out,a.helper,json.loads(a.options))
    elif c=='plan-approve':result=editing.approval(p,a.plan,a.evidence)
    elif c=='edit-apply':result=editing.apply(p,a.plan)
    elif c=='edit-undo':result=editing.undo(p)
    elif c=='checkpoint':result=history.checkpoint(p,a.files,a.label)
    elif c=='checkpoint-commit':result=history.commit(p,a.id)
    elif c=='checkpoint-undo':result=history.undo(p,a.id)
    elif c=='checkpoint-recover-undo':result=history.recover_undo(p,a.id)
    elif c=='native-history':result=history.native(p,a.cli,a.action,a.who,a.label)
    elif c=='capture-plan':result=capture.plan(p,a.url,a.cli,a.out,a.budget)
    elif c=='capture-run':result=capture.run(p,a.plan)
    elif c=='catalog-add':result=catalog.add(a.library,p,a.id,a.files,a.preview,a.description)
    elif c=='catalog-reuse':result=catalog.reuse(a.library,a.id,a.version,p,a.out)
    if a.result:atomic(local(p,a.result),result)
    print(json.dumps(result,ensure_ascii=False,indent=2))
    return 2 if result.get('status') in ('failed','unknown') else 0


if __name__=='__main__':
    try:sys.exit(main())
    except (ValueError,KeyError,OSError,StopIteration) as exc:
        print(json.dumps({'ok':False,'error':str(exc)},ensure_ascii=False),file=sys.stderr);sys.exit(2)
