"""Versioned local component bundles, hashes, source provenance and existing previews."""
import shutil
from pathlib import Path
from .common import atomic, digest, file_map, identity, identifier, local, locked, now, read, require, sha


def add(library,project,component_id,files,preview,description):
    library=Path(library).resolve();project=Path(project).resolve();identifier(component_id)
    require(bool(description.strip()),'Describe the reusable behavior')
    hashes=file_map(project,files+[preview]);version=digest(hashes)
    with locked(library/'.catalog.lock'):
        catalog_path=library/'catalog.json';catalog=read(catalog_path) if catalog_path.exists() else {'version':1,'assets':[]}
        d=library/'own/motion'/component_id/version
        if d.exists():require(file_map(d,hashes)==hashes,'Cached component bytes changed')
        else:
            for name in hashes:
                dest=local(d,name);dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(local(project,name),dest)
        record={'id':component_id,'category':'own/reusable-code','version':version,
                'directory':str(d.relative_to(library)),'files':hashes,'preview':str((d/preview).relative_to(library)),
                'source_project':identity(project),'source_hashes':hashes,'purpose':description,
                'adaptation_required':['script','word timing','scene content','project identity'],
                'rights':'User project code and supplied assets; dependencies retain their licenses; no publication approval',
                'created_at':now()}
        existing=next((a for a in catalog['assets'] if a.get('id')==component_id and a.get('version')==version),None)
        if not existing:catalog['assets'].append(record);catalog['updated']=now();atomic(catalog_path,catalog)
        return existing or record


def reuse(library,component_id,version,project,out):
    library=Path(library).resolve();project=Path(project).resolve();identity(project)
    catalog=read(library/'catalog.json')
    item=next(a for a in catalog['assets'] if a['id']==component_id and a.get('version')==version)
    src=local(library,item['directory']);require(file_map(src,item['files'])==item['files'],'Component cache damaged')
    dest=local(project,out);require(not dest.exists(),'Reuse destination exists; do not overwrite edits')
    shutil.copytree(src,dest)
    atomic(dest/'reuse-receipt.json',{'source':item,'target_project':identity(project),'at':now(),
                                     'status':'copied-for-adaptation; not approved or mounted'})
    return {'output':str(dest),'files':len(item['files']),'adaptation_required':item['adaptation_required']}
