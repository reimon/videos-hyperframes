from pathlib import Path
from .common import digest, identity, local, now, read, require, sha, source_revision, input_snapshot

RECEIPT_FIELDS = ('project','file','sha256','bytes','source_fingerprint','qa_file','qa_sha256',
                  'manifest_file','manifest_sha256','qa_inputs_fingerprint','complete_decode')


def current(project, state, export_id):
    item=state.get('artifacts',{}).get(export_id)
    require(item,'Export receipt not found: '+export_id)
    require(not item.get('invalidated_reason'),'Export invalidated: '+str(item.get('invalidated_reason')))
    require(all(k in item for k in RECEIPT_FIELDS),'Legacy receipt requires current QA registration')
    require(digest({k:item[k] for k in RECEIPT_FIELDS})==item['receipt_fingerprint'],'Export receipt fields changed')
    require(item['project']==identity(project),'Export belongs to another project')
    require(item['source_fingerprint']==source_revision(project),'Export sources changed')
    require(sha(local(project,item['file']))==item['sha256'],'Export bytes changed; review invalidated')
    require(sha(local(project,item['qa_file']))==item['qa_sha256'],'QA bytes changed; review invalidated')
    require(sha(local(project,item['manifest_file']))==item['manifest_sha256'],'Manifest changed; review invalidated')
    require(digest(input_snapshot(project,{'inputs':[item['file'],item['manifest_file']],
            'input_set':{'kind':'episode','manifest':item['manifest_file']}}))==item['qa_inputs_fingerprint'],
            'QA inputs changed; review invalidated')
    return item


def register(project,state,export_id,media,qa_file,manifest='episode.json',platform=None):
    revision=source_revision(project);ident=identity(project)
    qa=read(local(project,qa_file));h=sha(local(project,media))
    require(qa.get('schema_version')==1 and qa.get('project')==ident,'Use the shared QA report for this project')
    require(qa.get('status')=='passed' and qa.get('source_fingerprint')==revision,'QA failed or refers to stale sources')
    require(qa['media']['sha256']==h and qa['media']['file']==media,'QA refers to another media file')
    for name in ('manifest','identity','media','audio_sync','captions'):
        require(qa.get('checks',{}).get(name,{}).get('status')=='passed','Required QA did not pass: '+name)
    require(qa['manifest_sha256']==sha(local(project,manifest)),'QA manifest changed')
    inputs=digest(input_snapshot(project,{'inputs':[media,manifest],
                  'input_set':{'kind':'episode','manifest':manifest}}))
    require(qa.get('inputs_fingerprint')==inputs,'QA dependencies changed; run QA again')
    item={'project':ident,'file':media,'sha256':h,'bytes':local(project,media).stat().st_size,
          'source_fingerprint':revision,'qa_file':qa_file,'qa_sha256':sha(local(project,qa_file)),
          'manifest_file':manifest,'manifest_sha256':sha(local(project,manifest)),
          'qa_inputs_fingerprint':inputs,'complete_decode':True}
    item['receipt_fingerprint']=digest(item)
    old=state.setdefault('artifacts',{}).get(export_id)
    if old and old['receipt_fingerprint']==item['receipt_fingerprint']:
        item=old  # Repeated registration preserves the exact existing review.
    else:
        if old:state.setdefault('artifact_history',[]).append({'export_id':export_id,'receipt':old})
        item.update(at=now(),review=None)
    state['artifacts'][export_id]=item
    if platform:
        # A destination references an exact immutable receipt, never a second copy of its fields.
        state['exports'][platform]={'artifact_id':export_id,'receipt_fingerprint':item['receipt_fingerprint']}
    return item


def for_destination(project,state,platform):
    ref=state.get('exports',{}).get(platform)
    require(ref and set(ref)=={'artifact_id','receipt_fingerprint'},
            'Destination requires an exact export reference; register it again')
    item=current(project,state,ref['artifact_id'])
    require(ref['receipt_fingerprint']==item['receipt_fingerprint'],
            'Destination export receipt changed; register and review the intended file')
    return item


def approve(project,state,export_id,evidence,actions):
    require(evidence.strip(),'Record the actual user decision')
    require(set(actions)<= {'review','publish'} and bool(actions),'Invalid export review action')
    item=current(project,state,export_id)
    item['review']={'at':now(),'evidence':evidence,'actions':sorted(set(actions)),
                    'receipt_fingerprint':item['receipt_fingerprint']}
    return item['review']


def guard_publish(project,state,export_id):
    item=current(project,state,export_id);review=item.get('review')
    require(review and review['receipt_fingerprint']==item['receipt_fingerprint'] and
            'publish' in review['actions'],'Exact exported bytes have no publication approval')
    return item
