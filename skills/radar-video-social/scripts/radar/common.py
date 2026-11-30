import contextlib
import fcntl
import hashlib
import json
import os
import re
import tempfile
from datetime import datetime, timezone
from pathlib import Path


def require(condition, message):
    if not condition:
        raise ValueError(message)


def now():
    return datetime.now(timezone.utc).isoformat()


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True,
                                     separators=(',', ':'), allow_nan=False).encode()).hexdigest()


def sha(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def local(root, name):
    root = Path(root).resolve()
    path = (root / name).resolve()
    require(path.is_relative_to(root) and path != root, 'Path must be inside the project: ' + str(name))
    return path


def identifier(value):
    require(bool(re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]{0,99}', value)), 'Invalid identifier')
    return value


def read(path):
    return json.loads(Path(path).read_text())


def atomic(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix='.' + path.name)
    try:
        with os.fdopen(fd, 'w') as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


@contextlib.contextmanager
def locked(path, blocking=True):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('a') as f:
        fcntl.flock(f, fcntl.LOCK_EX | (0 if blocking else fcntl.LOCK_NB))
        try:
            yield
        finally:
            fcntl.flock(f, fcntl.LOCK_UN)


def file_map(root, names):
    result = {}
    for name in sorted(set(names)):
        p = local(root, name)
        require(p.is_file(), 'Missing file: ' + name)
        result[str(p.relative_to(Path(root).resolve()))] = sha(p)
    return result


def identity(project):
    project = Path(project).resolve()
    campaign = project / 'campaign.json'
    if campaign.exists():
        require(read(campaign)['id'] == project.name, 'Campaign belongs to another project')
    return {'id': project.name, 'root': str(project)}


def source_revision(project):
    state = read(Path(project) / 'campaign.json')
    identity(project)
    for stage in ('script', 'final'):
        item = state['approvals'].get(stage)
        require(item, 'Missing ' + stage + ' approval')
        files = file_map(project, state['files'][stage])
        # Keep the original campaign fingerprint algorithm for compatibility.
        fp = hashlib.sha256(json.dumps(files, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
        require(fp == item['fingerprint'], stage + ' inputs changed after approval')
    require(state['approvals']['final']['script_fingerprint'] == state['approvals']['script']['fingerprint'],
            'Script revision changed')
    return state['approvals']['final']['fingerprint']


def input_snapshot(project, spec):
    """Complete file inventory plus the approval projection, excluding mutable receipts/events."""
    project=Path(project).resolve();names=set(spec.get('inputs',[]));extra={}
    provider=spec.get('input_set')
    if provider:
        require(provider.get('kind')=='episode','Unknown dependency provider')
        manifest_file=provider.get('manifest','episode.json');m=read(local(project,manifest_file))
        state=read(project/'campaign.json')
        extra['campaign']={k:state[k] for k in ('id','files','approvals')}
        names.update([manifest_file,m['script']['file'],m['audio']['file'],'index.html'])
        names.update(m.get('source_files',{}));names.update(m.get('input_files',{}))
        names.update(s['composition'] for s in m['scenes'])
        for files in state['files'].values():names.update(files)
        # Include inventories so added/removed local render resources also invalidate the key.
        for folder in ('assets','compositions'):
            for f in (project/folder).rglob('*'):
                if f.is_file() and not any(x.startswith('.') for x in f.relative_to(project).parts):
                    names.add(str(f.relative_to(project)))
        for name in ('frame.md','index.motion.json','work/check-delivery.json','build.py','package.json','meta.json'):
            path=local(project,name)
            if path.exists():names.add(name)
            else:extra.setdefault('absent',[]).append(name)
    return {'files':file_map(project,names),**extra}
