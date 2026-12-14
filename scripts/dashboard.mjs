// Painel web local do Estúdio HyperFrames (Node HTTP nativo, zero dependências).
// Oferece Central de Criação, assistente Clonar Vídeo (Avatar HeyGen, Só Voz sem aparecer,
// Storyboard), editor NLE com timeline visual, Chat IA local, player MP4 e SSE em tempo real.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { listBrands, saveBrand } from './brands.mjs';
import { generateBrandFromUrl } from './brand_from_url.mjs';
import {
  loadOrCreateSession,
  createNewSession,
  saveSession,
  getVoiceCapabilities,
  transcribeMicAudioBuffer,
  synthesizeVoicePtBr,
  processSessionAttachment,
  runBrandVoiceTurn,
  saveSessionBrandKit,
} from './brand_voice_session.mjs';
import { runDoctor } from './doctor.mjs';
import { enableLan, isLanHost, hasAccess, tryLogin, loginPage, tokenFile } from './lan_access.mjs';
import { missingRequiredSkills } from './setup_skills.mjs';
import { detectStudioEdits } from './sync_studio.mjs';
import { listProjectAssets, saveProjectScenes, saveProjectCaptions, getAudioWaveformBars, getVideoFilmstrip } from './project_editor.mjs';
import { interpretNleCommand, detectUserAiProvider, listUserAiProviders, runAiJsonPrompt } from './ai_command.mjs';
import { loadRecipes, CODE_SCENE_RUNTIME, CONTRACT_TEXT, checkCodeScene, generateCodeScene, writeCodeSceneFile, readCodeSceneFile } from './code_scene.mjs';
import { loadBeatGrid } from './beat_grid.mjs';
import { listInspirations, syncInspirations, getInspiration, CATEGORY_LABELS, listVideoTypes, resolveVideoType } from './inspirations.mjs';
import { writeScript, savePlan, PLAN_FILE, scriptText as roteiroTexto } from './script_writer.mjs';
import { costSummary, recordUsage, copyLedger } from './ai_usage.mjs';
import { listChannels, addChannel, updateChannel, removeChannel, postsForView, markSeen, thumbPath as channelThumbPath, assertHandle, assertCode, needsDailyRefresh, toolsReady } from './channels.mjs';
import { listScripts, getScript, updateScript, deleteScript, scriptToMarkdown, scriptPatterns } from './script_library.mjs';
import { SECOES as VSL_SECOES, DURACOES as VSL_DURACOES, FORMATOS as VSL_FORMATOS, CONSCIENCIA as VSL_CONSCIENCIA, listVsls, getVsl, createVsl, updateVsl, deleteVsl, startGeneration as startVslGeneration, rewriteSection as rewriteVslSection, vslToMarkdown, vslTexto, vslRulers, runVslTask, saveProva, provaPath, saveRetention, linkProject as linkVslProject, textoParaVoz } from './vsl.mjs';
import { buildPlayerKit, kitFile, varianteFile } from './vsl_production.mjs';
import { mapExample, readMap } from './vsl_maps.mjs';
import { listSkills } from './skills_kb.mjs';
import { checkVslUrl, cleanTags as cleanVslTags, listVslExamples, vslExampleTranscript, transcriberReady as vslTranscriberReady } from './vsl_examples.mjs';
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
import {
  listReferences,
  getReferenceById,
  updateReferenceMeta,
  deleteReference,
  migrateLegacyCloneInbox,
  getLibraryPaths,
} from './reference_library.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const UI_HTML_PATH = path.join(__dirname, 'dashboard_ui.html');
const UI_ASSETS = {
  'dashboard_ui.css': { file: path.join(__dirname, 'dashboard_ui.css'), mime: 'text/css; charset=utf-8' },
  'dashboard_ui.js': { file: path.join(__dirname, 'dashboard_ui.js'), mime: 'text/javascript; charset=utf-8' },
  'dashboard_ui_vsl.js': { file: path.join(__dirname, 'dashboard_ui_vsl.js'), mime: 'text/javascript; charset=utf-8' },
  'layer_effects.js': { file: path.join(__dirname, 'layer_effects.js'), mime: 'text/javascript; charset=utf-8' },
};
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_ACTIONS = new Set([
  'sync',
  'apply-style',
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
    beatGrid: (() => { try { return loadBeatGrid(dir); } catch { return null; } })(),
    custo: (() => { try { return costSummary(dir, root); } catch { return null; } })(),
    planoEstilo: (() => { const pl = readJsonSafe(path.join(dir, PLAN_FILE)); return pl ? { tipo: pl.tipo?.nome ?? '', aplicado: Boolean(pl.aplicado), titulo: pl.roteiro?.titulo ?? '' } : null; })(),
    codeScenes: Object.fromEntries((video?.scenes ?? []).filter((sc) => sc?.type === 'codigo' && sc.src).flatMap((sc) => { try { return [[sc.src, readCodeSceneFile(dir, sc.src)]]; } catch { return []; } })),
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

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
const SIMPLE_FORM_TYPES = ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data'];

function hostnameOf(hostHeader) {
  try {
    return new URL(`http://${hostHeader}`).hostname;
  } catch {
    return '';
  }
}

// Bloqueia CSRF de outros sites e DNS rebinding: o painel só atende o próprio host local.
export function checkRequestOrigin(req) {
  const host = String(req.headers?.host ?? '');
  if (host && !LOOPBACK_HOSTS.has(hostnameOf(host)) && !isLanHost(hostnameOf(host))) {
    return 'Host não permitido. Acesse o painel por 127.0.0.1 ou localhost.';
  }
  const origin = req.headers?.origin;
  if (origin !== undefined) {
    let o;
    try {
      o = new URL(String(origin));
    } catch {
      return 'Origem não permitida.';
    }
    if ((!LOOPBACK_HOSTS.has(o.hostname) && !isLanHost(o.hostname)) || (host && o.host !== host)) {
      return 'Origem não permitida.';
    }
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const ct = String(req.headers?.['content-type'] ?? '').toLowerCase();
    if (SIMPLE_FORM_TYPES.some((t) => ct.startsWith(t))) {
      return 'Tipo de conteúdo não aceito. Use application/json.';
    }
  }
  return null;
}

// Resolve um caminho relativo garantindo que ele permaneça dentro da pasta do projeto.
export function resolveInsideProject(root, slug, relPath) {
  const baseDir = path.resolve(root, 'videos', slug);
  const filePath = path.resolve(baseDir, String(relPath));
  if (!filePath.startsWith(baseDir + path.sep)) {
    throw new Error('Caminho fora da pasta do projeto.');
  }
  return filePath;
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

function serveStaticMediaFile(filePath, req, res) {
  if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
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

function serveProjectFile(root, slug, relParts, req, res) {
  if (!SLUG_RE.test(slug) || !relParts.length || relParts.some((p) => !p || p === '..' || p === '.')) {
    sendJson(res, 400, { error: 'Parâmetros de mídia inválidos.' });
    return;
  }
  const baseDir = path.resolve(root, 'videos', slug);
  const filePath = path.resolve(baseDir, ...relParts);
  if (!filePath.startsWith(baseDir + path.sep)) {
    sendJson(res, 404, { error: 'Arquivo de mídia não encontrado.' });
    return;
  }
  serveStaticMediaFile(filePath, req, res);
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
    const blocked = checkRequestOrigin(req);
    if (blocked) {
      sendJson(res, 403, { ok: false, error: blocked });
      return;
    }
    if (!hasAccess(req)) {
      if (req.method === 'POST' && p === '/api/acesso') {
        const body = await readBody(req);
        const r = tryLogin(req, body.chave);
        if (r.ok) res.setHeader('Set-Cookie', r.cookie);
        sendJson(res, r.ok ? 200 : 401, { ok: r.ok, error: r.error });
        return;
      }
      if (req.method === 'GET' && !p.startsWith('/api/')) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(loginPage());
        return;
      }
      sendJson(res, 401, { ok: false, error: 'Entre com a chave de acesso do painel.' });
      return;
    }

    if (req.method === 'GET' && p === '/') {
      const html = fs.readFileSync(UI_HTML_PATH, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (req.method === 'GET' && p.startsWith('/ui/')) {
      const asset = UI_ASSETS[p.slice('/ui/'.length)];
      if (!asset) {
        sendJson(res, 404, { error: 'Arquivo da interface não encontrado.' });
        return;
      }
      const content = fs.readFileSync(asset.file, 'utf8');
      res.writeHead(200, { 'Content-Type': asset.mime, 'Cache-Control': 'no-cache' });
      res.end(content);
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
    if (req.method === 'POST' && p === '/api/brands/from-url') {
      const body = await readBody(req);
      try {
        const result = await generateBrandFromUrl(root, {
          url: String(body.url ?? ''),
          providerId: String(body.providerId ?? ''),
        });
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
    if (req.method === 'GET' && p.startsWith('/api/brands/logos/')) {
      const fname = decodeURIComponent(p.slice('/api/brands/logos/'.length));
      if (!/^[a-z0-9._-]+$/i.test(fname)) {
        sendJson(res, 400, { error: 'Nome de logo inválido.' });
        return;
      }
      const logosDir = path.resolve(root, 'brands', 'logos');
      const filePath = path.resolve(logosDir, fname);
      if (!filePath.startsWith(logosDir + path.sep) || !fs.existsSync(filePath)) {
        sendJson(res, 404, { error: 'Logo não encontrada.' });
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_MAP[ext] || (ext === '.ico' ? 'image/x-icon' : 'application/octet-stream');
      const buf = fs.readFileSync(filePath);
      res.writeHead(200, { 'Content-Type': mime, 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=86400' });
      res.end(buf);
      return;
    }

    // Rotas de Cadastro da Empresa por Voz
    if (req.method === 'GET' && p === '/api/brand-voice/session') {
      const sid = url.searchParams.get('id') || '';
      const session = loadOrCreateSession(root, sid);
      sendJson(res, 200, { ok: true, session, capabilities: getVoiceCapabilities() });
      return;
    }
    if (req.method === 'POST' && p === '/api/brand-voice/session/new') {
      const session = createNewSession(root);
      sendJson(res, 200, { ok: true, session });
      return;
    }
    if (req.method === 'PATCH' && p === '/api/brand-voice/brand') {
      const body = await readBody(req);
      const session = loadOrCreateSession(root, body.sessionId || '');
      if (body.brandDraft && typeof body.brandDraft === 'object') {
        session.brandDraft = { ...session.brandDraft, ...body.brandDraft };
        saveSession(root, session);
      }
      sendJson(res, 200, { ok: true, session });
      return;
    }
    if (req.method === 'POST' && p === '/api/brand-voice/save-brand') {
      const body = await readBody(req);
      const session = loadOrCreateSession(root, body.sessionId || '');
      if (body.brandDraft && typeof body.brandDraft === 'object') {
        session.brandDraft = { ...session.brandDraft, ...body.brandDraft };
      }
      try {
        const brand = saveSessionBrandKit(root, session);
        sendJson(res, 200, { ok: true, brand, brands: listBrands(root), session });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
    if (req.method === 'POST' && p === '/api/brand-voice/stt') {
      const ext = path.extname(decodeURIComponent(String(req.headers['x-filename'] || 'mic.webm'))) || '.webm';
      const buf = await readBinaryBody(req, 30 * 1024 * 1024);
      try {
        const result = transcribeMicAudioBuffer(buf, ext);
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
    if (req.method === 'POST' && p === '/api/brand-voice/tts') {
      const body = await readBody(req);
      try {
        const wavBuf = synthesizeVoicePtBr(String(body.text || ''), String(body.voice || 'Luciana'));
        res.writeHead(200, {
          'Content-Type': 'audio/wav',
          'Content-Length': wavBuf.length,
          'Cache-Control': 'no-store',
        });
        res.end(wavBuf);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
    if (req.method === 'POST' && p === '/api/brand-voice/turn') {
      const body = await readBody(req);
      const session = loadOrCreateSession(root, body.sessionId || '');
      try {
        const result = await runBrandVoiceTurn(root, session, {
          userText: String(body.message || ''),
          providerId: String(body.providerId || ''),
        });
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
    if (req.method === 'POST' && p === '/api/brand-voice/attach') {
      const ct = String(req.headers['content-type'] || '');
      if (ct.includes('application/json')) {
        const body = await readBody(req);
        const session = loadOrCreateSession(root, body.sessionId || '');
        try {
          const result = await processSessionAttachment(root, session, {
            url: String(body.url || ''),
            providerId: String(body.providerId || ''),
          });
          sendJson(res, 200, { ...result, session });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err.message });
        }
        return;
      }
      const sid = decodeURIComponent(String(req.headers['x-session-id'] || ''));
      const fileName = decodeURIComponent(String(req.headers['x-filename'] || 'anexo.bin'));
      const buf = await readBinaryBody(req, 250 * 1024 * 1024);
      const session = loadOrCreateSession(root, sid);
      try {
        const result = await processSessionAttachment(root, session, { fileName, buffer: buf });
        sendJson(res, 200, { ...result, session });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
    if (req.method === 'GET' && p.startsWith('/api/brand-voice/attachment/')) {
      const parts = p.slice('/api/brand-voice/attachment/'.length).split('/').map((s) => decodeURIComponent(s));
      if (parts.length !== 2 || !/^[a-z0-9_-]+$/i.test(parts[0]) || !/^[a-z0-9._-]+$/i.test(parts[1])) {
        sendJson(res, 400, { error: 'Parâmetros inválidos.' });
        return;
      }
      const baseDir = path.resolve(root, 'work', 'brand-sessions', parts[0], 'attachments');
      const filePath = path.resolve(baseDir, parts[1]);
      if (!filePath.startsWith(baseDir + path.sep) || !fs.existsSync(filePath)) {
        sendJson(res, 404, { error: 'Anexo não encontrado.' });
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_MAP[ext] || 'application/octet-stream';
      const stat = fs.statSync(filePath);
      res.writeHead(200, { 'Content-Type': mime, 'Content-Length': stat.size });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
    if (req.method === 'GET' && p === '/api/doctor') {
      sendJson(res, 200, runDoctor(root, { silent: true }));
      return;
    }
    if (req.method === 'GET' && p === '/api/capabilities') {
      sendJson(res, 200, {
        ...getStudioCapabilities(),
        aiProviders: listUserAiProviders().map(({ id, label }) => ({ id, label })),
      });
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

    // Rotas da Biblioteca de Vídeos de Referência
    if (req.method === 'GET' && p === '/api/library/references') {
      const data = listReferences(root, {
        q: url.searchParams.get('q') || '',
        platform: url.searchParams.get('platform') || 'all',
        language: url.searchParams.get('language') || 'all',
        used: url.searchParams.get('used') || 'all',
        favorite: url.searchParams.get('favorite') === '1' || url.searchParams.get('favorite') === 'true',
        tag: url.searchParams.get('tag') || '',
      });
      sendJson(res, 200, { ok: true, ...data });
      return;
    }
    if (req.method === 'POST' && p === '/api/library/references/migrate') {
      const result = migrateLegacyCloneInbox(root, { removeMigrated: true });
      sendJson(res, 200, { ok: true, ...result });
      return;
    }
    if (req.method === 'GET' && p.startsWith('/api/library/references/') && p.endsWith('/video')) {
      const refId = decodeURIComponent(p.slice('/api/library/references/'.length, -'/video'.length));
      const item = getReferenceById(root, refId);
      if (!item?.videoPath) {
        sendJson(res, 404, { error: 'Vídeo não encontrado na biblioteca.' });
        return;
      }
      serveStaticMediaFile(item.videoPath, req, res);
      return;
    }
    if (req.method === 'GET' && p.startsWith('/api/library/references/') && p.endsWith('/thumb')) {
      const refId = decodeURIComponent(p.slice('/api/library/references/'.length, -'/thumb'.length));
      const item = getReferenceById(root, refId);
      const { libraryDir } = getLibraryPaths(root);
      const thumbPath = item?.relDir && item?.thumbFile ? path.join(libraryDir, item.relDir, item.thumbFile) : null;
      if (!thumbPath || !fs.existsSync(thumbPath)) {
        sendJson(res, 404, { error: 'Miniatura não encontrada.' });
        return;
      }
      serveStaticMediaFile(thumbPath, req, res);
      return;
    }
    if (req.method === 'GET' && p.startsWith('/api/library/references/')) {
      const refId = decodeURIComponent(p.slice('/api/library/references/'.length));
      const item = getReferenceById(root, refId);
      if (!item) {
        sendJson(res, 404, { ok: false, error: 'Referência não encontrada.' });
        return;
      }
      sendJson(res, 200, { ok: true, item });
      return;
    }
    if ((req.method === 'PATCH' || req.method === 'POST') && p.startsWith('/api/library/references/')) {
      const rawTail = p.slice('/api/library/references/'.length);
      const refId = decodeURIComponent(rawTail.replace(/\/update$/, ''));
      const body = await readBody(req);
      const updated = updateReferenceMeta(root, refId, body);
      if (!updated) {
        sendJson(res, 404, { ok: false, error: 'Referência não encontrada.' });
        return;
      }
      sendJson(res, 200, { ok: true, item: updated });
      return;
    }
    if (req.method === 'DELETE' && p.startsWith('/api/library/references/')) {
      const refId = decodeURIComponent(p.slice('/api/library/references/'.length));
      const result = deleteReference(root, refId);
      sendJson(res, result.ok ? 200 : 404, result);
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
        forceRefresh: Boolean(body.forceRefresh),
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
    if (req.method === 'POST' && p === '/api/clone/translate') {
      const body = await readBody(req);
      const text = String(body.text ?? '').trim();
      const targetLanguage = String(body.targetLanguage ?? 'Português (Brasil)').trim() || 'Português (Brasil)';
      const providerId = String(body.providerId ?? '');
      if (!text) {
        sendJson(res, 400, { ok: false, error: 'Texto vazio para tradução.' });
        return;
      }
      try {
        const result = await runAiJsonPrompt({
          cwd: root,
          providerId,
          systemInstruction:
            `Você é um tradutor e adaptador de roteiros para vídeos curtos falados. ` +
            `Traduza o roteiro fornecido para ${targetLanguage} com naturalidade oral, mantendo o ritmo, a intenção e a clareza da fala original, sem usar travessões e sem adicionar comentários. ` +
            `Responda APENAS com JSON válido no formato {"translatedText":"..."}.`,
          userPrompt: text,
        });
        if (!result.ok) {
          sendJson(res, 400, {
            ok: false,
            error: 'Nenhuma IA configurada no computador. Configure Gemini, Claude ou Codex para traduzir.',
          });
          return;
        }
        const translatedText = String(result.data?.translatedText ?? result.data?.text ?? '').trim();
        if (!translatedText) {
          sendJson(res, 400, { ok: false, error: 'A IA não retornou o texto traduzido.' });
          return;
        }
        if (body.refId) {
          try {
            updateReferenceMeta(root, String(body.refId), {
              translation: { language: targetLanguage, text: translatedText },
            });
          } catch {}
        }
        sendJson(res, 200, { ok: true, translatedText, providerLabel: result.providerLabel });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
    if (req.method === 'POST' && p === '/api/clone/start') {
      const body = await readBody(req);
      const allowedModes = new Set(['avatar', 'voice-heygen', 'voice-convert', 'voice-gemini', 'voice-kokoro', 'voice-upload', 'storyboard']);
      const mode = String(body.mode ?? 'storyboard');
      if (!allowedModes.has(mode)) {
        sendJson(res, 400, { ok: false, error: 'Modo de clonagem inválido.' });
        return;
      }
      const cfgDir = path.join(root, 'work', 'clone-jobs');
      fs.mkdirSync(cfgDir, { recursive: true });
      const cfgPath = path.join(cfgDir, `cfg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.json`);
      let estilo = null;
      if (body.estilo?.tipoId || body.estilo?.inspiracaoSlug) {
        const tipo = resolveVideoType(root, { tipoId: String(body.estilo.tipoId ?? ''), inspiracaoSlug: String(body.estilo.inspiracaoSlug ?? '') });
        if (!tipo || !body.estilo.roteiro?.blocos) {
          sendJson(res, 400, { ok: false, error: 'Tipo de vídeo ou roteiro inválido.' });
          return;
        }
        estilo = { tipo, roteiro: body.estilo.roteiro, layout: ['tela-cheia', 'dividida'].includes(body.estilo.layout) ? body.estilo.layout : '', usoRoteiro: Array.isArray(body.estilo.usoRoteiro) ? body.estilo.usoRoteiro.slice(0, 6) : [], roteiroBaseId: /^rt-[a-z0-9-]{4,60}$/.test(String(body.estilo.roteiroBaseId ?? '')) ? body.estilo.roteiroBaseId : '' };
      }
      fs.writeFileSync(cfgPath, JSON.stringify({ ...body, mode, estilo }, null, 2));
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
        if (body.bgmPath) {
          try {
            cliArgs.push(resolveInsideProject(root, slug, body.bgmPath));
          } catch (err) {
            sendJson(res, 400, { ok: false, error: err.message });
            return;
          }
        }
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
    if (req.method === 'DELETE' && p.startsWith('/api/project/')) {
      const slug = decodeURIComponent(p.slice('/api/project/'.length));
      if (!SLUG_RE.test(slug)) {
        sendJson(res, 400, { ok: false, error: 'Projeto inválido.' });
        return;
      }
      const videosDir = path.resolve(root, 'videos');
      const projDir = path.resolve(videosDir, slug);
      if (!projDir.startsWith(videosDir + path.sep) || !fs.existsSync(projDir)) {
        sendJson(res, 404, { ok: false, error: 'Projeto não encontrado.' });
        return;
      }
      fs.rmSync(projDir, { recursive: true, force: true });
      sendJson(res, 200, { ok: true, slug });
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
    if (req.method === 'GET' && p === '/api/tipos-video') {
      sendJson(res, 200, listVideoTypes(root));
      return;
    }
    if (req.method === 'POST' && p === '/api/roteiro') {
      const body = await readBody(req);
      const tipo = resolveVideoType(root, { tipoId: String(body.tipoId ?? ''), inspiracaoSlug: String(body.inspiracaoSlug ?? '') });
      try {
        const out = await writeScript({
          root,
          tipo,
          tema: String(body.tema ?? '').slice(0, 1500),
          referencia: String(body.referencia ?? '').slice(0, 6000),
          estruturaBase: String(body.estruturaBase ?? '').slice(0, 800),
          duracao: Number(body.duracao ?? 30),
          marca: String(body.marca ?? ''),
          ajuste: String(body.ajuste ?? '').slice(0, 800),
          roteiroAtual: body.roteiroAtual && typeof body.roteiroAtual === 'object' ? body.roteiroAtual : null,
          providerId: String(body.providerId ?? ''),
        });
        sendJson(res, out.ok ? 200 : 400, out.ok ? { ...out, tipo, texto: roteiroTexto(out.roteiro) } : out);
      } catch (e) {
        sendJson(res, 400, { ok: false, error: e.message });
      }
      return;
    }
    // ---------- Canais (Instagram) ----------
    if (p === '/api/canais' || p.startsWith('/api/canais/')) {
      const startChannelJob = (label, args) => {
        const job = createJob({ label, command: process.execPath, args: [path.join(root, 'scripts', 'channels.mjs'), ...args], cwd: root, onFinish: () => { channelJobs.delete(label); } });
        channelJobs.set(label, job.id);
        return job;
      };
      try {
        if (req.method === 'GET' && p === '/api/canais') {
          sendJson(res, 200, { ok: true, ...listChannels(root), ferramentas: toolsReady(root), jobs: Object.fromEntries(channelJobs) });
          return;
        }
        if (req.method === 'POST' && p === '/api/canais') {
          const body = await readBody(req);
          sendJson(res, 200, { ok: true, ...addChannel(root, body.handle) });
          return;
        }
        if (req.method === 'POST' && p === '/api/canais/atualizar') {
          const body = await readBody(req);
          const h = body.handle ? assertHandle(String(body.handle)) : '';
          const label = `canais:atualizar${h ? ':' + h : ''}`;
          if (channelJobs.has(label)) { sendJson(res, 200, { ok: true, jobId: channelJobs.get(label), jaRodando: true }); return; }
          const job = startChannelJob(label, ['atualizar', ...(h ? [h] : [])]);
          sendJson(res, 200, { ok: true, jobId: job.id });
          return;
        }
        const cm = /^\/api\/canais\/([^/]+)(?:\/(posts|thumb|visto)(?:\/([^/]+)(?:\/(baixar|analisar))?)?)?$/.exec(p);
        if (!cm) { sendJson(res, 404, { ok: false, error: 'Rota de canais desconhecida.' }); return; }
        const handle = assertHandle(decodeURIComponent(cm[1]));
        const [, , sub, codeRaw, action] = cm;
        const code = codeRaw ? assertCode(decodeURIComponent(codeRaw)) : '';
        if (!sub && req.method === 'PATCH') { sendJson(res, 200, { ok: true, canal: updateChannel(root, handle, await readBody(req)) }); return; }
        if (!sub && req.method === 'DELETE') { sendJson(res, 200, { ok: removeChannel(root, handle) }); return; }
        if (sub === 'posts' && !code && req.method === 'GET') { sendJson(res, 200, { ok: true, ...postsForView(root, handle), padroes: scriptPatterns(root, { canal: handle }) }); return; }
        if (sub === 'thumb' && code && req.method === 'GET') {
          const f = channelThumbPath(root, handle, code);
          if (!fs.existsSync(f)) { sendJson(res, 404, { error: 'Miniatura não encontrada.' }); return; }
          serveStaticMediaFile(f, req, res);
          return;
        }
        if (sub === 'visto' && req.method === 'POST') { markSeen(root, handle, code || null); sendJson(res, 200, { ok: true }); return; }
        if (sub === 'posts' && code && action && req.method === 'POST') {
          const body = await readBody(req);
          const label = `canais:${action}:${code}`;
          if (channelJobs.has(label)) { sendJson(res, 200, { ok: true, jobId: channelJobs.get(label), jaRodando: true }); return; }
          const job = startChannelJob(label, [action, handle, code, ...(action === 'analisar' ? [String(body.providerId ?? '').replace(/[^a-z0-9-]/gi, '')] : [])]);
          sendJson(res, 200, { ok: true, jobId: job.id });
          return;
        }
        sendJson(res, 404, { ok: false, error: 'Rota de canais desconhecida.' });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
    // ---------- Biblioteca de roteiros ----------
    if (p === '/api/roteiros' || p.startsWith('/api/roteiros/')) {
      try {
        if (req.method === 'GET' && p === '/api/roteiros') {
          const q = url.searchParams;
          sendJson(res, 200, { ok: true, ...listScripts(root, { q: q.get('q') || '', canal: q.get('canal') || '', gancho: q.get('gancho') || '', origem: q.get('origem') || '', favorito: q.get('favorito') === '1' }), padroes: scriptPatterns(root) });
          return;
        }
        const rm = /^\/api\/roteiros\/([^/]+)(\/md)?$/.exec(p);
        if (!rm) { sendJson(res, 404, { ok: false, error: 'Rota desconhecida.' }); return; }
        const id = decodeURIComponent(rm[1]);
        if (rm[2] && req.method === 'GET') {
          const r = getScript(root, id);
          if (!r) { sendJson(res, 404, { ok: false, error: 'Roteiro não encontrado.' }); return; }
          res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': `attachment; filename="${id}.md"` });
          res.end(scriptToMarkdown(r));
          return;
        }
        if (req.method === 'GET') { const r = getScript(root, id); sendJson(res, r ? 200 : 404, r ? { ok: true, roteiro: r } : { ok: false, error: 'Roteiro não encontrado.' }); return; }
        if (req.method === 'PATCH') { sendJson(res, 200, { ok: true, roteiro: updateScript(root, id, await readBody(req)) }); return; }
        if (req.method === 'DELETE') { sendJson(res, 200, { ok: deleteScript(root, id) }); return; }
        sendJson(res, 405, { ok: false, error: 'Método não suportado.' });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
    // ---------- Skills (valem para qualquer IA: o conteúdo entra no prompt) ----------
    if (req.method === 'GET' && p === '/api/skills') {
      const all = listSkills();
      const nomes = ['vturb', 'direct-response-copy', 'copywriting', 'copy-editing', 'offers', 'pricing', 'marketing-psychology', 'video', 'emails', 'ab-testing', 'cro', 'marketing:brand-review', 'marketing:email-sequence'];
      sendJson(res, 200, { ok: true, total: new Set([...all.values()].map((x) => x.dir)).size, vsl: nomes.map((n) => ({ nome: n, instalada: all.has(n), origem: all.get(n)?.origem ?? '' })) });
      return;
    }
    // ---------- Exemplos de VSL (Biblioteca de referências com a tag "vsl") ----------
    if (p === '/api/vsl-exemplos' || p.startsWith('/api/vsl-exemplos/')) {
      try {
        const jobsInfo = () => [...vslExampleJobs].map((id) => getJob(id)).filter(Boolean).map((j) => ({ id: j.id, label: j.label, status: j.status, log: j.logs.map((l) => l.text).join('').split('\n').filter(Boolean).slice(-6) }));
        const startJob = (label, args) => {
          const job = createJob({ label, command: process.execPath, args: [path.join(root, 'scripts', 'vsl_examples.mjs'), ...args], cwd: root, onFinish: () => { setTimeout(() => vslExampleJobs.delete(job.id), 10 * 60 * 1000).unref(); } });
          vslExampleJobs.add(job.id);
          return job;
        };
        if (req.method === 'GET' && p === '/api/vsl-exemplos') {
          sendJson(res, 200, { ok: true, ...listVslExamples(root, { q: url.searchParams.get('q') || '', tag: url.searchParams.get('tag') || '' }), jobs: jobsInfo(), transcricaoLocal: vslTranscriberReady() });
          return;
        }
        if (req.method === 'POST' && p === '/api/vsl-exemplos') {
          const body = await readBody(req);
          const brutos = String(body.links ?? '').split(/[\s,]+/).filter(Boolean).slice(0, 30);
          const validos = [], invalidos = [];
          for (const l of brutos) { const c = checkVslUrl(l); if (c.ok) validos.push(c.url); else invalidos.push({ link: l.slice(0, 200), erro: c.error }); }
          if (!validos.length) { sendJson(res, 400, { ok: false, error: invalidos[0]?.erro || 'Cole pelo menos um link do YouTube ou do Instagram.', invalidos }); return; }
          const tags = cleanVslTags(body.tags);
          const job = startJob(`vsl-exemplos:${validos.length}`, ['import', ...tags.flatMap((t) => ['--tag', t]), ...(body.transcrever === false ? ['--sem-transcricao'] : []), ...validos]);
          sendJson(res, 200, { ok: true, jobId: job.id, aceitos: validos.length, invalidos });
          return;
        }
        if (req.method === 'POST' && p === '/api/vsl-exemplos/transcrever') {
          if ([...vslExampleJobs].some((id) => getJob(id)?.label === 'vsl-exemplos:transcrever' && getJob(id)?.status === 'running')) { sendJson(res, 200, { ok: true, jaRodando: true }); return; }
          const job = startJob('vsl-exemplos:transcrever', ['transcrever']);
          sendJson(res, 200, { ok: true, jobId: job.id });
          return;
        }
        const em = /^\/api\/vsl-exemplos\/([A-Za-z0-9_.-]+)(\/mapa)?$/.exec(p);
        if (em && !em[2] && req.method === 'GET') {
          const t = vslExampleTranscript(root, em[1]);
          sendJson(res, t ? 200 : 404, t ? { ok: true, ...t, mapa: readMap(root, em[1]) } : { ok: false, error: 'Exemplo não encontrado.' });
          return;
        }
        if (em && em[2] && req.method === 'POST') {
          const body = await readBody(req);
          sendJson(res, 200, { ok: true, mapa: await mapExample(root, em[1], { providerId: String(body.providerId ?? '') }) });
          return;
        }
        sendJson(res, 404, { ok: false, error: 'Rota de exemplos desconhecida.' });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
    // ---------- Estúdio de VSL ----------
    if (p === '/api/vsl' || p.startsWith('/api/vsl/')) {
      try {
        if (req.method === 'GET' && p === '/api/vsl') {
          sendJson(res, 200, { ok: true, itens: listVsls(root), secoes: VSL_SECOES, duracoes: VSL_DURACOES, formatos: VSL_FORMATOS, consciencia: VSL_CONSCIENCIA });
          return;
        }
        if (req.method === 'POST' && p === '/api/vsl') {
          sendJson(res, 200, { ok: true, vsl: createVsl(root, await readBody(req)) });
          return;
        }
        if (req.method === 'GET' && p === '/api/vsl/reguas') {
          sendJson(res, 200, vslRulers());
          return;
        }
        const vm = /^\/api\/vsl\/(vsl-[a-z0-9-]+)(?:\/(gerar|md|anexar|secao|tarefa|kit|variante|prova|producao|pesquisa|retencao|vincular)(?:\/([A-Za-z0-9._-]+))?)?$/.exec(p);
        if (!vm) { sendJson(res, 404, { ok: false, error: 'Rota de VSL desconhecida.' }); return; }
        const [, id, sub, secId] = vm;
        const withJobs = (v) => (v ? { ...v, jobs: [...(vslJobs.get(id) || [])].map((jid) => getJob(jid)).filter(Boolean).map((j) => ({ id: j.id, label: j.label, status: j.status, log: j.logs.map((l) => l.text).join('').split('\n').filter(Boolean).slice(-8) })) } : v);
        const startVslJob = (label, script, args) => {
          const job = createJob({ label, command: process.execPath, args: [path.join(root, 'scripts', script), ...args], cwd: root });
          if (!vslJobs.has(id)) vslJobs.set(id, new Set());
          vslJobs.get(id).add(job.id);
          return job;
        };
        const jobRodando = (prefix) => [...(vslJobs.get(id) || [])].some((jid) => getJob(jid)?.status === 'running' && getJob(jid)?.label.startsWith(prefix));
        const cfgFile = (obj) => {
          const dir = path.join(root, 'work', 'vsl-jobs');
          fs.mkdirSync(dir, { recursive: true });
          const f = path.join(dir, `cfg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.json`);
          fs.writeFileSync(f, JSON.stringify(obj));
          return f;
        };
        if (!sub && req.method === 'GET') { const v = getVsl(root, id); sendJson(res, v ? 200 : 404, v ? { ok: true, vsl: withJobs(v) } : { ok: false, error: 'VSL não encontrada.' }); return; }
        if (sub === 'tarefa' && ['anuncios', 'politicas', 'kit'].includes(secId) && req.method === 'POST') {
          const body = await readBody(req);
          sendJson(res, 200, { ok: true, vsl: withJobs(await runVslTask(root, id, secId, { providerId: String(body.providerId ?? '') })) });
          return;
        }
        if (sub === 'kit' && !secId && req.method === 'POST') { buildPlayerKit(root, id); sendJson(res, 200, { ok: true, vsl: withJobs(getVsl(root, id)) }); return; }
        if ((sub === 'kit' || sub === 'variante' || sub === 'prova') && secId && req.method === 'GET') {
          const f = sub === 'kit' ? kitFile(root, id, secId) : sub === 'variante' ? varianteFile(root, id, secId) : provaPath(root, id, secId);
          if (!f || !fs.existsSync(f)) { sendJson(res, 404, { ok: false, error: 'Arquivo não encontrado.' }); return; }
          serveStaticMediaFile(f, req, res);
          return;
        }
        if (sub === 'prova' && secId && req.method === 'POST') {
          const buf = await readBinaryBody(req, 16 * 1024 * 1024);
          const nome = decodeURIComponent(String(req.headers['x-filename'] ?? ''));
          sendJson(res, 200, { ok: true, provas: saveProva(root, id, Number(secId), buf, nome), vsl: withJobs(getVsl(root, id)) });
          return;
        }
        if (sub === 'retencao' && req.method === 'POST') {
          const body = await readBody(req);
          saveRetention(root, id, String(body.csv ?? '').slice(0, 2_000_000));
          sendJson(res, 200, { ok: true, vsl: withJobs(getVsl(root, id)) });
          return;
        }
        if (sub === 'vincular' && req.method === 'POST') {
          const body = await readBody(req);
          linkVslProject(root, id, { slug: String(body.slug ?? ''), papel: String(body.papel ?? 'vsl') });
          sendJson(res, 200, { ok: true });
          return;
        }
        if (sub === 'producao' && req.method === 'POST') {
          const body = await readBody(req);
          if (jobRodando('vsl-producao')) { sendJson(res, 400, { ok: false, error: 'Já há uma produção desta VSL rodando.' }); return; }
          const modo = ['storyboard', 'voice-kokoro', 'voice-gemini'].includes(body.modo) ? body.modo : 'storyboard';
          const acao = body.acao === 'variantes' ? 'variantes' : 'formatos';
          const cfg = { vslId: id, acao, modo, voice: String(body.voice ?? '').replace(/[^A-Za-z_]/g, '').slice(0, 30), formatos: (Array.isArray(body.formatos) ? body.formatos : ['narrada']).filter((f) => ['narrada', 'texto'].includes(f)), leads: (Array.isArray(body.leads) ? body.leads : []).map(Number).filter(Number.isInteger), renderizar: Boolean(body.renderizar) };
          const job = startVslJob(`vsl-producao:${acao}`, 'vsl_production.mjs', ['run', cfgFile(cfg)]);
          sendJson(res, 200, { ok: true, jobId: job.id });
          return;
        }
        if (sub === 'pesquisa' && req.method === 'POST') {
          const body = await readBody(req);
          if (jobRodando('vsl-pesquisa')) { sendJson(res, 400, { ok: false, error: 'A pesquisa já está rodando.' }); return; }
          const cfg = { urls: String(body.links ?? '').split(/[\s,]+/).filter(Boolean).slice(0, 15), busca: String(body.busca ?? '').slice(0, 120), maxVideos: Math.min(8, Number(body.maxVideos) || 5), providerId: String(body.providerId ?? '') };
          const job = startVslJob('vsl-pesquisa', 'vsl_research.mjs', ['run', id, cfgFile(cfg)]);
          sendJson(res, 200, { ok: true, jobId: job.id });
          return;
        }
        if (!sub && req.method === 'PATCH') { updateVsl(root, id, await readBody(req)); sendJson(res, 200, { ok: true, vsl: getVsl(root, id) }); return; }
        if (!sub && req.method === 'DELETE') { sendJson(res, 200, { ok: deleteVsl(root, id) }); return; }
        if (sub === 'gerar' && req.method === 'POST') {
          const body = await readBody(req);
          const out = startVslGeneration(root, id, { providerId: String(body.providerId ?? ''), manterPlano: Boolean(body.manterPlano) });
          sendJson(res, 200, { ok: true, jaRodando: Boolean(out.jaRodando), vsl: getVsl(root, id) });
          return;
        }
        if (sub === 'secao' && secId && req.method === 'POST') {
          const body = await readBody(req);
          sendJson(res, 200, { ok: true, vsl: await rewriteVslSection(root, id, secId, { ajuste: String(body.ajuste ?? ''), providerId: String(body.providerId ?? '') }) });
          return;
        }
        if (sub === 'md' && req.method === 'GET') {
          const v = getVsl(root, id);
          if (!v) { sendJson(res, 404, { ok: false, error: 'VSL não encontrada.' }); return; }
          res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': `attachment; filename="${id}.md"` });
          res.end(vslToMarkdown(v));
          return;
        }
        if (sub === 'anexar' && req.method === 'POST') {
          // Depois de importar a gravação, guarda o roteiro da VSL junto do projeto de vídeo.
          const body = await readBody(req);
          const slug = String(body.slug ?? '');
          const v = getVsl(root, id);
          const dir = path.join(root, 'videos', slug);
          if (!v || !SLUG_RE.test(slug) || !fs.existsSync(path.join(dir, 'video.json'))) { sendJson(res, 400, { ok: false, error: 'Projeto ou VSL inválido.' }); return; }
          fs.writeFileSync(path.join(dir, 'roteiro-para-gravar.txt'), textoParaVoz(v) + '\n');
          fs.writeFileSync(path.join(dir, 'vsl.md'), vslToMarkdown(v));
          linkVslProject(root, id, { slug, papel: 'gravacao' });
          sendJson(res, 200, { ok: true });
          return;
        }
        sendJson(res, 405, { ok: false, error: 'Método não suportado.' });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
    const versionMatch = req.method === 'POST' && /^\/api\/project\/([^/]+)\/nova-versao$/.exec(p);
    if (versionMatch) {
      const slug = decodeURIComponent(versionMatch[1]);
      const body = await readBody(req);
      const tipo = resolveVideoType(root, { tipoId: String(body.tipoId ?? ''), inspiracaoSlug: String(body.inspiracaoSlug ?? '') });
      const layout = body.layout === 'dividida' ? 'dividida' : 'tela-cheia';
      if (!SLUG_RE.test(slug) || !fs.existsSync(path.join(root, 'videos', slug, 'video.json')) || !tipo) {
        sendJson(res, 400, { ok: false, error: 'Projeto ou tipo de vídeo inválido.' });
        return;
      }
      const cfgDir = path.join(root, 'work', 'clone-jobs');
      fs.mkdirSync(cfgDir, { recursive: true });
      const cfgPath = path.join(cfgDir, `versao-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.json`);
      fs.writeFileSync(cfgPath, JSON.stringify({ slug, tipo, layout, providerId: String(body.providerId ?? '') }));
      const job = createJob({ label: `nova-versao:${slug}`, command: process.execPath, args: [path.join(root, 'scripts', 'script_writer.mjs'), 'nova-versao', cfgPath], cwd: root });
      sendJson(res, 200, { ok: true, jobId: job.id });
      return;
    }
    const planMatch = req.method === 'POST' && /^\/api\/project\/([^/]+)\/plano-estilo$/.exec(p);
    if (planMatch) {
      const slug = decodeURIComponent(planMatch[1]);
      const dir = path.join(root, 'videos', slug);
      const body = await readBody(req);
      const tipo = resolveVideoType(root, { tipoId: String(body.tipoId ?? ''), inspiracaoSlug: String(body.inspiracaoSlug ?? '') });
      if (!SLUG_RE.test(slug) || !fs.existsSync(path.join(dir, 'video.json')) || !tipo || !body.roteiro) {
        sendJson(res, 400, { ok: false, error: 'Projeto, tipo ou roteiro inválido.' });
        return;
      }
      savePlan(dir, { tipo, roteiro: body.roteiro, aplicado: false });
      fs.writeFileSync(path.join(dir, 'roteiro-para-gravar.txt'), roteiroTexto(body.roteiro) + '\n');
      sendJson(res, 200, { ok: true });
      return;
    }
    if (req.method === 'GET' && p === '/api/inspiracoes') {
      const q = url.searchParams;
      sendJson(res, 200, { ...listInspirations(root, { q: q.get('q') ?? '', categoria: q.get('categoria') ?? '', so2d: q.get('so2d') === '1', offset: q.get('offset') ?? 0, limit: q.get('limit') ?? 24 }), categorias: CATEGORY_LABELS });
      return;
    }
    if (req.method === 'GET' && p.startsWith('/api/inspiracoes/item/')) {
      const item = getInspiration(root, decodeURIComponent(p.slice('/api/inspiracoes/item/'.length)));
      sendJson(res, item ? 200 : 404, item ?? { error: 'Inspiração não encontrada.' });
      return;
    }
    if (req.method === 'POST' && p === '/api/inspiracoes/sync') {
      try {
        sendJson(res, 200, { ok: true, ...(await syncInspirations(root)) });
      } catch (e) {
        sendJson(res, 502, { ok: false, error: e.message });
      }
      return;
    }
    if (req.method === 'GET' && p === '/api/code-scene/recipes') {
      sendJson(res, 200, { receitas: loadRecipes(root), runtime: CODE_SCENE_RUNTIME, contrato: CONTRACT_TEXT });
      return;
    }
    const codeSceneMatch = req.method === 'POST' && /^\/api\/project\/([^/]+)\/code-scene(?:\/(check|accept))?$/.exec(p);
    if (codeSceneMatch) {
      const slug = decodeURIComponent(codeSceneMatch[1]);
      if (!SLUG_RE.test(slug) || !fs.existsSync(path.join(root, 'videos', slug, 'video.json'))) {
        sendJson(res, 400, { ok: false, error: 'Projeto inválido.' });
        return;
      }
      const projectDir = path.join(root, 'videos', slug);
      const body = await readBody(req);
      try {
        if (codeSceneMatch[2] === 'accept') {
          const scene = body.scene ?? {};
          const check = checkCodeScene(projectDir, scene, String(body.code ?? ''));
          if (!check.ok) {
            sendJson(res, 400, { ok: false, error: 'O código não passou nos selos obrigatórios.', seals: check.seals });
            return;
          }
          sendJson(res, 200, { ok: true, src: writeCodeSceneFile(projectDir, String(body.code)), seals: check.seals });
        } else if (codeSceneMatch[2] === 'check') {
          sendJson(res, 200, checkCodeScene(projectDir, body.scene ?? {}, String(body.code ?? '')));
        } else {
          const genRes = await generateCodeScene({
            projectDir,
            root,
            scene: body.scene ?? {},
            pedido: String(body.pedido ?? '').slice(0, 2000),
            receitaId: String(body.receitaId ?? ''),
            inspiracaoSlug: String(body.inspiracaoSlug ?? '').slice(0, 90),
            ajuste: String(body.ajuste ?? '').slice(0, 1000),
            codigoAtual: String(body.codigoAtual ?? '').slice(0, 24000),
            providerId: String(body.providerId ?? ''),
          });
          if (genRes.uso?.length) recordUsage(projectDir, 'cenas sob medida: editor', genRes.uso);
          sendJson(res, 200, genRes);
        }
      } catch (e) {
        sendJson(res, 400, { ok: false, error: e.message });
      }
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
        if (body.bgmPath) {
          try {
            cliArgs.push(resolveInsideProject(root, slug, body.bgmPath));
          } catch (err) {
            sendJson(res, 400, { ok: false, error: err.message });
            return;
          }
        }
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

const channelJobs = new Map();
const vslExampleJobs = new Set();
const vslJobs = new Map();

/** Conferência diária dos canais: ao abrir o estúdio e a cada hora, se passou de 24 h. */
export function scheduleDailyChannelRefresh(root, { intervalMs = 60 * 60 * 1000 } = {}) {
  const tick = () => {
    try {
      if (!toolsReady(root) || channelJobs.has('canais:atualizar') || !needsDailyRefresh(root)) return;
      const job = createJob({ label: 'canais:atualizar', command: process.execPath, args: [path.join(root, 'scripts', 'channels.mjs'), 'atualizar', '--diario'], cwd: root, onFinish: () => channelJobs.delete('canais:atualizar') });
      channelJobs.set('canais:atualizar', job.id);
      console.log('Conferência diária dos canais iniciada.');
    } catch {}
  };
  setTimeout(tick, 15000).unref();
  setInterval(tick, intervalMs).unref();
}

export function createDashboardServer(root = ROOT) {
  return http.createServer((req, res) => handleDashboardRequest(root, req, res));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const mig = migrateLegacyCloneInbox(ROOT, { removeMigrated: true });
    if (mig.migrated || mig.deduplicated) {
      console.log(`Biblioteca de referências: ${mig.migrated} migrado(s), ${mig.deduplicated} duplicata(s) removida(s).`);
    }
  } catch {}
  const portIdx = process.argv.indexOf('--port');
  const port = portIdx !== -1 ? Number(process.argv[portIdx + 1]) : 4590;
  const rede = process.argv.includes('--rede') || process.env.STUDIO_REDE === '1';
  const comChave = process.argv.includes('--chave') || process.env.STUDIO_REDE_CHAVE === '1';
  const lan = rede ? enableLan({ aberto: !comChave }) : null;
  const server = createDashboardServer(ROOT);
  scheduleDailyChannelRefresh(ROOT);
  try {
    if (missingRequiredSkills().length > 0 && process.env.SKIP_SKILLS_SETUP !== '1') {
      const child = spawn(process.execPath, [path.join(ROOT, 'scripts', 'setup_skills.mjs'), '--quiet'], {
        cwd: ROOT,
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    }
  } catch {}
  server.listen(port, rede ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`Dublo Studio ativo em http://127.0.0.1:${port}`);
    if (lan) {
      console.log('Modo rede ligado. Nos outros computadores da rede, abra:');
      for (const ip of lan.enderecos) console.log(`  http://${ip}:${port}`);
      if (lan.token) {
        console.log(`Chave de acesso (guardada em ${tokenFile()}): ${lan.token}`);
        console.log('Quem tem a chave usa o estúdio com as suas IAs e arquivos. Para trocar, apague o arquivo e reinicie.');
      } else {
        console.log('Sem chave: qualquer computador da rede usa o estúdio com as suas IAs e arquivos. Para pedir chave, use --chave.');
      }
    }
  });
}
