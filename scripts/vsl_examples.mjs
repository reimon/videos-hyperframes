#!/usr/bin/env node
// Exemplos de VSL: vídeos de vendas de terceiros guardados na Biblioteca de referências com a tag "vsl",
// só para estudo de estrutura (nunca republicar nem copiar falas). Baixa por link do YouTube ou do Instagram
// em 480p, transcreve no computador (faster-whisper) e deixa o exemplo disponível na aba VSL.
//   node scripts/vsl_examples.mjs import [--tag carreira] [--sem-transcricao] <url> [url...]
//   node scripts/vsl_examples.mjs import --arquivo lista.txt      (uma URL por linha; tags depois da URL)
//   node scripts/vsl_examples.mjs transcrever [refId...]          (transcreve os exemplos ainda sem texto)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { analyzeReferenceVideo } from './clone_video.mjs';
import { listReferences, getReferenceById, updateReferenceMeta } from './reference_library.mjs';

export const VSL_TAG = 'vsl';
const MAX_HEIGHT = 480;
const DOWNLOAD_TIMEOUT_MS = 40 * 60 * 1000;
const TAG_RE = /^[a-z0-9][a-z0-9-]{0,30}$/;

// Só links de vídeo do YouTube e do Instagram.
export function checkVslUrl(raw) {
  let u;
  try { u = new URL(String(raw || '').trim()); } catch { return { ok: false, error: 'Link inválido.' }; }
  if (!/^https?:$/.test(u.protocol)) return { ok: false, error: 'Use um link http ou https.' };
  const host = u.hostname.replace(/^(www\.|m\.)/, '');
  const yt = ['youtube.com', 'youtu.be', 'music.youtube.com'].includes(host);
  const ig = host === 'instagram.com';
  if (!yt && !ig) return { ok: false, error: 'Aceito só links do YouTube ou do Instagram.' };
  if (yt && host === 'youtube.com' && !u.searchParams.get('v') && !/^\/(shorts|live|embed)\//.test(u.pathname)) return { ok: false, error: 'Use o link de um vídeo do YouTube (watch, shorts ou youtu.be), não de canal ou playlist.' };
  if (ig && !/^\/(p|reel|reels|tv)\//.test(u.pathname)) return { ok: false, error: 'Use o link de um post ou Reel do Instagram.' };
  return { ok: true, url: u.toString(), plataforma: yt ? 'youtube' : 'instagram' };
}

export const cleanTags = (tags) => [...new Set((Array.isArray(tags) ? tags : String(tags || '').split(','))
  .map((t) => String(t).trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, '-'))
  .filter((t) => TAG_RE.test(t)))].slice(0, 8);

const asrPython = () => path.join(process.env.HOME || os.homedir(), '.local', 'share', 'videos-hyperframes', 'asr-venv', 'bin', 'python');
export const transcriberReady = () => fs.existsSync(asrPython());

// Transcreve com o faster-whisper do ambiente local (npm run video-use:setup-local).
// Transcrição com tempo por palavra fica em library/ (vai junto com a biblioteca de vídeos).
export const transcriptDir = (root, refId) => path.join(root, 'library', 'vsl', 'transcricoes', refId);

export function transcribeLocal(root, videoPath, { language = '', model = 'small', workDir } = {}) {
  if (!transcriberReady()) throw new Error('Transcrição local não instalada: rode npm run video-use:setup-local.');
  fs.mkdirSync(workDir, { recursive: true });
  const lang = /^[a-z]{2}$/.test(String(language).slice(0, 2)) ? String(language).slice(0, 2) : '';
  const r = spawnSync(asrPython(), [path.join(root, 'scripts', 'video-use-transcribe-local.py'), videoPath, '--edit-dir', workDir, '--model', model, '--language', lang], { encoding: 'utf8', timeout: 3 * 60 * 60 * 1000, maxBuffer: 16 * 1024 * 1024 });
  const out = path.join(workDir, 'transcripts', path.basename(videoPath, path.extname(videoPath)) + '.json');
  if (r.status !== 0 || !fs.existsSync(out)) throw new Error((r.stderr || r.stdout || 'A transcrição falhou.').trim().split('\n').slice(-3).join(' '));
  const data = JSON.parse(fs.readFileSync(out, 'utf8'));
  return { text: String(data.text || '').trim(), language: data.language_code || lang || '' };
}

export async function importVslExample(root, { url, tags = [], transcribe = true, log = () => {} }) {
  const chk = checkVslUrl(url);
  if (!chk.ok) throw new Error(chk.error);
  log(`Baixando ${chk.url} (até ${MAX_HEIGHT}p)...`);
  const res = analyzeReferenceVideo(root, { url: chk.url, skipTranscribe: true, maxHeight: MAX_HEIGHT, downloadTimeoutMs: DOWNLOAD_TIMEOUT_MS });
  if (!res?.ok || !res.refId) throw new Error(res?.error || 'Não foi possível baixar o vídeo.');
  const atual = getReferenceById(root, res.refId) || res;
  let item = updateReferenceMeta(root, res.refId, { tags: [...(atual.tags || []), VSL_TAG, ...cleanTags(tags)] });
  log(`${res.fromLibrary ? 'Já estava na biblioteca' : 'Salvo'}: ${item.title} (${Math.round(item.duration || 0)} s)`);
  if (transcribe && !item.transcript) {
    if (!transcriberReady()) {
      log('Sem transcrição local instalada; o exemplo fica sem texto (npm run video-use:setup-local).');
    } else {
      log('Transcrevendo no computador (pode levar alguns minutos em vídeos longos)...');
      const tr = transcribeLocal(root, item.videoPath, { language: item.language && item.language !== 'auto' ? item.language : '', workDir: transcriptDir(root, item.refId) });
      item = updateReferenceMeta(root, item.refId, { transcript: tr.text });
      log(`Transcrição pronta: ${item.wordCount} palavras.`);
    }
  }
  return item;
}

export function listVslExamples(root, { q = '', tag = '' } = {}) {
  const lib = listReferences(root, { tag: VSL_TAG, q });
  let items = lib.items;
  const t = cleanTags([tag])[0];
  if (t) items = items.filter((it) => it.tags.includes(t));
  return {
    itens: items.map((it) => ({
      refId: it.refId, titulo: it.title, autor: it.author || it.authorHandle || '', plataforma: it.platform, url: it.sourceUrl,
      duracao: it.duration, idioma: it.language, palavras: it.wordCount || 0, tags: it.tags.filter((x) => x !== VSL_TAG),
      thumbUrl: it.thumbUrl, videoUrl: it.videoUrl, notas: it.notes || '', favorito: Boolean(it.favorite), salvoEm: it.savedAt,
    })),
    tags: [...new Set(items.flatMap((it) => it.tags))].filter((x) => x !== VSL_TAG).sort(),
    total: lib.items.length,
  };
}

export function vslExampleTranscript(root, refId) {
  const it = getReferenceById(root, refId);
  if (!it || !(it.tags || []).includes(VSL_TAG)) return null;
  return { refId: it.refId, titulo: it.title, transcricao: it.transcript || '', duracao: it.duration };
}

// ---------- CLI ----------
export async function transcribePending(root, { ids = [], log = () => {} } = {}) {
  const pend = listReferences(root, { tag: VSL_TAG }).items.filter((it) => !it.transcript && it.hasAudio !== false && (!ids.length || ids.includes(it.refId)));
  let ok = 0;
  for (const [n, it] of pend.entries()) {
    log(`[${n + 1}/${pend.length}] Transcrevendo ${it.title} (${Math.round((it.duration || 0) / 60)} min)...`);
    try {
      const tr = transcribeLocal(root, it.videoPath, { language: it.language && it.language !== 'auto' ? it.language : '', workDir: transcriptDir(root, it.refId) });
      const up = updateReferenceMeta(root, it.refId, { transcript: tr.text });
      log(`  pronto: ${up.wordCount} palavras.`);
      ok++;
    } catch (err) {
      log(`  ERRO: ${String(err.message || err).slice(0, 300)}`);
    }
  }
  return { total: pend.length, ok };
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  if (cmd === 'transcrever') {
    const r = await transcribePending(rootDir, { ids: rest, log: (m) => console.log(m) });
    console.log(`\nTranscrições: ${r.ok} de ${r.total}.`);
    process.exit(r.ok || !r.total ? 0 : 1);
  }
  if (cmd !== 'import') {
    console.log('Uso: node scripts/vsl_examples.mjs import [--tag carreira] [--sem-transcricao] [--arquivo lista.txt] <url>...');
    process.exit(cmd ? 1 : 0);
  }
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const tags = [];
  const jobs = [];
  let transcribe = true;
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === '--tag') tags.push(rest[++i]);
    else if (a === '--sem-transcricao') transcribe = false;
    else if (a === '--arquivo') {
      for (const line of fs.readFileSync(rest[++i], 'utf8').split('\n')) {
        const [url, ...lt] = line.trim().split(/\s+/);
        if (url && !url.startsWith('#')) jobs.push({ url, tags: lt });
      }
    } else jobs.push({ url: a, tags: [] });
  }
  let ok = 0;
  for (const [n, j] of jobs.entries()) {
    console.log(`\n[${n + 1}/${jobs.length}] ${j.url}`);
    try {
      await importVslExample(root, { url: j.url, tags: [...tags, ...j.tags], transcribe, log: (m) => console.log('  ' + m) });
      ok++;
    } catch (err) {
      console.log(`  ERRO: ${String(err.message || err).split('\n').slice(-2).join(' ')}`);
    }
  }
  console.log(`\nExemplos de VSL: ${ok} de ${jobs.length} prontos.`);
  process.exit(ok || !jobs.length ? 0 : 1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
