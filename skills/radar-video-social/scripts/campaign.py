#!/usr/bin/env python3
"""Estado local e integridade das aprovações; não autentica pessoas nem publica."""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from urllib.parse import urlparse
from radar import artifacts
from radar.common import identity

PLATFORMS = ('instagram', 'linkedin', 'tiktok')


def now():
    return datetime.now(timezone.utc).isoformat()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(path):
    h = hashlib.sha256()
    with path.open('rb') as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def local(project, name):
    p = (project / name).resolve()
    require(p.is_relative_to(project), 'O arquivo precisa estar dentro do episódio.')
    return p


def fingerprint(project, files):
    require(bool(files), 'Nenhum arquivo foi registrado para esta etapa.')
    digests = {}
    for name in sorted(files):
        p = local(project, name)
        require(p.is_file(), f'Arquivo aprovado ausente: {name}')
        digests[name] = sha(p)
    encoded = json.dumps(digests, sort_keys=True, separators=(',', ':')).encode()
    return hashlib.sha256(encoded).hexdigest(), digests


def approved(state, project, stage):
    approval = state['approvals'].get(stage)
    require(approval, f'Falta aprovação humana da etapa {stage}.')
    current, _ = fingerprint(project, state['files'][stage])
    require(current == approval['fingerprint'], f'Arquivos de {stage} mudaram após a aprovação.')
    if stage == 'final':
        script = approved(state, project, 'script')
        require(script['fingerprint'] == approval['script_fingerprint'], 'O roteiro aprovado mudou desde a validação final.')
    return approval


def destination(state, project, platform, complete=False):
    require(state.get('plan'), 'Registre o plano de publicação na etapa final.')
    plan = json.loads(local(project, state['plan']).read_text())
    destinations = plan.get('destinations', [])
    matches = [d for d in destinations if d.get('platform') == platform]
    require(len(matches) == 1, 'Deve existir exatamente um destino da plataforma no plano.')
    d = matches[0]
    if complete:
        require(state['plan'] in state['files']['final'], 'O plano não está entre os arquivos da validação final.')
        for key in ('handle', 'visibility', 'media_file', 'caption_file', 'cover_file'):
            require(isinstance(d.get(key), str) and bool(d[key].strip()), f'Destino sem {key} confirmado.')
        selector = d.get('account_selector')
        if selector is not None:
            require(isinstance(selector, dict), 'Seletor de conta precisa ser um objeto.')
            require(selector.get('provider') == 'metricool' and selector.get('transport') == 'browser-ui', 'Seletor exige Metricool via interface autenticada.')
            require(isinstance(selector.get('brand_id'), str) and selector['brand_id'].isdigit(), 'Seletor sem ID real da marca Metricool.')
            require(isinstance(selector.get('brand_name'), str) and bool(selector['brand_name'].strip()), 'Seletor sem nome da marca confirmado.')
            require(selector.get('platform') == platform and selector.get('profile_label') == d['handle'], 'Seletor diverge da rede ou do perfil aprovado.')
            require(isinstance(selector.get('verified_at'), str) and bool(selector['verified_at'].strip()), 'Seletor sem data de verificação.')
            require(isinstance(selector.get('evidence'), str) and bool(selector['evidence'].strip()), 'Seletor sem evidência de verificação.')
        else:
            require(isinstance(d.get('account_id'), str) and bool(d['account_id'].strip()), 'Destino sem account_id confirmado.')
        require(d.get('mode') in ('publish', 'schedule'), 'Modo deve ser publish ou schedule.')
        if d['mode'] == 'schedule':
            at = datetime.fromisoformat(d.get('scheduled_at', '').replace('Z', '+00:00'))
            require(at.tzinfo is not None and at > datetime.now(timezone.utc), 'Agendamento exige uma data futura com fuso.')
            require(bool(d.get('timezone')), 'Agendamento sem fuso identificado.')
        for key in ('caption_file', 'cover_file'):
            name = str(local(project, d[key]).relative_to(project))
            require(name in state['files']['final'], f'{key} não faz parte do pacote aprovado.')
    return d


def guard(state, project, action, platform=None):
    identity(project)
    approved(state, project, 'script')
    if action == 'produce':
        return {'ready': True, 'action': action}
    approval = approved(state, project, 'final')
    require(action in approval['actions'], f'A validação final não autoriza {action}.')
    if action == 'publish':
        require(platform in PLATFORMS, 'Indique a plataforma.')
        d = destination(state, project, platform, complete=True)
        export = artifacts.for_destination(project, state, platform)
        artifacts.guard_publish(project, state, state['exports'][platform]['artifact_id'])
        require(export['source_fingerprint'] == approval['fingerprint'], 'A exportação pertence a outra revisão final.')
        require(export['file'] == str(local(project, d['media_file']).relative_to(project)), 'O vídeo verificado difere do plano.')
        require(sha(local(project, export['file'])) == export['sha256'], 'O MP4 foi alterado após a verificação.')
        previous = state['publications'].get(platform)
        if previous:
            require(previous['status'] == 'failed', 'Destino já enviado ou com resultado incerto; consulte o recibo antes de reenviar.')
            require(previous['attempt'] < 2, 'Duas tentativas já foram feitas; investigar antes de outro envio.')
    return {'ready': True, 'action': action, 'platform': platform}


def run(args, project, state):
    command = args.command
    if command == 'status':
        return state
    if command == 'register':
        files = set()
        for name in args.files:
            p = local(project, name)
            require(p.exists(), f'Arquivo ou pasta ausente: {name}')
            require(p != project, 'Registre arquivos ou subpastas, não a raiz inteira do episódio.')
            for f in ([p] if p.is_file() else sorted(p.rglob('*'))):
                if f.is_file() and not any(part.startswith('.') for part in f.relative_to(project).parts):
                    files.add(str(local(project, str(f)).relative_to(project)))
        if args.plan:
            require(args.stage == 'final', 'O plano pertence à revisão final.')
            plan_path = local(project, args.plan)
            plan = json.loads(plan_path.read_text())
            state['plan'] = str(plan_path.relative_to(project))
            files.add(state['plan'])
            seen = set()
            for d in plan.get('destinations', []):
                require(d.get('platform') in PLATFORMS and d['platform'] not in seen, 'Plataforma inválida ou duplicada no plano.')
                seen.add(d['platform'])
                for key in ('caption_file', 'cover_file'):
                    require(d.get(key), f'Plano sem {key}.')
                    files.add(str(local(project, d[key]).relative_to(project)))
        require('campaign.json' not in files, 'Não inclua o estado mutável nos arquivos aprovados.')
        fingerprint(project, files)
        state['files'][args.stage] = sorted(files)
        return {'registered': args.stage, 'files': len(files)}
    if command == 'approve':
        require(bool(args.evidence.strip()), 'Registre a decisão real recebida do usuário.')
        fp, files = fingerprint(project, state['files'][args.stage])
        item = {'at': now(), 'fingerprint': fp, 'files': files, 'evidence': args.evidence, 'actions': []}
        if args.stage == 'final':
            item['script_fingerprint'] = approved(state, project, 'script')['fingerprint']
            item['actions'] = sorted(set(args.actions))
            require('render' in item['actions'], 'A validação final precisa autorizar render.')
        state['approvals'][args.stage] = item
        return {'approved': args.stage, 'fingerprint': fp, 'actions': item['actions']}
    if command == 'guard':
        return guard(state, project, args.action, args.platform)
    if command == 'verify-export':
        guard(state, project, 'render')
        export_id = args.export_id or Path(args.media).stem
        if args.platform and state.get('plan'):
            target = destination(state, project, args.platform)
            require(local(project, args.media) == local(project, target['media_file']), 'O MP4 difere do plano.')
        return artifacts.register(project, state, export_id, args.media, args.qa, args.manifest, args.platform)
    if command == 'approve-export':
        return artifacts.approve(project, state, args.export_id, args.evidence, args.actions)
    if command == 'guard-export':
        return artifacts.current(project, state, args.export_id)
    if command == 'begin-publish':
        guard(state, project, 'publish', args.platform)
        d = destination(state, project, args.platform, complete=True)
        prior = state['publications'].get(args.platform)
        export = artifacts.for_destination(project, state, args.platform)
        payload = {'episode': state['id'], 'destination': d, 'media_sha256': export['sha256'],
                   'final_fingerprint': state['approvals']['final']['fingerprint']}
        key = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()
        item = {'status': 'in_flight', 'attempt': (prior['attempt'] if prior else 0) + 1, 'at': now(),
                'account_id': d.get('account_id'), 'account_selector': d.get('account_selector'),
                'handle': d['handle'], 'idempotency_key': key,
                'remote_id': None, 'url': None, 'evidence': None}
        state['publications'][args.platform] = item
        return item
    if command == 'receipt':
        item = state['publications'].get(args.platform)
        require(item, 'Nenhuma tentativa de publicação registrada.')
        require(item['status'] not in ('published', 'scheduled') or (item['status'] == 'scheduled' and args.status == 'published'), 'Um envio concluído não pode virar falha ou nova tentativa.')
        require(bool(args.evidence.strip()), 'Registre a resposta observada do provedor.')
        if args.status in ('published', 'scheduled'):
            require(bool(args.remote_id), 'Recibo concluído exige ID remoto.')
        if args.status == 'published':
            u = urlparse(args.url or '')
            domain = {'instagram': 'instagram.com', 'linkedin': 'linkedin.com', 'tiktok': 'tiktok.com'}[args.platform]
            require(u.scheme == 'https' and (u.hostname == domain or (u.hostname or '').endswith('.' + domain)), 'Publicação exige link HTTPS real da plataforma.')
        item.update(status=args.status, updated_at=now(), evidence=args.evidence,
                    remote_id=args.remote_id or item.get('remote_id'), url=args.url or item.get('url'))
        return item
    raise ValueError('Comando desconhecido.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--project', required=True)
    subs = parser.add_subparsers(dest='command', required=True)
    p = subs.add_parser('init')
    p.add_argument('--topic-id', required=True); p.add_argument('--title', required=True)
    p.add_argument('--selection-evidence', required=True)
    subs.add_parser('status')
    p = subs.add_parser('register'); p.add_argument('--stage', choices=['script', 'final'], required=True)
    p.add_argument('--files', nargs='+', required=True); p.add_argument('--plan')
    p = subs.add_parser('approve'); p.add_argument('--stage', choices=['script', 'final'], required=True)
    p.add_argument('--evidence', required=True); p.add_argument('--actions', nargs='+', choices=['render', 'publish'], default=['render'])
    p = subs.add_parser('guard'); p.add_argument('action', choices=['produce', 'render', 'publish']); p.add_argument('--platform', choices=PLATFORMS)
    p = subs.add_parser('verify-export'); p.add_argument('--platform', choices=PLATFORMS)
    p.add_argument('--export-id'); p.add_argument('--qa', required=True); p.add_argument('--manifest', default='episode.json')
    p.add_argument('--media', required=True); p.add_argument('--duration', type=float, help='Legacy compatibility; dimensions and duration are validated by shared QA')
    p.add_argument('--width', type=int, default=1080); p.add_argument('--height', type=int, default=1920); p.add_argument('--fps', type=int, default=60)
    p = subs.add_parser('approve-export'); p.add_argument('--export-id', required=True)
    p.add_argument('--evidence', required=True); p.add_argument('--actions', nargs='+', choices=['review','publish'], default=['review'])
    p = subs.add_parser('guard-export'); p.add_argument('--export-id', required=True)
    p = subs.add_parser('begin-publish'); p.add_argument('--platform', choices=PLATFORMS, required=True)
    p = subs.add_parser('receipt'); p.add_argument('--platform', choices=PLATFORMS, required=True)
    p.add_argument('--status', choices=['processing', 'published', 'scheduled', 'failed', 'unknown'], required=True)
    p.add_argument('--remote-id'); p.add_argument('--url'); p.add_argument('--evidence', required=True)
    args = parser.parse_args()
    project = Path(args.project).expanduser().resolve()
    if args.command == 'init':
        project.mkdir(parents=True, exist_ok=True)
    require(project.is_dir(), 'Diretório do episódio não existe.')
    path = project / 'campaign.json'
    with (project / '.campaign.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if args.command == 'init':
            require(not path.exists(), 'Campanha já existe; retome com status.')
            require(bool(args.selection_evidence.strip()), 'Falta a seleção recebida do usuário.')
            state = {'version': 1, 'id': project.name, 'title': args.title, 'topic_id': args.topic_id,
                     'selected_at': now(), 'selection_evidence': args.selection_evidence,
                     'files': {'script': [], 'final': []}, 'approvals': {}, 'plan': None,
                     'exports': {}, 'publications': {}, 'events': []}
            result = {'created': str(path)}
        else:
            require(path.is_file(), 'Inicie a campanha após a escolha do tema.')
            state = json.loads(path.read_text())
            result = run(args, project, state)
        if args.command not in ('status', 'guard', 'guard-export'):
            state['events'].append({'at': now(), 'command': args.command, 'stage': getattr(args, 'stage', None), 'platform': getattr(args, 'platform', None)})
            with tempfile.NamedTemporaryFile('w', dir=project, delete=False, encoding='utf-8') as temp:
                json.dump(state, temp, ensure_ascii=False, indent=2); temp.write('\n')
            os.replace(temp.name, path)
        print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, OSError, StopIteration, subprocess.SubprocessError) as error:
        print(json.dumps({'ok': False, 'error': str(error)}, ensure_ascii=False), file=sys.stderr)
        sys.exit(2)
