// Painel web local do Estúdio HyperFrames (Node HTTP nativo, zero dependências).
// Oferece Central de Criação, assistente Clonar Vídeo (Avatar HeyGen, Só Voz sem aparecer,
// Storyboard), editor NLE com timeline visual, Chat IA local, player MP4 e SSE em tempo real.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { listBrands, saveBrand } from './brands.mjs';
import { runDoctor } from './doctor.mjs';
import { detectStudioEdits } from './sync_studio.mjs';
import { listProjectAssets, saveProjectScenes, saveProjectCaptions, getAudioWaveformBars, getVideoFilmstrip } from './project_editor.mjs';
import { interpretNleCommand, detectUserAiProvider, listUserAiProviders } from './ai_command.mjs';
import {
  listProjectMediaDetailed,
  listSharedLibrary,
  saveUploadedAsset,
  importFromSharedLibrary,
  fetchAndPrepBroll,
} from './media_library.mjs';
import { createJob, getJob, attachSseClient, probeLocalPort } from './job_runner.mjs';
import { listEditorialSources, createProjectFromScript } from './create_from_script.mjs';
import { getStudioCapabilities, analyzeReferenceVideo } from './clone_video.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const UI_HTML_PATH = path.join(__dirname, 'dashboard_ui.html');
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_ACTIONS = new Set([
  'sync',
  'frame-auto',
  'cutout-auto',
  'draft-scenes',
  'brand-apply',
  'build',
  'qa-rhythm',
  'audio-master',
  'transcribe',
  'trim-silence',
  'preview',
  'stop',
  'render',
  'export-zip',
  'approve-plan',
]);

function readJsonSafe(file) {
  try {
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  } catch {
    return null;
  }
}

function readTextSafe(file) {
  try {
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  } catch {
    return '';
  }
}

function runNodeScriptAsync(scriptArgs, cwd, timeoutMs = 600000) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, scriptArgs, { cwd, env: process.env });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      stderr += '\nTempo limite excedido.';
    }, timeoutMs);
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ ok: false, exitCode: 1, stdout, stderr: stderr + err.message });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, exitCode: code ?? 1, stdout, stderr });
    });
  });
}

function computeNextStep(info) {
  if (info.studioPendingEdits) {
    return { action: 'sync', label: 'Sincronizar edições do Studio', step: 3 };
  }
  if (!info.hasTranscript) {
    return { action: 'transcribe', label: 'Transcrever fala (Whisper)', step: 1 };
  }
  if (!info.hasAutoFraming) {
    return { action: 'frame-auto', label: 'Calibrar enquadramento automático', step: 2 };
  }
  if (info.sceneCount <= 1) {
    return { action: 'draft-scenes', label: 'Gerar rascunho de cenas', step: 3 };
  }
  if (info.qaPass === null) {
    return { action: 'qa-rhythm', label: 'Rodar QA de ritmo', step: 3 };
  }
  if (info.audioLufs === null) {
    return { action: 'audio-master', label: 'Masterizar áudio (-14 LUFS)', step: 4 };
  }
  if (info.exportsCount === 0) {
    return { action: 'render', label: 'Renderizar MP4 final', step: 5 };
  }
  return { action: 'preview', label: 'Revisar no HyperFrames Studio', step: 4 };
}

export function scanProjects(root) {
  const videosDir = path.join(root, 'videos');
  if (!fs.existsSync(videosDir)) return [];
  const entries = fs.readdirSync(videosDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  const list = [];
  for (const d of entries) {
    const dir = path.join(videosDir, d.name);
    const v = readJsonSafe(path.join(dir, 'video.json'));
    if (!v) continue;
    const qa = readJsonSafe(path.join(dir, 'qa-ritmo.json'));
    const audioQa = readJsonSafe(path.join(dir, 'audio-qa.json'));
    const plano = readJsonSafe(path.join(dir, 'plano.json'));
    const syncState = detectStudioEdits(dir);
    const exportsDir = path.join(dir, 'exports');
    const exportsList = fs.existsSync(exportsDir)
      ? fs.readdirSync(exportsDir).filter((f) => /\.(mp4|zip)$/i.test(f)).sort().reverse()
      : [];
    const mp4Exports = exportsList.filter((f) => /\.mp4$/i.test(f));
    const stat = fs.statSync(path.join(dir, 'video.json'));
    const hasTranscript = fs.existsSync(path.join(dir, 'transcricao-original.json')) || fs.existsSync(path.join(dir, 'DIRECAO.md'));
    const item = {
      slug: d.name,
      name: v.name ?? d.name,
      duration: Number(v.duration ?? 0),
      brand: v.brand ?? 'kaiketsu',
      accent: v.theme?.accent ?? '#e5a93c',
      badge: v.badge ?? '',
      audioPreset: v.audioPreset ?? 'editorial',
      composition: v.composition ?? 'legacy',
      sceneCount: Array.isArray(v.scenes) ? v.scenes.length : (v.blocks?.length ?? 0),
      hasTranscript,
      hasAutoFraming: Boolean(v.framing?.auto || fs.existsSync(path.join(dir, 'safe-zones.json'))),
      qaPass: qa ? Boolean(qa.pass) : null,
      qaBeatsPerMin: qa?.beatsPerMin ?? null,
      qaMaxGap: qa?.maxGap?.span ?? null,
      audioLufs: audioQa?.integrated_lufs ?? null,
      audioClipping: audioQa?.clipping ?? null,
      studioPendingEdits: syncState.hasEdits,
      planApproved: Boolean(plano?.approved),
      exportsCount: exportsList.length,
      latestExport: mp4Exports[0] ?? exportsList[0] ?? null,
      updatedAt: stat.mtime.toISOString(),
    };
    item.nextStep = computeNextStep(item);
    list.push(item);
  }
  return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function getProjectDetail(root, slug) {
  if (!SLUG_RE.test(slug)) return null;
  const dir = path.join(root, 'videos', slug);
  if (!fs.existsSync(path.join(dir, 'video.json'))) return null;
  const exportsDir = path.join(dir, 'exports');
  const exportsList = fs.existsSync(exportsDir)
    ? fs.readdirSync(exportsDir).filter((f) => /\.(mp4|zip)$/i.test(f)).sort().reverse()
    : [];
  const summary = scanProjects(root).find((p) => p.slug === slug) ?? null;
  const video = readJsonSafe(path.join(dir, 'video.json'));
  const legJson = readJsonSafe(path.join(dir, 'legendas.json'));
  const aiProviders = listUserAiProviders().map(({ id, label }) => ({ id, label }));
  const aiProvider = detectUserAiProvider();
  return {
    slug,
    summary,
    video,
    captions: legJson?.captions ?? video?.captions ?? [],
    assets: listProjectAssets(dir),
    mediaItems: listProjectMediaDetailed(dir),
    waveformBars: getAudioWaveformBars(dir, 96),
    filmstrip: getVideoFilmstrip(dir, 16),
    aiConnected: aiProviders.length > 0,
    aiProviderLabel: aiProvider?.label || 'Modo Local',
    aiProviders,
    qaRhythm: readJsonSafe(path.join(dir, 'qa-ritmo.json')),
    qaRhythmMd: readTextSafe(path.join(dir, 'QA-RITMO.md')),
    directionMd: readTextSafe(path.join(dir, 'DIRECAO.md')),
    audioQa: readJsonSafe(path.join(dir, 'audio-qa.json')),
    safeZones: readJsonSafe(path.join(dir, 'safe-zones.json')),
    plano: readJsonSafe(path.join(dir, 'plano.json')),
    syncState: detectStudioEdits(dir),
    exports: exportsList,
  };
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

const MIME_MAP = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.zip': 'application/zip',
  '.ttf': 'font/ttf',
};

function serveProjectFile(root, slug, relParts, req, res) {
  if (!SLUG_RE.test(slug) || !relParts.length || relParts.some((p) => !p || p === '..' || p === '.')) {
    sendJson(res, 400, { error: 'Parâmetros de mídia inválidos.' });
    return;
  }
  const baseDir = path.resolve(root, 'videos', slug);
  const filePath = path.resolve(baseDir, ...relParts);
  if (!filePath.startsWith(baseDir + path.sep) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    sendJson(res, 404, { error: 'Arquivo de mídia não encontrado.' });
    return;
  }
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_MAP[ext] || 'application/octet-stream';
  const range = req.headers?.range;

  if (range && ['.mp4', '.mov', '.webm', '.mp3', '.wav', '.m4a'].includes(ext)) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
    if (Number.isNaN(start) || start >= stat.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': mime,
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Type': mime,
    'Content-Length': stat.size,
    'Accept-Ranges': 'bytes',
  });
  fs.createReadStream(filePath).pipe(res);
}

function readBinaryBody(req, maxBytes = 350 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Arquivo excede o limite de 350 MB.'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 512 * 1024) reject(new Error('Payload muito grande'));
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

export async function handleDashboardRequest(root, req, res) {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    const p = url.pathname;

    if (req.method === 'GET' && p === '/') {
      const html = fs.readFileSync(UI_HTML_PATH, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (req.method === 'GET' && p === '/api/assets/manrope.ttf') {
      const fontPath = path.join(root, 'template', 'assets', 'fonts', 'Manrope.ttf');
      if (!fs.existsSync(fontPath)) {
        sendJson(res, 404, { error: 'Fonte Manrope não encontrada.' });
        return;
      }
      const stat = fs.statSync(fontPath);
      res.writeHead(200, {
        'Content-Type': 'font/ttf',
        'Content-Length': stat.size,
        'Cache-Control': 'public, max-age=86400',
      });
      fs.createReadStream(fontPath).pipe(res);
      return;
    }
    if (req.method === 'GET' && p.startsWith('/api/assets/brand/')) {
      const allowedBrandFiles = new Set([
        'dublo-mark.svg',
        'dublo-mark-favicon.svg',
        'dublo-mark-mono-white.svg',
        'dublo-lockup.svg',
      ]);
      const fname = p.slice('/api/assets/brand/'.length);
      if (!allowedBrandFiles.has(fname)) {
        sendJson(res, 404, { error: 'Asset de marca não encontrado.' });
        return;
      }
      const svgPath = path.join(root, 'assets', 'brand', fname);
      if (!fs.existsSync(svgPath)) {
        sendJson(res, 404, { error: 'Arquivo SVG não encontrado.' });
        return;
      }
      const buf = fs.readFileSync(svgPath);
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Content-Length': buf.length,
        'Cache-Control': 'public, max-age=86400',
      });
      res.end(buf);
      return;
    }
    if (req.method === 'GET' && p === '/api/projects') {
      sendJson(res, 200, scanProjects(root));
      return;
    }
    if (req.method === 'GET' && p === '/api/brands') {
      sendJson(res, 200, listBrands(root));
      return;
    }
    if (req.method === 'POST' && p === '/api/brands') {
      const body = await readBody(req);
      try {
        const brand = saveBrand(root, body);
        sendJson(res, 200, { ok: true, brand, brands: listBrands(root) });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
    if (req.method === 'GET' && p === '/api/doctor') {
      sendJson(res, 200, runDoctor(root, { silent: true }));
      return;
    }
    if (req.method === 'GET' && p === '/api/capabilities') {
      sendJson(res, 200, getStudioCapabilities());
      return;
    }
    if (req.method === 'GET' && p === '/api/library') {
      sendJson(res, 200, listSharedLibrary(root));
      return;
    }
    if (req.method === 'GET' && p === '/api/editorial') {
      sendJson(res, 200, listEditorialSources(root));
      return;
    }

    // Rotas de Clonar Vídeo
    if (req.method === 'POST' && p === '/api/clone/analyze') {
      const body = await readBody(req);
      const result = analyzeReferenceVideo(root, {
        url: String(body.url ?? ''),
        filePath: String(body.filePath ?? ''),
        language: String(body.language ?? 'auto'),
        skipTranscribe: Boolean(body.skipTranscribe),
      });
      sendJson(res, 200, result);
      return;
    }
    if (req.method === 'POST' && p === '/api/clone/analyze-upload') {
      const fileName = decodeURIComponent(String(req.headers['x-filename'] ?? 'referencia.mp4'));
      const language = decodeURIComponent(String(req.headers['x-language'] ?? 'auto'));
      const buf = await readBinaryBody(req);
      if (!buf.length) {
        sendJson(res, 400, { ok: false, error: 'Arquivo vazio.' });
        return;
      }
      const result = analyzeReferenceVideo(root, {
        fileBuffer: buf,
        fileName,
        language,
      });
      sendJson(res, 200, result);
      return;
    }
    if (req.method === 'POST' && p === '/api/clone/upload-audio') {
      const fileName = decodeURIComponent(String(req.headers['x-filename'] ?? 'minha-voz.webm'));
      const buf = await readBinaryBody(req, 100 * 1024 * 1024);
      if (!buf.length) {
        sendJson(res, 400, { ok: false, error: 'Áudio vazio.' });
        return;
      }
      const inboxDir = path.join(root, 'work', 'clone-inbox');
      fs.mkdirSync(inboxDir, { recursive: true });
      const ext = path.extname(fileName).toLowerCase() || '.webm';
      const outPath = path.join(inboxDir, `voice-${Date.now()}${ext}`);
      fs.writeFileSync(outPath, buf);
      sendJson(res, 200, { ok: true, audioPath: outPath, fileName });
      return;
    }
    if (req.method === 'POST' && p === '/api/clone/start') {
      const body = await readBody(req);
      const allowedModes = new Set(['avatar', 'voice-heygen', 'voice-convert', 'voice-gemini', 'voice-upload', 'storyboard']);
      const mode = String(body.mode ?? 'storyboard');
      if (!allowedModes.has(mode)) {
        sendJson(res, 400, { ok: false, error: 'Modo de clonagem inválido.' });
        return;
      }
      const cfgDir = path.join(root, 'work', 'clone-jobs');
      fs.mkdirSync(cfgDir, { recursive: true });
      const cfgPath = path.join(cfgDir, `cfg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.json`);
      fs.writeFileSync(cfgPath, JSON.stringify({ ...body, mode }, null, 2));
      const job = createJob({
        label: `clone:${mode}`,
        command: process.execPath,
        args: [path.join(root, 'scripts', 'clone_video.mjs'), 'run-config', cfgPath],
        cwd: root,
      });
      sendJson(res, 200, { ok: true, jobId: job.id });
      return;
    }

    if (req.method === 'POST' && p === '/api/new-script') {
      const body = await readBody(req);
      const result = createProjectFromScript(root, body);
      sendJson(res, 200, result);
      return;
    }
    if (req.method === 'GET' && p === '/api/studio-status') {
      const running = await probeLocalPort(4567);
      sendJson(res, 200, { running, port: 4567 });
      return;
    }
    if (req.method === 'GET' && p.startsWith('/api/jobs/') && p.endsWith('/stream')) {
      const id = decodeURIComponent(p.slice('/api/jobs/'.length, -'/stream'.length));
      const job = getJob(id);
      if (!job) {
        sendJson(res, 404, { error: 'Job não encontrado' });
        return;
      }
      attachSseClient(job, req, res);
      return;
    }
    if (req.method === 'POST' && p === '/api/jobs') {
      const body = await readBody(req);
      const slug = String(body.slug ?? '');
      const action = String(body.action ?? '');
      if (!SLUG_RE.test(slug) || !ALLOWED_ACTIONS.has(action)) {
        sendJson(res, 400, { ok: false, error: 'Ação ou projeto inválido.' });
        return;
      }
      const cliArgs = [path.join(root, 'scripts', 'studio.mjs'), action, slug];
      if (action === 'brand-apply' && body.brand) cliArgs.push(String(body.brand));
      if (action === 'build' && body.safeZones) cliArgs.push(`--safe-zones=${String(body.safeZones)}`);
      if (action === 'audio-master') {
        if (body.bgmPath) cliArgs.push(path.join(root, 'videos', slug, String(body.bgmPath)));
        if (body.preset) cliArgs.push('--preset', String(body.preset));
      }
      const job = createJob({
        label: `${action} (${slug})`,
        command: process.execPath,
        args: cliArgs,
        cwd: root,
      });
      sendJson(res, 200, { ok: true, jobId: job.id });
      return;
    }
    if (req.method === 'GET' && p.startsWith('/api/media/')) {
      const parts = p.slice('/api/media/'.length).split('/').map(decodeURIComponent);
      if (parts.length >= 3 && (parts[1] === 'exports' || parts[1] === 'assets')) {
        serveProjectFile(root, parts[0], parts.slice(1), req, res);
        return;
      }
      sendJson(res, 400, { error: 'Rota de mídia inválida.' });
      return;
    }
    if (req.method === 'POST' && p.startsWith('/api/project/') && p.endsWith('/upload')) {
      const slug = decodeURIComponent(p.slice('/api/project/'.length, -'/upload'.length));
      if (!SLUG_RE.test(slug)) {
        sendJson(res, 400, { ok: false, error: 'Projeto inválido.' });
        return;
      }
      const fileName = decodeURIComponent(String(req.headers['x-filename'] ?? 'upload.bin'));
      const category = String(req.headers['x-category'] ?? 'broll');
      const buf = await readBinaryBody(req);
      const result = saveUploadedAsset(path.join(root, 'videos', slug), fileName, buf, category);
      sendJson(res, 200, result);
      return;
    }
    if (req.method === 'POST' && p.startsWith('/api/project/') && p.endsWith('/fetch-broll')) {
      const slug = decodeURIComponent(p.slice('/api/project/'.length, -'/fetch-broll'.length));
      if (!SLUG_RE.test(slug)) {
        sendJson(res, 400, { ok: false, error: 'Projeto inválido.' });
        return;
      }
      const body = await readBody(req);
      const result = await fetchAndPrepBroll(root, path.join(root, 'videos', slug), body.query, body.orientation, body.duration);
      sendJson(res, result.ok ? 200 : 400, result);
      return;
    }
    if (req.method === 'POST' && p.startsWith('/api/project/') && p.endsWith('/import-library')) {
      const slug = decodeURIComponent(p.slice('/api/project/'.length, -'/import-library'.length));
      if (!SLUG_RE.test(slug)) {
        sendJson(res, 400, { ok: false, error: 'Projeto inválido.' });
        return;
      }
      const body = await readBody(req);
      const result = importFromSharedLibrary(root, path.join(root, 'videos', slug), String(body.path ?? ''));
      sendJson(res, 200, result);
      return;
    }
    if (req.method === 'POST' && p.startsWith('/api/project/') && p.endsWith('/scenes')) {
      const slug = decodeURIComponent(p.slice('/api/project/'.length, -'/scenes'.length));
      if (!SLUG_RE.test(slug)) {
        sendJson(res, 400, { ok: false, error: 'Projeto inválido.' });
        return;
      }
      const body = await readBody(req);
      const result = saveProjectScenes(path.join(root, 'videos', slug), body, { rebuild: body.rebuild !== false });
      sendJson(res, 200, result);
      return;
    }
    if (req.method === 'POST' && p.startsWith('/api/project/') && p.endsWith('/captions')) {
      const slug = decodeURIComponent(p.slice('/api/project/'.length, -'/captions'.length));
      if (!SLUG_RE.test(slug)) {
        sendJson(res, 400, { ok: false, error: 'Projeto inválido.' });
        return;
      }
      const body = await readBody(req);
      const result = saveProjectCaptions(path.join(root, 'videos', slug), body, { rebuild: body.rebuild !== false });
      sendJson(res, 200, result);
      return;
    }
    if (req.method === 'POST' && p.startsWith('/api/project/') && p.endsWith('/ai-command')) {
      const slug = decodeURIComponent(p.slice('/api/project/'.length, -'/ai-command'.length));
      if (!SLUG_RE.test(slug)) {
        sendJson(res, 400, { ok: false, error: 'Projeto inválido.' });
        return;
      }
      const body = await readBody(req);
      const result = await interpretNleCommand({
        projectDir: path.join(root, 'videos', slug),
        prompt: String(body.prompt ?? ''),
        playheadSec: Number(body.playheadSec ?? 0),
        selectedSceneIdx: Number(body.selectedSceneIdx ?? 0),
        providerId: String(body.providerId ?? ''),
      });
      sendJson(res, 200, result);
      return;
    }
    if (req.method === 'GET' && p.startsWith('/api/project/')) {
      const slug = decodeURIComponent(p.slice('/api/project/'.length));
      const detail = getProjectDetail(root, slug);
      if (!detail) {
        sendJson(res, 404, { error: 'Projeto não encontrado' });
        return;
      }
      sendJson(res, 200, detail);
      return;
    }
    if (req.method === 'POST' && p === '/api/new-upload') {
      const slug = decodeURIComponent(String(req.headers['x-slug'] ?? '')).trim();
      const brand = decodeURIComponent(String(req.headers['x-brand'] ?? '')).trim();
      const fileName = decodeURIComponent(String(req.headers['x-filename'] ?? 'gravacao.mp4'));
      if (!SLUG_RE.test(slug)) {
        sendJson(res, 400, { ok: false, error: 'Slug inválido. Use minúsculas, números e hífens.' });
        return;
      }
      const buf = await readBinaryBody(req);
      if (!buf.length) {
        sendJson(res, 400, { ok: false, error: 'Arquivo vazio.' });
        return;
      }
      const inboxDir = path.join(root, 'work', 'inbox');
      fs.mkdirSync(inboxDir, { recursive: true });
      const ext = path.extname(fileName) || '.mp4';
      const tmpFile = path.join(inboxDir, `${slug}-${Date.now()}${ext}`);
      fs.writeFileSync(tmpFile, buf);
      const cliArgs = [path.join(root, 'scripts', 'studio.mjs'), 'new', slug, tmpFile];
      if (brand) cliArgs.push('--brand', brand);
      const result = await runNodeScriptAsync(cliArgs, root);
      fs.rmSync(tmpFile, { force: true });
      sendJson(res, result.ok ? 200 : 400, result);
      return;
    }
    if (req.method === 'POST' && p === '/api/new') {
      const body = await readBody(req);
      const slug = String(body.slug ?? '').trim();
      const source = String(body.source ?? '').trim();
      const brand = String(body.brand ?? '').trim();
      if (!SLUG_RE.test(slug) || !source) {
        sendJson(res, 400, { ok: false, error: 'Informe um slug válido e o caminho da gravação.' });
        return;
      }
      const cliArgs = [path.join(root, 'scripts', 'studio.mjs'), 'new', slug, source];
      if (brand) cliArgs.push('--brand', brand);
      const result = await runNodeScriptAsync(cliArgs, root);
      sendJson(res, result.ok ? 200 : 400, result);
      return;
    }
    if (req.method === 'POST' && p === '/api/action') {
      const body = await readBody(req);
      const slug = String(body.slug ?? '');
      const action = String(body.action ?? '');
      if (!SLUG_RE.test(slug) || !ALLOWED_ACTIONS.has(action)) {
        sendJson(res, 400, { ok: false, error: 'Ação ou projeto inválido.' });
        return;
      }
      if (action === 'approve-plan') {
        const planoPath = path.join(root, 'videos', slug, 'plano.json');
        const cur = readJsonSafe(planoPath) ?? { status: 'aprovado' };
        cur.approved = true;
        cur.status = 'aprovado';
        cur.approvedAt = new Date().toISOString();
        fs.writeFileSync(planoPath, JSON.stringify(cur, null, 2) + '\n');
        sendJson(res, 200, { ok: true, stdout: `Plano de ${slug} marcado como aprovado.` });
        return;
      }
      const cliArgs = [path.join(root, 'scripts', 'studio.mjs'), action, slug];
      if (action === 'brand-apply' && body.brand) cliArgs.push(String(body.brand));
      if (action === 'build' && body.safeZones) cliArgs.push(`--safe-zones=${String(body.safeZones)}`);
      if (action === 'audio-master') {
        if (body.bgmPath) cliArgs.push(path.join(root, 'videos', slug, String(body.bgmPath)));
        if (body.preset) cliArgs.push('--preset', String(body.preset));
      }
      const result = await runNodeScriptAsync(cliArgs, root);
      sendJson(res, 200, result);
      return;
    }
    sendJson(res, 404, { error: 'Rota não encontrada' });
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err.message });
  }
}

export function createDashboardServer(root = ROOT) {
  return http.createServer((req, res) => handleDashboardRequest(root, req, res));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const portIdx = process.argv.indexOf('--port');
  const port = portIdx !== -1 ? Number(process.argv[portIdx + 1]) : 4590;
  const server = createDashboardServer(ROOT);
  server.listen(port, '127.0.0.1', () => {
    console.log(`Dublo Studio ativo em http://127.0.0.1:${port}`);
  });
}
