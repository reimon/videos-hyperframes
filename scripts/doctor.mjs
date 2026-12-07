// Diagnóstico completo do ecossistema do estúdio (Node, FFmpeg, Whisper,
// auto-editor, Three.js, Python, OpenMontage, Hypit, SFX e credenciais opcionais).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

function readJsonSafe(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function cmdProbe(bin, args = ['--version']) {
  const r = spawnSync(bin, args, { encoding: 'utf8', timeout: 6000 });
  if (r.error || r.status !== 0) return null;
  return (r.stdout || r.stderr || '').trim().split('\n')[0] || 'ok';
}

function hasEnvOrConfigKey(keyNames, configFiles = []) {
  for (const k of keyNames) {
    if (process.env[k] && process.env[k].trim()) return `env:${k}`;
  }
  const cfgDir = path.join(os.homedir(), '.config', 'videos-hyperframes');
  for (const file of configFiles) {
    const p = path.join(cfgDir, file);
    if (!fs.existsSync(p)) continue;
    try {
      const content = fs.readFileSync(p, 'utf8');
      for (const k of keyNames) {
        if (new RegExp(`^\\s*${k}\\s*=\\s*\\S+`, 'm').test(content)) {
          return `${file}:${k}`;
        }
      }
    } catch {
      // ignora erro de leitura
    }
  }
  return null;
}

export function runDoctor(root, opts = {}) {
  const checks = [];
  const add = (group, name, status, detail, fix = null) => {
    checks.push({ group, name, status, detail, ...(fix ? { fix } : {}) });
  };

  // 1. Núcleo Node e Motor
  add('Núcleo Node & Motor', 'Node.js', 'ok', process.version);
  const hfPkg = readJsonSafe(path.join(root, 'node_modules', 'hyperframes', 'package.json'));
  add('Núcleo Node & Motor', 'HyperFrames', hfPkg ? 'ok' : 'erro', hfPkg ? `v${hfPkg.version}` : 'ausente', hfPkg ? null : 'Rode npm install na raiz.');
  const gsapPkg = readJsonSafe(path.join(root, 'node_modules', 'gsap', 'package.json'));
  add('Núcleo Node & Motor', 'GSAP', gsapPkg ? 'ok' : 'erro', gsapPkg ? `v${gsapPkg.version}` : 'ausente', gsapPkg ? null : 'Rode npm install na raiz.');
  const threePkg = readJsonSafe(path.join(root, 'node_modules', 'three', 'package.json'));
  const hasThreeBuild = fs.existsSync(path.join(root, 'node_modules', 'three', 'build', 'three.module.js'));
  add(
    'Núcleo Node & Motor',
    'Three.js (cenas 3D)',
    threePkg && hasThreeBuild ? 'ok' : 'aviso',
    threePkg && hasThreeBuild ? `v${threePkg.version} (three.module.js pronto)` : 'ausente',
    threePkg && hasThreeBuild ? null : 'Rode npm install para habilitar stage-3d.'
  );

  // 2. Mídia, Transcrição e Visão
  const ffVer = cmdProbe('ffmpeg', ['-version']);
  add('Mídia & Visão', 'FFmpeg', ffVer ? 'ok' : 'erro', ffVer || 'não encontrado', ffVer ? null : 'Instale via brew install ffmpeg.');
  const fpVer = cmdProbe('ffprobe', ['-version']);
  add('Mídia & Visão', 'FFprobe', fpVer ? 'ok' : 'erro', fpVer || 'não encontrado', fpVer ? null : 'Instale junto com ffmpeg.');
  const whOk = cmdProbe('whisper', ['--help']);
  add('Mídia & Visão', 'Whisper local', whOk ? 'ok' : 'erro', whOk ? 'disponível' : 'não encontrado', whOk ? null : 'Instale openai-whisper.');
  const aeVer = cmdProbe('auto-editor', ['--version']);
  add(
    'Mídia & Visão',
    'auto-editor (trim:silence)',
    aeVer ? 'ok' : 'aviso',
    aeVer || 'não encontrado',
    aeVer ? null : 'Instale via pipx install auto-editor ou brew.'
  );
  if (process.platform === 'darwin') {
    const hasOsa = cmdProbe('osascript', ['-l', 'JavaScript', '-e', '"ok"']);
    add('Mídia & Visão', 'Apple Vision (frame:auto)', hasOsa ? 'ok' : 'aviso', hasOsa ? 'nativo macOS disponível' : 'indisponível');
  } else {
    add('Mídia & Visão', 'Visão (frame:auto)', 'aviso', 'fallback centro/OpenCV (fora do macOS)');
  }

  // 3. Python e Orquestração
  const pyVer = cmdProbe('python3', ['--version']);
  add('Python & Orquestração', 'Python 3', pyVer ? 'ok' : 'erro', pyVer || 'não encontrado');
  const omPy = path.join(root, 'openmontage', '.venv', 'bin', 'python');
  const omVer = fs.existsSync(omPy) ? cmdProbe(omPy, ['--version']) : null;
  add(
    'Python & Orquestração',
    'OpenMontage (.venv)',
    omVer ? 'ok' : 'aviso',
    omVer ? `${omVer} em openmontage/.venv` : 'ambiente não encontrado',
    omVer ? null : fs.existsSync(path.join(root, 'openmontage', 'setup.py'))
      ? 'Configure openmontage/.venv para pipelines declarativos.'
      : 'Rode npm run setup:submodules e depois configure openmontage/.venv.'
  );
  const hypitBin = path.join(root, 'hypit', 'hypit');
  add(
    'Python & Orquestração',
    'Hypit (engenharia reversa)',
    fs.existsSync(hypitBin) ? 'ok' : 'aviso',
    fs.existsSync(hypitBin) ? './hypit/hypit disponível' : 'ausente',
    fs.existsSync(hypitBin) ? null : 'Rode npm run setup:submodules (git submodule update --init).'
  );

  // 4. Biblioteca de Áudio e Ativos
  const sfxDir = path.join(root, 'assets', 'sfx');
  const foleyDir = path.join(sfxDir, 'foley');
  const sfxFiles = fs.existsSync(sfxDir) ? fs.readdirSync(sfxDir).filter((f) => /\.(wav|mp3|m4a)$/i.test(f)) : [];
  const foleyFiles = fs.existsSync(foleyDir) ? fs.readdirSync(foleyDir).filter((f) => /\.(wav|mp3|m4a|ogg)$/i.test(f)) : [];
  add(
    'Áudio & Ativos',
    'Biblioteca SFX / Foley',
    sfxFiles.length >= 6 ? 'ok' : 'aviso',
    `${sfxFiles.length} efeitos base${foleyFiles.length ? `, ${foleyFiles.length} foley customizados` : ' (nenhum foley customizado em assets/sfx/foley/)'}`,
    sfxFiles.length >= 6 ? null : 'Rode python3 scripts/audio_pipeline.py --rebuild-sfx.'
  );
  const hasFont = fs.existsSync(path.join(root, 'template', 'assets', 'fonts', 'Manrope.ttf'));
  add('Áudio & Ativos', 'Fonte local Manrope', hasFont ? 'ok' : 'erro', hasFont ? 'presente no template' : 'ausente');

  // 5. Credenciais e Integrações Opcionais
  const brollKey = hasEnvOrConfigKey(['PIXABAY_API_KEY', 'PEXELS_API_KEY'], ['broll.env', 'pexels.env']);
  add(
    'Integrações Opcionais',
    'B-Roll API (Pixabay/Pexels)',
    brollKey ? 'ok' : 'info',
    brollKey ? `configurada (${brollKey})` : 'não configurada (usa fallback procedural)'
  );
  const geminiKey = hasEnvOrConfigKey(['GEMINI_API_KEY', 'GOOGLE_API_KEY'], ['gemini-tts.env', 'gemini.env', 'tts.env']);
  add(
    'Integrações Opcionais',
    'Gemini TTS',
    geminiKey ? 'ok' : 'info',
    geminiKey ? `configurada (${geminiKey})` : 'não configurada (use npm run tts:configure se precisar)'
  );
  const heygenKey = hasEnvOrConfigKey(['HEYGEN_API_KEY'], ['heygen.env']);
  add(
    'Integrações Opcionais',
    'HeyGen Avatar',
    heygenKey ? 'ok' : 'info',
    heygenKey ? `configurada (${heygenKey})` : 'não configurada'
  );
  const ghOk = cmdProbe('gh', ['auth', 'status']);
  add(
    'Integrações Opcionais',
    'GitHub CLI (gh)',
    ghOk ? 'ok' : 'info',
    ghOk ? 'autenticado' : 'não autenticado'
  );

  const errors = checks.filter((c) => c.status === 'erro').length;
  const warnings = checks.filter((c) => c.status === 'aviso').length;
  const report = { ok: errors === 0, errors, warnings, checks };

  if (opts.silent) return report;
  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
    return report;
  }

  let currentGroup = null;
  const badge = { ok: '[OK]   ', aviso: '[AVISO]', erro: '[ERRO] ', info: '[INFO] ' };
  for (const c of checks) {
    if (c.group !== currentGroup) {
      currentGroup = c.group;
      console.log(`\n${currentGroup}`);
    }
    console.log(`  ${badge[c.status]} ${c.name}: ${c.detail}`);
    if (c.fix) console.log(`           -> ${c.fix}`);
  }
  console.log(`\nResumo do Doctor: ${report.ok ? 'PRONTO PARA PRODUÇÃO' : 'CORRIJA OS ERROS ACIMA'} (${errors} erro(s), ${warnings} aviso(s)).`);
  return report;
}
