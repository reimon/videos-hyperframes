#!/usr/bin/env python3
"""Inventário local sem executar modelos, ler segredos ou conectar contas."""
import argparse
import json
from pathlib import Path
import shutil

p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--root', default=str(Path.home() / 'devpro/videos-hyperframes'))
a = p.parse_args()
root = Path(a.root).expanduser().resolve()
home = Path.home()
credential = home / '.config/videos-hyperframes/gemini-tts.env'
inventory_path = root / 'editorial/connections/metricool.json'
inventory = json.loads(inventory_path.read_text()) if inventory_path.is_file() else {}
report = {
    'studio_root': str(root), 'studio_exists': root.is_dir(),
    'executables': {x: shutil.which(x) for x in ['node', 'npm', 'ffmpeg', 'ffprobe', 'whisper', 'yt-dlp', 'auto-editor', 'hypit', 'remotion']},
    'skills': {x: (home / '.agents/skills' / x / 'SKILL.md').is_file() for x in ['hyperframes', 'hyperframes-cli', 'hyperframes-core', 'hyperframes-animation', 'hyperframes-keyframes', 'hypit', 'remotion-best-practices', 'remotion-to-hyperframes']},
    'approved_references': {x: (root / x).exists() for x in ['template/style.json', 'scripts/studio.mjs', 'scripts/gemini-tts.mjs', 'videos/rea-instagram-03/vertical-layout.mjs', 'videos/rea-engenharia-reversa-02/generate-narration.mjs']},
    'gemini_credential_file_present': credential.is_file(),
    'gemini_credential_permissions_private': (credential.stat().st_mode & 0o077) == 0 if credential.is_file() else None,
    'gemini_model_availability': 'not-queried',
    'metricool_installed': 'query-plugin-discovery', 'social_accounts': 'query-authenticated-connector',
    'dot_local_computer_connection': 'verify-in-dot-profile',
    'metricool_inventory': {
        'file': str(inventory_path), 'present': inventory_path.is_file(),
        'verified_at': inventory.get('verified_at'),
        'saved_transport': inventory.get('access', {}).get('transport'),
        'brand': inventory.get('brand'),
        'recorded_platforms': sorted(inventory.get('accounts', {})),
        'live_connection_verified_by_this_script': False,
        'note': 'Inventário salvo; revalidar sessão, conta e permissões na interface/conector atual.',
    },
    'image_generation': 'use-session-built-in-tool',
}
print(json.dumps(report, ensure_ascii=False, indent=2))
