#!/usr/bin/env node
// Narração local com Kokoro-82M (via `hyperframes tts`), sem chave de API.
// Mesma saída JSON do gemini-tts.mjs: { ok, voices: [{ file, durationSeconds }], metadata }.
// Requer o ambiente Python criado por `npm run tts:kokoro:setup`.
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {resolve, join, dirname} from 'node:path';
import {homedir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export const KOKORO_VOICES_PTBR = [
  {id: 'pf_dora', label: 'Dora (feminina)'},
  {id: 'pm_alex', label: 'Alex (masculina)'},
  {id: 'pm_santa', label: 'Santa (masculina grave)'},
];
export const KOKORO_VENV = join(homedir(), '.local/share/videos-hyperframes/kokoro-venv');

export function kokoroPython() {
  return process.env.HYPERFRAMES_PYTHON || join(KOKORO_VENV, 'bin', 'python');
}

// Checagem rápida (sem abrir o Python) usada pelo painel para mostrar se o Kokoro está pronto.
export function kokoroAvailable(studio) {
  const py = kokoroPython();
  if (!existsSync(py)) return false;
  const cli = join(studio, 'node_modules', '.bin', 'hyperframes');
  if (!existsSync(cli)) return false;
  if (process.env.HYPERFRAMES_PYTHON) return true;
  const lib = join(KOKORO_VENV, 'lib');
  try {
    return spawnSync('sh', ['-c', `ls -d "${lib}"/python*/site-packages/kokoro_onnx >/dev/null 2>&1`]).status === 0;
  } catch {
    return false;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const option = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    if (i < 0) return fallback;
    if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`Falta o valor de --${name}.`);
    return args[i + 1];
  };
  const studio = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const voice = option('voice', 'pf_dora');
  if (!/^[a-z]{2}_[a-z0-9]+$/.test(voice)) throw new Error('Voz Kokoro inválida.');
  const speed = Number(option('speed', '1'));
  if (!(speed >= 0.5 && speed <= 2)) throw new Error('--speed deve estar entre 0.5 e 2.');
  if (!kokoroAvailable(studio)) throw new Error('Kokoro não está instalado. Rode npm run tts:kokoro:setup.');
  const cli = join(studio, 'node_modules', '.bin', 'hyperframes');
  const env = {...process.env, HYPERFRAMES_PYTHON: kokoroPython()};

  if (args.includes('--doctor')) {
    console.log(JSON.stringify({ok: true, provider: 'kokoro', python: env.HYPERFRAMES_PYTHON, voices: KOKORO_VOICES_PTBR.map((v) => v.id)}, null, 2));
    return;
  }

  const slug = option('project', '');
  if (slug && !/^[a-z0-9-]+$/.test(slug)) throw new Error('Nome de projeto inválido.');
  const project = slug ? join(studio, 'videos', slug) : '';
  const textPath = resolve(option('text', project ? join(project, 'roteiro-para-gravar.txt') : ''));
  const paragraphs = Number(option('paragraphs', '30'));
  if (!Number.isInteger(paragraphs) || paragraphs < 1) throw new Error('--paragraphs deve ser um inteiro positivo.');
  const text = readFileSync(textPath, 'utf8').trim().split(/\n\s*\n/).slice(0, paragraphs).join('\n\n');
  if (!text) throw new Error('O roteiro está vazio.');
  const outDir = resolve(option('out', project ? join(project, 'audio', 'kokoro') : join(studio, 'work', 'kokoro')));
  const voiceDir = join(outDir, 'assets', 'voice');
  mkdirSync(voiceDir, {recursive: true});
  let wav = join(voiceDir, `narracao-${voice}.wav`);
  for (let n = 2; existsSync(wav); n++) wav = join(voiceDir, `narracao-${voice}-${n}.wav`);

  const r = spawnSync(cli, ['tts', text, '--voice', voice, '--speed', String(speed), '--lang', voice.startsWith('p') ? 'pt-br' : '', '-o', wav, '--json'].filter(Boolean), {cwd: studio, env, encoding: 'utf8', timeout: 600000});
  let out = null;
  try { out = JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch {}
  if (r.status !== 0 || !out?.ok || !existsSync(wav)) {
    throw new Error(out?.error || r.stderr?.trim() || 'Falha na geração de áudio com Kokoro.');
  }
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', wav], {encoding: 'utf8', timeout: 15000});
  const duration = Number(JSON.parse(probe.stdout || '{}').format?.duration);
  if (!(duration > 0)) throw new Error('O áudio gerado está vazio.');
  const generated = [{id: 'narracao', path: wav, duration_s: duration, words: []}];
  const metaPath = join(outDir, 'audio_meta.json');
  writeFileSync(join(outDir, 'texto.txt'), text + '\n');
  writeFileSync(metaPath, JSON.stringify({tts_provider: 'kokoro', tts_model: 'kokoro-82m', voice_id: voice, speed, language: 'pt-BR', synthetic: true, voices: generated, total_duration_s: duration, timing_status: 'not-transcribed'}, null, 2) + '\n');
  console.log(JSON.stringify({ok: true, provider: 'kokoro', voice, language: 'pt-BR', voices: generated.map((v) => ({file: v.path, durationSeconds: v.duration_s})), metadata: metaPath}, null, 2));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
