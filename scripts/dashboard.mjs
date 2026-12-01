// Painel web local do Estúdio HyperFrames (Node HTTP nativo, zero dependências).
// Oferece fluxo guiado em 5 etapas, timeline visual de cenas, player de MP4 exportados,
// busca/filtros por marca, modal + Novo Vídeo, diagnóstico Doctor e execução assíncrona.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { listBrands } from './brands.mjs';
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

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SAFE_FILE_RE = /^[a-zA-Z0-9._-]+$/;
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
      accent: v.theme?.accent ?? '#eec66d',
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
  return {
    slug,
    summary,
    video,
    captions: legJson?.captions ?? video?.captions ?? [],
    assets: listProjectAssets(dir),
    mediaItems: listProjectMediaDetailed(dir),
    waveformBars: getAudioWaveformBars(dir, 96),
    filmstrip: getVideoFilmstrip(dir, 16),
    ...(() => {
      const aiProviders = listUserAiProviders().map(({ id, label }) => ({ id, label }));
      const aiProvider = detectUserAiProvider();
      return {
        aiConnected: aiProviders.length > 0,
        aiProviderLabel: aiProvider?.label || 'Modo Local',
        aiProviders,
      };
    })(),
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

const DASHBOARD_HTML = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Estúdio HyperFrames · Central de Produção</title>
<style>
  :root{
    --bg:#0b0e14;--panel:#111622;--panel2:#161d2b;--panel3:#1d2638;
    --line:rgba(148,163,184,.14);--line-hi:rgba(56,189,248,.4);
    --fg:#f1f5f9;--muted:#94a3b8;--gold:#f59e0b;--ok:#34d399;--warn:#fbbf24;--err:#f87171;--sky:#38bdf8;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--fg);font-family:-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',Roboto,sans-serif;display:flex;flex-direction:column;min-height:100vh}
  header{display:flex;align-items:center;justify-content:space-between;padding:10px 18px;border-bottom:1px solid var(--line);background:rgba(11,14,20,.94);backdrop-filter:blur(10px);position:sticky;top:0;z-index:20;gap:12px}
  header h1{margin:0;font-size:15px;font-weight:700;letter-spacing:.2px;display:flex;align-items:center;gap:10px;white-space:nowrap}
  .dot{width:8px;height:8px;border-radius:50%;background:var(--sky);box-shadow:0 0 10px var(--sky)}
  .pill{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;background:var(--panel2);border:1px solid var(--line);color:var(--muted);white-space:nowrap}
  .pill.clickable{cursor:pointer}.pill.clickable:hover{border-color:var(--sky)}
  .pill.ok{color:var(--ok);border-color:rgba(52,211,153,.35)}
  .pill.warn{color:var(--warn);border-color:rgba(251,191,36,.35)}
  .pill.err{color:var(--err);border-color:rgba(248,113,113,.35)}

  main{display:grid;grid-template-columns:272px 1fr;flex:1;min-height:0;transition:grid-template-columns .18s ease}
  main.sidebar-collapsed{grid-template-columns:0px 1fr}
  main.sidebar-collapsed aside{padding:0;border-right:none;overflow:hidden;opacity:0;pointer-events:none}
  @media (max-width:960px){main{grid-template-columns:1fr}}

  aside{border-right:1px solid var(--line);padding:12px 10px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;background:#0d111a;max-height:calc(100vh - 51px)}
  .sb-search-wrap{position:relative;display:flex;align-items:center}
  .sb-search-icon{position:absolute;left:10px;color:var(--muted);font-size:12px;pointer-events:none;opacity:.75}
  .search-box{width:100%;padding:7px 10px 7px 28px;border-radius:8px;background:var(--panel);border:1px solid var(--line);color:var(--fg);font-size:12.5px;outline:none;transition:.15s}
  .search-box:focus{border-color:var(--sky);background:var(--panel2)}
  .sb-controls{display:grid;grid-template-columns:1fr 1fr;gap:6px}
  .sb-controls select{width:100%;padding:5px 8px;font-size:11.5px;background:var(--panel);border:1px solid var(--line);border-radius:7px;color:var(--muted);font-weight:600}
  .sb-controls select:focus{border-color:var(--sky);color:var(--fg);outline:none}
  .sb-seg{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;padding:3px;border-radius:8px;background:var(--panel);border:1px solid var(--line)}
  .sb-seg-btn{padding:4px 4px;border-radius:6px;font-size:10.5px;font-weight:700;color:var(--muted);text-align:center;cursor:pointer;transition:.12s;border:none;background:transparent;white-space:nowrap}
  .sb-seg-btn:hover{color:var(--fg);background:rgba(255,255,255,.04)}
  .sb-seg-btn.active{background:var(--panel3);color:var(--sky);box-shadow:0 1px 2px rgba(0,0,0,.35)}
  .proj-list{display:flex;flex-direction:column;gap:10px}
  .proj-group{display:flex;flex-direction:column;gap:2px}
  .proj-group summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;padding:4px 6px;border-radius:6px;font-size:10.5px;font-weight:800;letter-spacing:.7px;text-transform:uppercase;color:var(--muted);user-select:none;transition:.12s}
  .proj-group summary::-webkit-details-marker{display:none}
  .proj-group summary:hover{color:var(--fg);background:rgba(255,255,255,.03)}
  .proj-group-cnt{font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:var(--panel2);color:var(--muted);border:1px solid var(--line)}
  .proj-group-items{display:flex;flex-direction:column;gap:2px;margin-top:3px}
  .proj-card{padding:8px 10px 8px 11px;border-radius:8px;background:transparent;border:1px solid transparent;cursor:pointer;transition:background .12s,border-color .12s;display:flex;flex-direction:column;gap:4px;position:relative}
  .proj-card::before{content:'';position:absolute;left:0;top:7px;bottom:7px;width:3px;border-radius:2px;background:var(--accent,var(--sky));opacity:0;transition:.12s}
  .proj-card:hover{background:rgba(255,255,255,.04)}
  .proj-card.active{background:rgba(56,189,248,.1);border-color:rgba(56,189,248,.32)}
  .proj-card.active::before{opacity:1}
  .proj-title{font-weight:600;font-size:12.5px;line-height:1.3;display:flex;align-items:flex-start;gap:7px;color:var(--fg)}
  .proj-card.active .proj-title{font-weight:700;color:#fff}
  .proj-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0;margin-top:4px;background:#64748b}
  .proj-dot.ok{background:var(--ok);box-shadow:0 0 6px rgba(52,211,153,.55)}
  .proj-dot.warn{background:var(--warn);box-shadow:0 0 6px rgba(251,191,36,.5)}
  .proj-name{flex:1;min-width:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
  .proj-meta{font-size:11px;color:var(--muted);display:flex;align-items:center;justify-content:space-between;gap:6px;padding-left:14px}
  .proj-meta-left{display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .proj-badges{display:flex;align-items:center;gap:4px;flex-shrink:0}
  .micro-tag{font-size:9.5px;font-weight:800;letter-spacing:.3px;padding:1px 5px;border-radius:4px;background:rgba(255,255,255,.06);color:var(--muted)}
  .micro-tag.mp4{background:rgba(52,211,153,.14);color:var(--ok)}
  .micro-tag.sync{background:rgba(251,191,36,.16);color:var(--warn)}

  section.detail{padding:0;overflow:hidden;display:flex;flex-direction:column;height:calc(100vh - 51px);background:#090b10}
  .btn-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  button,select,input[type=text]{background:var(--panel2);color:var(--fg);border:1px solid var(--line);border-radius:7px;padding:6px 10px;font-size:12px;font-weight:600}
  button,select{cursor:pointer}
  button:hover:not(:disabled){border-color:var(--sky)}
  button.primary{background:#2563eb;color:#fff;border-color:#2563eb;font-weight:700}
  button.primary:hover:not(:disabled){background:#3b82f6;border-color:#3b82f6}
  button.ghost{background:transparent}
  button:disabled{opacity:.48;cursor:wait}
  a.btn-link{text-decoration:none;display:inline-flex;align-items:center;gap:6px;background:var(--panel2);color:var(--fg);border:1px solid var(--line);border-radius:7px;padding:5px 10px;font-size:11.5px;font-weight:600}
  a.btn-link:hover{border-color:var(--sky);color:var(--sky)}

  .rm-workspace{display:grid;grid-template-columns:minmax(340px,40%) 1fr;height:100%;min-height:0;overflow:hidden}
  @media (max-width:1100px){.rm-workspace{grid-template-columns:1fr;overflow-y:auto;height:auto}}
  .rm-left{display:flex;flex-direction:column;height:100%;min-height:0;border-right:1px solid var(--line);background:#0d1017;overflow:hidden}
  .rm-pane-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;height:42px;flex-shrink:0;border-bottom:1px solid var(--line);background:#0f131c}
  .rm-pane-title{font-size:12.5px;font-weight:700;color:var(--fg);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:170px}
  .rm-mode-seg{display:inline-flex;gap:2px;padding:2px;border-radius:7px;background:#090c12;border:1px solid var(--line)}
  .rm-mode-btn{padding:4px 9px;border-radius:5px;border:none;background:transparent;color:var(--muted);font-size:11px;font-weight:700;cursor:pointer}
  .rm-mode-btn:hover{color:var(--fg)}
  .rm-mode-btn.active{background:var(--panel3);color:#fff}

  .rm-chat-wrap{display:flex;flex-direction:column;flex:1;min-height:0;overflow:hidden}
  .rm-chat-feed{flex:1;overflow-y:auto;padding:14px 14px 10px;display:flex;flex-direction:column;gap:12px}
  .rm-msg{display:flex;flex-direction:column;gap:5px;max-width:92%;font-size:12.5px;line-height:1.45}
  .rm-msg.user{align-self:flex-end;background:#1d4ed8;color:#fff;padding:9px 13px;border-radius:14px 14px 4px 14px;box-shadow:0 4px 14px rgba(29,78,216,.28)}
  .rm-msg.ai{align-self:flex-start;color:#e2e8f0;padding:4px 2px}
  .rm-msg-meta{font-size:10.5px;font-weight:700;color:var(--muted);display:flex;align-items:center;gap:6px}
  .rm-msg-card{margin-top:4px;padding:8px 10px;border-radius:9px;background:#131825;border:1px solid var(--line);display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  .rm-composer-wrap{padding:10px 12px 12px;border-top:1px solid var(--line);background:#0c0f16;flex-shrink:0}
  .rm-composer{display:flex;flex-direction:column;gap:8px;padding:10px 11px;border-radius:12px;background:#131824;border:1px solid rgba(148,163,184,.2);transition:border-color .15s}
  .rm-composer:focus-within{border-color:#3b82f6}
  .rm-composer input{width:100%;background:transparent;border:none;outline:none;color:#fff;font-size:13px;padding:2px 2px}
  .rm-composer-foot{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .rm-send-btn{width:28px;height:28px;border-radius:50%;padding:0;display:inline-flex;align-items:center;justify-content:center;background:#2563eb;color:#fff;border:none;font-size:14px;font-weight:800;cursor:pointer}
  .rm-send-btn:hover:not(:disabled){background:#3b82f6}
  .rm-inspector-wrap{flex:1;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px}

  .rm-right{display:flex;flex-direction:column;height:100%;min-height:0;overflow:hidden;background:#080a0f}
  .rm-studio-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 12px;height:42px;flex-shrink:0;border-bottom:1px solid var(--line);background:#0d1018}
  .rm-crumb{font-size:12px;color:var(--muted);display:flex;align-items:center;gap:6px;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .rm-crumb b{color:var(--fg)}
  .rm-stage{flex:1;min-height:180px;display:flex;align-items:center;justify-content:center;background:#05070b;padding:10px 14px;position:relative;overflow:hidden}
  .rm-stage video{max-width:100%;max-height:100%;border-radius:6px;display:block;box-shadow:0 14px 40px rgba(0,0,0,.65)}
  .rm-transport{height:40px;flex-shrink:0;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;padding:0 12px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);background:#0d1018}
  .rm-transport-center{display:flex;align-items:center;gap:6px;justify-content:center}
  .rm-play-btn{padding:4px 12px;border-radius:7px;background:#1e293b;border:1px solid rgba(148,163,184,.25);color:#fff;font-size:12px;font-weight:700}
  .rm-play-btn:hover{border-color:#3b82f6;background:#263449}
  .rm-timeline{height:248px;flex-shrink:0;display:flex;flex-direction:column;background:#0b0e16;overflow:hidden}
  .rm-tl-bar{height:34px;flex-shrink:0;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 12px;border-bottom:1px solid var(--line);background:#0e121b}
  .rm-tl-body{flex:1;min-height:0;display:flex;flex-direction:column;padding:6px 10px 8px;gap:4px;overflow:hidden}

  .stepper{display:flex;flex-direction:column;gap:8px}
  .step-box{padding:10px 11px;border-radius:9px;background:var(--panel);border:1px solid var(--line);display:flex;flex-direction:column;gap:7px}
  .step-box.done{border-color:rgba(52,211,153,.3)}
  .step-box.current{border-color:#3b82f6;background:rgba(59,130,246,.07)}
  .step-head{display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:var(--muted)}
  .step-box.done .step-head{color:var(--ok)}
  .step-box.current .step-head{color:#60a5fa}
  .step-actions{display:flex;flex-wrap:wrap;gap:5px}
  .step-actions button,.step-actions select{padding:4px 7px;font-size:11px}

  .nle-tc{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;font-weight:700;color:#fff;letter-spacing:.3px}
  .nle-frames{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px;color:var(--muted);margin-left:6px}
  .nle-scroll{flex:1;overflow-x:auto;overflow-y:auto;border:1px solid var(--line);border-radius:7px;background:#080b11;padding:4px 6px 6px}
  .nle-canvas{position:relative;min-width:100%;display:flex;flex-direction:column;gap:4px;user-select:none}
  .nle-ruler{position:relative;height:18px;border-bottom:1px solid var(--line);cursor:ew-resize;display:flex;align-items:flex-end;margin-left:108px}
  .nle-tick{position:absolute;bottom:0;border-left:1px solid rgba(148,163,184,.28);padding-left:4px;font-size:9.5px;font-family:ui-monospace,monospace;color:var(--muted);pointer-events:none}
  .nle-tracks-wrap{position:relative;display:flex;flex-direction:column;gap:4px}
  .nle-playhead-overlay{position:absolute;top:0;bottom:0;left:108px;right:0;pointer-events:none;z-index:8}
  .nle-playhead{position:absolute;top:-20px;bottom:0;width:2px;background:#ef4444;box-shadow:0 0 8px rgba(239,68,68,.75);transform:translateX(-1px)}
  .nle-playhead::before{content:'';position:absolute;top:0;left:-5px;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid #ef4444}
  .nle-filmstrip{position:relative;height:30px;border-radius:5px;background:#05070b;border:1px solid var(--line);overflow:hidden;display:flex;flex:1;cursor:ew-resize}
  .nle-filmstrip img{height:100%;flex:1;min-width:0;object-fit:cover;opacity:.9;border-right:1px solid rgba(0,0,0,.45);pointer-events:none}
  .nle-captions-lane{position:relative;height:22px;border-radius:5px;background:#0c1018;border:1px solid var(--line);overflow:hidden;flex:1}
  .nle-cap-seg{position:absolute;top:2px;bottom:2px;border-radius:3px;background:rgba(234,179,8,.24);border:1px solid rgba(234,179,8,.55);color:#fef08a;font-size:9.5px;font-weight:700;display:flex;align-items:center;padding:0 5px;overflow:hidden;white-space:nowrap;cursor:pointer}
  .nle-cap-seg:hover,.nle-cap-seg.active{background:rgba(250,204,21,.4);border-color:#fde047;color:#fff}
  .cmd-chips{display:flex;flex-wrap:wrap;gap:5px}
  .cmd-chip{padding:3px 9px;border-radius:999px;font-size:11px;font-weight:600;background:#131825;border:1px solid var(--line);color:var(--muted);cursor:pointer;transition:.12s}
  .cmd-chip:hover{border-color:#3b82f6;color:#93c5fd;background:rgba(59,130,246,.1)}

  .card{padding:12px 14px;border-radius:10px;background:var(--panel);border:1px solid var(--line);display:flex;flex-direction:column;gap:10px}
  .card h3{margin:0;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:var(--muted);display:flex;justify-content:space-between;align-items:center}

  .timeline-track{position:relative;height:28px;border-radius:5px;background:#0c1018;border:1px solid var(--line);overflow:hidden;display:flex;flex:1}
  .tl-seg{position:relative;height:100%;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;color:#0b0e14;overflow:hidden;white-space:nowrap;padding:0 5px;border-right:1px solid rgba(8,10,15,.75);cursor:pointer;opacity:.92;transition:.12s}
  .tl-seg:hover{opacity:1}
  .tl-seg.active{opacity:1;box-shadow:inset 0 0 0 2px #fff}
  .tl-handle{position:absolute;top:0;bottom:0;right:0;width:8px;cursor:col-resize;z-index:5;background:transparent}
  .tl-handle:hover,.tl-handle.dragging{background:rgba(255,255,255,.85)}
  .mt-wrap{display:flex;flex-direction:column;gap:4px}
  .mt-row{display:flex;align-items:center;gap:6px}
  .mt-lbl{width:102px;flex-shrink:0;font-size:10px;font-weight:700;letter-spacing:.3px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .mt-lane{position:relative;height:22px;border-radius:5px;background:#0c1018;border:1px solid var(--line);overflow:hidden;display:flex;flex:1}
  .mt-person{height:100%;display:flex;align-items:center;justify-content:center;font-size:9.5px;font-weight:700;border-right:1px solid rgba(8,10,15,.75);overflow:hidden;white-space:nowrap;padding:0 4px;cursor:pointer}
  .mt-person.cam{background:rgba(148,163,184,.18);color:var(--fg)}
  .mt-person.cutout{background:rgba(168,85,247,.34);color:#f3e8ff}
  .mt-person.hidden{background:rgba(255,255,255,.04);color:var(--muted);opacity:.5}
  .mt-wave{position:relative;height:28px;border-radius:5px;background:#080b10;border:1px solid var(--line);display:flex;align-items:flex-end;gap:1px;padding:3px 4px;flex:1;overflow:hidden}
  .mt-bar{flex:1;background:#22c55e;opacity:.82;border-radius:1px;min-height:2px}
  .cutout-warn{padding:10px 12px;border-radius:9px;background:rgba(238,198,109,.12);border:1px solid var(--gold);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:12.5px}
  .ed-wrap{display:flex;flex-direction:column;gap:12px}
  .ed-toolbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;padding-bottom:10px;border-bottom:1px solid var(--line)}
  .ed-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}
  .ed-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px 10px;border-radius:8px;background:var(--panel2);border:1px solid var(--line)}
  .ed-row input[type=text],.ed-row input[type=number]{flex:1;min-width:90px;padding:6px 8px;font-size:12.5px;background:var(--panel);color:var(--fg);border:1px solid var(--line);border-radius:6px}
  .cap-group{padding:10px 12px;border-radius:10px;background:var(--panel2);border:1px solid var(--line);display:flex;flex-direction:column;gap:8px}
  .cap-time{font-size:11px;font-weight:700;color:var(--muted)}
  .cap-words{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  .w-chip{display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border-radius:7px;background:var(--panel);border:1px solid var(--line);font-size:13px;font-weight:600;cursor:pointer;user-select:none}
  .w-chip:hover{border-color:var(--gold)}
  .w-chip.kw{background:rgba(238,198,109,.2);border-color:var(--gold);color:var(--gold)}
  .w-edit{font-size:11px;opacity:.65;padding:0 2px}.w-edit:hover{opacity:1;color:var(--sky)}
  .dropzone{border:2px dashed var(--line-hi);border-radius:12px;padding:18px;text-align:center;background:rgba(238,198,109,.04);cursor:pointer;transition:.15s;font-size:13px;color:var(--muted)}
  .dropzone.dragover{background:rgba(238,198,109,.15);border-color:var(--gold);color:var(--fg)}
  .media-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(195px,1fr));gap:10px}
  .media-card{border-radius:10px;background:var(--panel2);border:1px solid var(--line);overflow:hidden;display:flex;flex-direction:column}
  .media-thumb{height:110px;background:#0a0d0c;display:flex;align-items:center;justify-content:center;overflow:hidden}
  .media-thumb img,.media-thumb video{width:100%;height:100%;object-fit:cover}
  .media-body{padding:8px 10px;display:flex;flex-direction:column;gap:6px;font-size:12px}
  .media-name{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .progress-wrap{height:5px;border-radius:999px;background:rgba(165,195,179,.15);overflow:hidden;margin:0 12px 8px}
  .progress-fill{height:100%;background:var(--gold);transition:width .25s ease;width:0%}
  .studio-frame-wrap{position:relative;width:100%;aspect-ratio:9/16;max-height:500px;border-radius:10px;overflow:hidden;border:1px solid var(--line);background:#000}
  .studio-frame-wrap iframe{width:100%;height:100%;border:0;display:block}
  .tl-punch-row{position:relative;height:14px;margin-top:4px}
  .tl-punch{position:absolute;top:2px;bottom:2px;width:8px;border-radius:3px;background:var(--gold);border:1px solid rgba(255,255,255,.6);transform:translateX(-50%);cursor:ew-resize;z-index:4;box-shadow:0 0 6px rgba(245,158,11,.45)}
  .tl-punch:hover,.tl-punch.dragging{background:#fde047;border-color:#fff;transform:translateX(-50%) scaleX(1.25)}
  .nle-drag-tip{position:fixed;z-index:90;pointer-events:none;padding:3px 8px;border-radius:6px;background:#0f172a;border:1px solid #3b82f6;color:#fff;font-family:ui-monospace,monospace;font-size:11px;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.5);display:none}
  .tl-gap{position:absolute;top:0;bottom:0;background:rgba(248,113,113,.38);border-top:2px solid var(--err);pointer-events:none}
  .tl-legend{display:flex;flex-wrap:wrap;gap:10px;font-size:11.5px;color:var(--muted)}

  .qa-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
  .kpi{padding:10px 12px;border-radius:10px;background:var(--panel2);border:1px solid var(--line)}
  .kpi .k{font-size:10.5px;text-transform:uppercase;letter-spacing:1px;color:var(--muted)}
  .kpi .v{font-size:18px;font-weight:800;margin-top:3px}
  .kpi.ok .v{color:var(--ok)} .kpi.warn .v{color:var(--warn)} .kpi.err .v{color:var(--err)}

  .alert-list{margin:0;padding-left:18px;font-size:13px;line-height:1.5;color:var(--fg)}
  .alert-list li.warn{color:var(--warn)} .alert-list li.ok{color:var(--ok)}

  .player-box video{width:100%;max-height:420px;border-radius:10px;background:#000;display:block}
  .export-list{display:flex;flex-direction:column;gap:6px;max-height:140px;overflow-y:auto}
  .export-item{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:6px 8px;border-radius:8px;background:var(--panel2);font-size:12px}
  .export-item.active{border:1px solid var(--gold)}

  .tabs{display:flex;gap:6px;border-bottom:1px solid var(--line);padding-bottom:8px;flex-wrap:wrap}
  .tab{background:transparent;border:none;color:var(--muted);padding:6px 10px;border-radius:6px}
  .tab.active{background:var(--panel2);color:var(--gold)}
  pre{margin:0;padding:12px;border-radius:10px;background:#0b0e0d;border:1px solid var(--line);overflow:auto;max-height:360px;font-size:12px;line-height:1.48;color:#dbe7e0;white-space:pre-wrap}

  details.console-wrap{border:1px solid var(--line);border-radius:10px;background:#090c0b}
  details.console-wrap summary{padding:9px 12px;cursor:pointer;font-size:12px;font-weight:700;color:var(--muted);display:flex;justify-content:space-between;align-items:center}
  .console-out{padding:0 12px 12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:#d6f5e3;max-height:180px;overflow:auto;white-space:pre-wrap}

  .modal-bg{position:fixed;inset:0;background:rgba(0,0,0,.68);backdrop-filter:blur(4px);display:none;align-items:center;justify-content:center;z-index:50;padding:16px}
  .modal-bg.open{display:flex}
  .modal{width:100%;max-width:560px;max-height:85vh;overflow-y:auto;background:var(--panel);border:1px solid var(--line-hi);border-radius:14px;padding:20px;display:flex;flex-direction:column;gap:14px}
  .modal h2{margin:0;font-size:18px}
  .field{display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:var(--muted)}
  .field input,.field select{width:100%;padding:9px 11px;font-size:13px}
  .toast{position:fixed;right:20px;bottom:20px;padding:11px 16px;border-radius:10px;background:var(--panel2);border:1px solid var(--gold);color:var(--fg);font-size:13px;font-weight:600;box-shadow:0 12px 32px rgba(0,0,0,.5);z-index:60;display:none}
  .toast.show{display:block}
  .spinner{display:inline-block;width:12px;height:12px;border:2px solid rgba(238,198,109,.3);border-top-color:var(--gold);border-radius:50%;animation:spin .7s linear infinite}
  @keyframes spin{to{transform:rotate(360deg)}}
  .empty{color:var(--muted);padding:32px;text-align:center;font-size:13px}
</style>
</head>
<body>
<header>
  <h1>
    <button class="ghost" onclick="toggleSidebar()" title="Mostrar/ocultar barra de projetos" style="padding:4px 7px;font-size:13px;line-height:1">☰</button>
    <span class="dot"></span> Estúdio HyperFrames
  </h1>
  <div class="btn-row">
    <span id="runningPill" class="pill warn" style="display:none"><span class="spinner"></span> <span id="runningText">Executando...</span></span>
    <span id="doctorBadge" class="pill clickable" onclick="openDoctorModal()">Verificando ambiente...</span>
    <a class="btn-link" href="http://localhost:4567" target="_blank" rel="noopener">Studio (:4567) ↗</a>
    <button class="primary" onclick="openNewModal()">+ Novo Vídeo</button>
    <button onclick="refreshAll()">Atualizar</button>
  </div>
</header>

<main id="mainLayout">
  <aside>
    <div class="sb-search-wrap">
      <span class="sb-search-icon">⌕</span>
      <input id="searchInput" class="search-box" type="search" placeholder="Buscar projeto..." oninput="renderSidebar()">
    </div>
    <div class="sb-controls">
      <select id="brandFilterSel" title="Filtrar por marca" onchange="setBrandFilter(this.value)"></select>
      <select id="groupBySel" title="Organizar projetos" onchange="setGroupBy(this.value)">
        <option value="category">Por categoria</option>
        <option value="brand">Por marca</option>
        <option value="flat">Lista simples</option>
      </select>
    </div>
    <div id="filterChips" class="sb-seg"></div>
    <div id="projectList" class="proj-list"><div class="empty">Carregando projetos...</div></div>
  </aside>
  <section class="detail" id="detailPane">
    <div class="empty">Selecione um projeto à esquerda para operar.</div>
  </section>
</main>

<div id="newModal" class="modal-bg" onclick="if(event.target===this)closeModal('newModal')">
  <div class="modal" style="max-width:650px">
    <h2>Criar Novo Projeto de Vídeo</h2>
    <div class="tabs" style="padding-bottom:6px">
      <button id="nmTabRec" class="tab active" onclick="setNewMode('recording')">1. Gravação Própria</button>
      <button id="nmTabScript" class="tab" onclick="setNewMode('script')">2. Roteiro / TTS / Avatar</button>
      <button id="nmTabRadar" class="tab" onclick="setNewMode('radar')">3. Pauta do Radar</button>
    </div>
    <div class="field">
      <label>Nome do projeto (slug, sem espaços)</label>
      <input id="newSlug" type="text" placeholder="ex.: mentoria-gancho-01">
    </div>
    <div id="nmPaneRec" style="display:flex;flex-direction:column;gap:10px">
      <div class="field">
        <label>Arquivo de gravação (arraste ou selecione .mov / .mp4)</label>
        <div id="newDropzone" class="dropzone" onclick="document.getElementById('newFileInput').click()" ondragover="event.preventDefault();this.classList.add('dragover')" ondragleave="this.classList.remove('dragover')" ondrop="handleNewFileDrop(event)">
          <span id="newFileLabel">Arraste sua gravação aqui ou clique para escolher</span>
          <input id="newFileInput" type="file" accept="video/*,.mov,.mp4,.webm" style="display:none" onchange="pickNewFile(this.files[0])">
        </div>
      </div>
      <div class="field">
        <label>Ou informe o caminho absoluto no Mac (opcional se enviou arquivo)</label>
        <input id="newSource" type="text" placeholder="/Users/remon/Downloads/minha-gravacao.mov">
      </div>
    </div>
    <div id="nmPaneScript" style="display:none;flex-direction:column;gap:10px">
      <div class="ed-grid">
        <div class="field">
          <label>Motor de criação</label>
          <select id="newScriptMode">
            <option value="storyboard">Storyboard Instantâneo (sem câmera)</option>
            <option value="tts">Narração Gemini TTS (requer chave)</option>
            <option value="avatar">Avatar HeyGen (requer chave)</option>
          </select>
        </div>
        <div class="field">
          <label>Voz (para Gemini TTS)</label>
          <select id="newVoice">
            <option value="Charon">Charon (masculina natural)</option>
            <option value="Aoede">Aoede (feminina natural)</option>
            <option value="Fenrir">Fenrir (firme)</option>
            <option value="Kore">Kore (clara)</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label>Roteiro / Texto falado</label>
        <textarea id="newScriptText" rows="6" style="width:100%;padding:9px;border-radius:8px;background:var(--panel2);color:var(--fg);border:1px solid var(--line);font-family:inherit;font-size:13px" placeholder="Cole ou escreva o roteiro completo do vídeo..."></textarea>
      </div>
    </div>
    <div id="nmPaneRadar" style="display:none;flex-direction:column;gap:8px">
      <div style="font-size:12px;color:var(--muted)">Selecione uma pauta do Radar ou roteiro salvo para preencher automaticamente:</div>
      <div id="radarPickList" style="display:flex;flex-direction:column;gap:6px;max-height:240px;overflow-y:auto"></div>
    </div>
    <div class="field">
      <label>Brand Kit (identidade visual e preset de áudio)</label>
      <select id="newBrand"></select>
    </div>
    <div class="btn-row" style="justify-content:flex-end">
      <button class="ghost" onclick="closeModal('newModal')">Cancelar</button>
      <button class="primary" onclick="submitNewProject()">Criar Projeto</button>
    </div>
  </div>
</div>

<div id="doctorModal" class="modal-bg" onclick="if(event.target===this)closeModal('doctorModal')">
  <div class="modal">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <h2>Diagnóstico do Estúdio (Doctor)</h2>
      <button class="ghost" onclick="closeModal('doctorModal')">Fechar</button>
    </div>
    <div id="doctorBody" style="display:flex;flex-direction:column;gap:8px;font-size:13px"></div>
  </div>
</div>

<div id="toast" class="toast"></div>
<div id="nleDragTip" class="nle-drag-tip"></div>

<script>
const SCENE_COLORS = {
  hook: '#eec66d', statement: '#a5c3b3', list: '#6ee7b7', flow: '#38bdf8',
  swap: '#f59e0b', paths: '#c084fc', cta: '#fb7185', chart: '#60a5fa',
  tree: '#34d399', stat: '#facc15', media: '#94a3b8', 'person-kinetic': '#fb923c',
  'broll-full': '#818cf8', 'pip-demo': '#2dd4bf', 'floating-overlay': '#e879f9',
  'stage-3d': '#38bdf8', 'stage-3d-full': '#0ea5e9', 'cutout-layer': '#f472b6', 'virtual-studio-3d': '#c084fc'
};

let projects = [], brands = [], sharedLibrary = [], editorialData = { scripts: [], radarItems: [] }, doctorData = null, currentSlug = null, currentDetail = null, newSelectedFile = null, newCreateMode = 'recording';
let activeTab = 'scenes', leftMode = 'chat', chatBySlug = {}, selectedAiProvider = '', activeFilter = 'all', activeBrandFilter = 'all', sidebarGroupBy = 'category', selectedExport = null, playerMode = 'exports', studioUp = false, busy = false, jobProgress = 0, logText = 'Nenhuma ação executada ainda.', consoleOpen = false;
let draftScenes = [], draftPunchIns = [], selectedSceneIdx = 0, scenesDirty = false;
let draftCaptions = [], draftCapStyle = {}, captionsDirty = false;
let playheadSec = 0, timelineZoom = 1, isScrubbing = false;

function fmtTc(sec) {
  const s = Math.max(0, Number(sec || 0));
  const m = Math.floor(s / 60);
  const rem = (s % 60).toFixed(2).padStart(5, '0');
  return String(m).padStart(2, '0') + ':' + rem;
}

function getTimelineDuration() {
  return Math.max(1, Number(currentDetail?.video?.duration || 1));
}

function updatePlayheadDom() {
  const dur = getTimelineDuration();
  const pct = Math.max(0, Math.min(100, (playheadSec / dur) * 100));
  const ph = document.getElementById('nlePlayhead');
  if (ph) ph.style.left = pct + '%';
  const tc = document.getElementById('nleTimecode');
  if (tc) tc.textContent = fmtTc(playheadSec) + ' / ' + fmtTc(dur);
  const fr = document.getElementById('nleFrames');
  if (fr) fr.textContent = Math.round(playheadSec * 30) + 'f';
  const capEl = document.getElementById('nleActiveCap');
  if (capEl) {
    const caps = draftCaptions.length ? draftCaptions : (currentDetail?.captions || []);
    const activeCap = caps.find(c => playheadSec >= Number(c.start || 0) && playheadSec <= Number(c.end || 0));
    capEl.textContent = activeCap ? (activeCap.words || []).map(w => w.word).join(' ') : '—';
  }
}

function seekTo(sec, syncVideo = true) {
  const dur = getTimelineDuration();
  playheadSec = Math.max(0, Math.min(dur, Number(sec || 0)));
  updatePlayheadDom();
  if (syncVideo) {
    const vid = document.getElementById('nleVideo');
    if (vid && Number.isFinite(vid.duration || dur)) {
      try { vid.currentTime = Math.min(playheadSec, vid.duration || dur); } catch {}
    }
  }
}

function toggleNlePlay() {
  const vid = document.getElementById('nleVideo');
  if (!vid) return;
  if (vid.paused) vid.play().catch(() => {});
  else vid.pause();
}

function bindNlePlayer() {
  const vid = document.getElementById('nleVideo');
  const btn = document.getElementById('nlePlayBtn');
  if (!vid) return;
  vid.ontimeupdate = () => {
    if (!isScrubbing) {
      playheadSec = vid.currentTime || 0;
      updatePlayheadDom();
    }
  };
  vid.onplay = () => { if (btn) btn.textContent = '⏸'; };
  vid.onpause = () => { if (btn) btn.textContent = '▶'; };
  updatePlayheadDom();
}

function scrubFromEvent(ev, el) {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
  seekTo(ratio * getTimelineDuration(), true);
}

function startPlayheadScrub(ev) {
  const ruler = document.getElementById('nleRuler') || ev.currentTarget;
  isScrubbing = true;
  scrubFromEvent(ev, ruler);
  const onMove = (e) => scrubFromEvent(e, ruler);
  const onUp = () => {
    isScrubbing = false;
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

function setTimelineZoom(val) {
  timelineZoom = Math.max(1, Math.min(4, Number(val || 1)));
  const canvas = document.getElementById('nleCanvas');
  const lbl = document.getElementById('nleZoomVal');
  if (canvas) canvas.style.width = (timelineZoom * 100) + '%';
  if (lbl) lbl.textContent = timelineZoom.toFixed(1).replace('.0', '') + 'x';
}

function showDragTip(clientX, clientY, text) {
  const tip = document.getElementById('nleDragTip');
  if (!tip) return;
  tip.textContent = text;
  tip.style.left = Math.round(clientX + 10) + 'px';
  tip.style.top = Math.round(clientY - 28) + 'px';
  tip.style.display = 'block';
}

function hideDragTip() {
  const tip = document.getElementById('nleDragTip');
  if (tip) tip.style.display = 'none';
}

function startSceneResize(ev, idx) {
  ev.stopPropagation();
  ev.preventDefault();
  if (!draftScenes[idx] || !draftScenes[idx + 1]) return;
  const track = ev.currentTarget.closest('.timeline-track');
  if (!track) return;
  const handle = ev.currentTarget;
  handle.classList.add('dragging');
  const dur = getTimelineDuration();
  const minT = Number(draftScenes[idx].start) + 0.5;
  const maxT = Number(draftScenes[idx + 1].end) - 0.5;
  if (maxT <= minT) return;

  const updateFromClientX = (clientX, clientY) => {
    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const raw = ratio * dur;
    const clamped = Math.max(minT, Math.min(maxT, Math.round(raw * 20) / 20));
    const tVal = Number(clamped.toFixed(2));
    draftScenes[idx].end = tVal;
    draftScenes[idx + 1].start = tVal;

    const segEls = track.querySelectorAll('.tl-seg');
    const personEls = document.querySelectorAll('.mt-lane .mt-person');
    [idx, idx + 1].forEach((k) => {
      const pct = Math.max(2, ((Number(draftScenes[k].end) - Number(draftScenes[k].start)) / dur) * 100) + '%';
      if (segEls[k]) segEls[k].style.width = pct;
      if (personEls[k]) personEls[k].style.width = pct;
    });
    seekTo(tVal, true);
    if (clientY != null) showDragTip(clientX, clientY, tVal.toFixed(2) + 's');
  };

  const onMove = (e) => updateFromClientX(e.clientX, e.clientY);
  const onUp = () => {
    handle.classList.remove('dragging');
    hideDragTip();
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    scenesDirty = true;
    selectedSceneIdx = idx;
    renderDetail();
    showToast('Limite entre Cena ' + (idx + 1) + ' e Cena ' + (idx + 2) + ' ajustado para ' + draftScenes[idx].end + 's.');
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

function startPunchDrag(ev, idx) {
  ev.stopPropagation();
  ev.preventDefault();
  if (!draftPunchIns[idx]) return;
  const wave = ev.currentTarget.closest('.mt-wave');
  if (!wave) return;
  const marker = ev.currentTarget;
  marker.classList.add('dragging');
  const dur = getTimelineDuration();

  const updateFromClientX = (clientX, clientY) => {
    const rect = wave.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const tVal = Number((Math.round(ratio * dur * 20) / 20).toFixed(2));
    draftPunchIns[idx].at = tVal;
    marker.style.left = ((tVal / dur) * 100) + '%';
    seekTo(tVal, true);
    if (clientY != null) showDragTip(clientX, clientY, 'Zoom ' + tVal.toFixed(2) + 's');
  };

  const onMove = (e) => updateFromClientX(e.clientX, e.clientY);
  const onUp = () => {
    marker.classList.remove('dragging');
    hideDragTip();
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    scenesDirty = true;
    renderDetail();
    showToast('Punch-in movido para ' + draftPunchIns[idx].at + 's.');
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

function addPunchInAtPlayhead() {
  const at = Number(playheadSec.toFixed(2));
  draftPunchIns.push({ at, scale: 1.08, hold: 1.2 });
  draftPunchIns.sort((a, b) => Number(a.at) - Number(b.at));
  scenesDirty = true;
  renderDetail();
  showToast('Punch-in adicionado em ' + at + 's.');
}

function splitSceneAtPlayhead() {
  if (!draftScenes.length) return;
  const t = Number(playheadSec.toFixed(2));
  const idx = draftScenes.findIndex((s) => t >= Number(s.start) + 0.4 && t <= Number(s.end) - 0.4);
  if (idx < 0) {
    showToast('Posicione o cursor vermelho a pelo menos 0,4s das bordas de uma cena para dividir.');
    return;
  }
  const orig = draftScenes[idx];
  const first = { ...orig, end: t };
  const second = { ...JSON.parse(JSON.stringify(orig)), start: t };
  draftScenes.splice(idx, 1, first, second);
  scenesDirty = true;
  selectedSceneIdx = idx + 1;
  renderDetail();
  showToast('Cena ' + (idx + 1) + ' dividida em ' + t + 's. Clique em Salvar e Reconstruir.');
}

window.addEventListener('keydown', (ev) => {
  if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 's') {
    if (!currentSlug || !scenesDirty) return;
    ev.preventDefault();
    saveScenesNow();
    return;
  }
  const tag = (ev.target && ev.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || ev.target?.isContentEditable) return;
  if (!currentSlug) return;
  if (ev.code === 'Space') {
    ev.preventDefault();
    toggleNlePlay();
  } else if (ev.code === 'ArrowLeft') {
    ev.preventDefault();
    seekTo(Math.max(0, playheadSec - 0.25), true);
  } else if (ev.code === 'ArrowRight') {
    ev.preventDefault();
    seekTo(Math.min(getTimelineDuration(), playheadSec + 0.25), true);
  } else if (ev.key === 's' || ev.key === 'S') {
    ev.preventDefault();
    splitSceneAtPlayhead();
  }
});

function setLeftMode(m) {
  leftMode = m;
  renderDetail();
}

function setAiProvider(val) {
  selectedAiProvider = String(val || '');
}

function getChatThread(slug) {
  if (!chatBySlug[slug]) chatBySlug[slug] = [];
  return chatBySlug[slug];
}

async function runQuickCommand(presetText) {
  const input = document.getElementById('nleCmdInput');
  const raw = (presetText ?? input?.value ?? '').trim();
  if (!raw || !currentSlug || busy) return;
  if (!presetText && input) input.value = '';

  const thread = getChatThread(currentSlug);
  thread.push({ role: 'user', text: raw });
  thread.push({ role: 'ai', pending: true, text: 'Interpretando pedido e atualizando composição...' });
  leftMode = 'chat';
  renderDetail();

  setBusy(true, 'IA interpretando comando...');
  try {
    const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/ai-command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: raw,
        playheadSec,
        selectedSceneIdx,
        providerId: selectedAiProvider,
      }),
    });
    setBusy(false);
    thread.pop();
    if (!res.ok) {
      const errMsg = res.error || 'Falha desconhecida.';
      thread.push({ role: 'ai', provider: 'Erro', text: 'Não consegui aplicar: ' + errMsg });
      logText = 'Erro no comando IA: ' + errMsg;
      showToast('Erro ao processar comando.');
      renderDetail();
      return;
    }
    if (typeof res.selectSceneIdx === 'number') selectedSceneIdx = res.selectSceneIdx;
    const prov = res.providerLabel || (res.mode === 'local' ? 'Modo Local' : 'IA');
    thread.push({
      role: 'ai',
      provider: prov,
      text: res.summary,
      updatedScenes: Boolean(res.updatedScenes),
      updatedKeywords: Boolean(res.updatedKeywords),
      pendingActions: res.pendingActions || [],
    });
    logText = '[' + prov + '] ' + res.summary;
    showToast(res.summary);
    await refreshAll();
    if (Array.isArray(res.pendingActions) && res.pendingActions.length) {
      await runAction(res.pendingActions[0]);
    }
  } catch (err) {
    setBusy(false);
    if (thread.length && thread[thread.length - 1].pending) thread.pop();
    thread.push({ role: 'ai', provider: 'Erro', text: 'Erro de comunicação: ' + err.message });
    logText = 'Erro no comando IA: ' + err.message;
    showToast('Erro de comunicação com a IA.');
    renderDetail();
  }
}

async function api(url, opts) {
  const r = await fetch(url, opts);
  return r.json();
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.remove('show'), 3600);
}

function setBusy(isBusy, label = '') {
  busy = isBusy;
  const pill = document.getElementById('runningPill');
  pill.style.display = isBusy ? 'inline-flex' : 'none';
  if (label) document.getElementById('runningText').textContent = label;
  document.querySelectorAll('section.detail button, section.detail select').forEach((el) => { el.disabled = isBusy; });
}

async function openNewModal() {
  newSelectedFile = null;
  setNewMode('recording');
  const lbl = document.getElementById('newFileLabel');
  if (lbl) lbl.textContent = 'Arraste sua gravação aqui ou clique para escolher';
  const sel = document.getElementById('newBrand');
  sel.innerHTML = brands.map(b => \`<option value="\${b.id}">\${b.name}</option>\`).join('');
  document.getElementById('newModal').classList.add('open');
  try {
    editorialData = await api('/api/editorial');
    renderRadarPicker();
  } catch {}
}

function setNewMode(mode) {
  newCreateMode = mode;
  document.getElementById('nmTabRec').classList.toggle('active', mode === 'recording');
  document.getElementById('nmTabScript').classList.toggle('active', mode === 'script');
  document.getElementById('nmTabRadar').classList.toggle('active', mode === 'radar');
  document.getElementById('nmPaneRec').style.display = mode === 'recording' ? 'flex' : 'none';
  document.getElementById('nmPaneScript').style.display = mode === 'script' ? 'flex' : 'none';
  document.getElementById('nmPaneRadar').style.display = mode === 'radar' ? 'flex' : 'none';
}

function renderRadarPicker() {
  const el = document.getElementById('radarPickList');
  if (!el) return;
  const rows = [
    ...(editorialData.scripts || []).map(s => ({ tag: 'ROTEIRO', title: s.title, sub: s.preview, text: s.text })),
    ...(editorialData.radarItems || []).map(r => ({ tag: 'RADAR', title: r.title, sub: r.radar + (r.category ? ' · ' + r.category : ''), text: r.script })),
  ];
  if (!rows.length) { el.innerHTML = '<div class="empty" style="padding:12px">Nenhuma pauta ou roteiro salvo em editorial/.</div>'; return; }
  el.innerHTML = rows.map((row, idx) => \`
    <div class="ed-row" style="justify-content:space-between;cursor:pointer" onclick="pickEditorialSource(\${idx})">
      <div style="overflow:hidden">
        <div style="font-size:12px;font-weight:700;color:var(--gold)">[\${row.tag}] \${escHtml(row.title)}</div>
        <div style="font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">\${escHtml(row.sub)}</div>
      </div>
      <button style="padding:4px 8px;font-size:11px">Usar</button>
    </div>\`).join('');
  window.__editorialRows = rows;
}

function pickEditorialSource(idx) {
  const row = (window.__editorialRows || [])[idx];
  if (!row) return;
  document.getElementById('newScriptText').value = row.text || '';
  const slugEl = document.getElementById('newSlug');
  if (!slugEl.value.trim()) {
    slugEl.value = row.title.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
  }
  setNewMode('script');
  showToast('Roteiro preenchido! Escolha o motor e clique em Criar Projeto.');
}

function pickNewFile(file) {
  if (!file) return;
  newSelectedFile = file;
  document.getElementById('newFileLabel').textContent = 'Selecionado: ' + file.name + ' (' + (file.size / (1024 * 1024)).toFixed(1) + ' MB)';
  const slugEl = document.getElementById('newSlug');
  if (!slugEl.value.trim()) {
    slugEl.value = file.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
}

function handleNewFileDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('dragover');
  if (e.dataTransfer?.files?.[0]) pickNewFile(e.dataTransfer.files[0]);
}

function openDoctorModal() {
  if (!doctorData) return;
  const body = document.getElementById('doctorBody');
  const groups = {};
  doctorData.checks.forEach(c => { (groups[c.group] = groups[c.group] || []).push(c); });
  body.innerHTML = Object.entries(groups).map(([g, items]) => \`
    <div style="border-top:1px solid var(--line);padding-top:8px">
      <div style="font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--gold);margin-bottom:6px">\${g}</div>
      \${items.map(i => \`<div style="display:flex;justify-content:space-between;gap:8px;padding:3px 0">
        <span><b>\${i.name}</b> <span style="color:var(--muted)">\${i.detail}</span></span>
        <span class="pill \${i.status === 'ok' ? 'ok' : i.status === 'erro' ? 'err' : i.status === 'aviso' ? 'warn' : ''}">\${i.status.toUpperCase()}</span>
      </div>\`).join('')}
    </div>\`).join('');
  document.getElementById('doctorModal').classList.add('open');
}

function closeModal(id) { document.getElementById(id).classList.remove('open'); }

async function submitNewProject() {
  const slug = document.getElementById('newSlug').value.trim();
  const brand = document.getElementById('newBrand').value;
  if (!slug) { showToast('Informe o nome (slug) do projeto.'); return; }

  if (newCreateMode === 'script') {
    const scriptText = document.getElementById('newScriptText').value.trim();
    const mode = document.getElementById('newScriptMode').value;
    const voice = document.getElementById('newVoice').value;
    if (!scriptText) { showToast('Escreva ou cole um roteiro.'); return; }
    closeModal('newModal');
    setBusy(true, 'Gerando ' + slug + ' (' + mode + ')...');
    consoleOpen = true;
    const res = await api('/api/new-script', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, scriptText, brand, mode, voice })
    });
    logText = res.ok ? 'Projeto criado via ' + mode + ' (' + (res.sceneCount || '?') + ' cenas, ' + (res.duration || '?') + 's).' : ('Erro: ' + (res.error || 'falha'));
    setBusy(false);
    if (res.ok) {
      currentSlug = slug;
      showToast('Projeto ' + slug + ' gerado a partir do roteiro!');
      await refreshAll();
    } else {
      showToast('Erro: ' + (res.error || 'falha ao gerar'));
      renderDetail();
    }
    return;
  }

  const source = document.getElementById('newSource').value.trim();
  if (!source && !newSelectedFile) { showToast('Selecione ou informe o arquivo da gravação.'); return; }
  closeModal('newModal');
  setBusy(true, (newSelectedFile ? 'Enviando e importando ' : 'Importando ') + slug + '...');
  consoleOpen = true;
  let res;
  if (newSelectedFile) {
    const r = await fetch('/api/new-upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Slug': encodeURIComponent(slug),
        'X-Brand': encodeURIComponent(brand),
        'X-Filename': encodeURIComponent(newSelectedFile.name)
      },
      body: newSelectedFile
    });
    res = await r.json();
  } else {
    res = await api('/api/new', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, source, brand })
    });
  }
  logText = (res.stdout || '') + (res.stderr ? '\\n[stderr]\\n' + res.stderr : '') || (res.error || 'Concluído.');
  setBusy(false);
  if (res.ok) {
    currentSlug = slug;
    showToast('Projeto ' + slug + ' criado e enquadrado.');
    await refreshAll();
  } else {
    showToast('Erro ao criar projeto: ' + (res.error || 'veja o console'));
    renderDetail();
  }
}

async function loadDoctor() {
  doctorData = await api('/api/doctor');
  const el = document.getElementById('doctorBadge');
  el.className = 'pill clickable ' + (doctorData.ok ? 'ok' : 'err');
  el.textContent = doctorData.ok ? 'Doctor: Pronto (' + doctorData.checks.length + ')' : 'Doctor: ' + doctorData.errors + ' erro(s)';
}

async function refreshStudioStatus() {
  try {
    const st = await api('/api/studio-status');
    studioUp = Boolean(st.running);
  } catch {
    studioUp = false;
  }
}

async function refreshAll() {
  [projects, brands, sharedLibrary] = await Promise.all([api('/api/projects'), api('/api/brands'), api('/api/library')]);
  await refreshStudioStatus();
  renderFilters();
  renderSidebar();
  if (!currentSlug && projects.length) currentSlug = projects[0].slug;
  if (currentSlug) await selectProject(currentSlug);
}

function toggleSidebar() {
  const m = document.getElementById('mainLayout');
  if (m) m.classList.toggle('sidebar-collapsed');
}

function setBrandFilter(val) {
  activeBrandFilter = val || 'all';
  renderFilters();
  renderSidebar();
}

function setGroupBy(val) {
  sidebarGroupBy = val || 'category';
  renderSidebar();
}

function renderFilters() {
  const brandSel = document.getElementById('brandFilterSel');
  if (brandSel) {
    const brandCounts = new Map();
    for (const p of projects) brandCounts.set(p.brand, (brandCounts.get(p.brand) || 0) + 1);
    const knownIds = new Set(brands.map(b => b.id));
    const extraBrands = [...brandCounts.keys()].filter(id => !knownIds.has(id)).map(id => ({ id, name: id }));
    const allBrands = [...brands, ...extraBrands];
    brandSel.innerHTML = \`<option value="all">Marcas (\${projects.length})</option>\` +
      allBrands.map(b => {
        const cnt = brandCounts.get(b.id) || 0;
        return \`<option value="\${escHtml(b.id)}" \${activeBrandFilter === b.id ? 'selected' : ''}>\${escHtml(b.id)} (\${cnt})</option>\`;
      }).join('');
  }
  const grpSel = document.getElementById('groupBySel');
  if (grpSel) grpSel.value = sidebarGroupBy;

  const chips = [
    { id: 'all', label: 'Todos' },
    { id: 'mp4', label: 'MP4' },
    { id: 'warn', label: 'Atenção' },
    { id: 'pending', label: 'Sync' },
  ];
  document.getElementById('filterChips').innerHTML = chips.map(c =>
    \`<button type="button" class="sb-seg-btn \${activeFilter === c.id ? 'active' : ''}" onclick="setFilter('\${c.id}')">\${c.label}</button>\`
  ).join('');
}

function setFilter(f) { activeFilter = f; renderFilters(); renderSidebar(); }

function classifyProjectGroup(p) {
  const slug = String(p.slug || '').toLowerCase();
  if (slug.startsWith('demo-') || slug.startsWith('teste-')) return 'demos';
  if (slug.startsWith('rea-') || Number(p.sceneCount || 0) === 0) return 'drafts';
  return 'production';
}

function renderProjectItem(p, showBrand) {
  const dotCls = p.qaPass === true ? 'ok' : p.qaPass === false ? 'warn' : '';
  const dotTitle = p.qaPass === true ? 'QA aprovado' : p.qaPass === false ? 'QA com atenção' : 'Rascunho sem QA';
  const metaParts = [p.duration.toFixed(1) + 's', p.sceneCount + ' cenas'];
  if (showBrand && p.brand) metaParts.push(p.brand);
  return \`
    <div class="proj-card \${p.slug === currentSlug ? 'active' : ''}" style="--accent:\${p.accent || '#38bdf8'}" onclick="selectProject('\${escHtml(p.slug)}')">
      <div class="proj-title">
        <span class="proj-dot \${dotCls}" title="\${dotTitle}"></span>
        <span class="proj-name" title="\${escHtml(p.slug)}">\${escHtml(p.slug)}</span>
      </div>
      <div class="proj-meta">
        <span class="proj-meta-left">\${escHtml(metaParts.join(' · '))}</span>
        <span class="proj-badges">
          \${p.exportsCount ? '<span class="micro-tag mp4">MP4</span>' : ''}
          \${p.studioPendingEdits ? '<span class="micro-tag sync">SYNC</span>' : ''}
        </span>
      </div>
    </div>\`;
}

function renderSidebar() {
  const q = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
  const filtered = projects.filter(p => {
    if (q && !p.slug.toLowerCase().includes(q) && !p.brand.toLowerCase().includes(q)) return false;
    if (activeBrandFilter !== 'all' && p.brand !== activeBrandFilter) return false;
    if (activeFilter === 'pending') return p.studioPendingEdits;
    if (activeFilter === 'warn') return p.qaPass === false;
    if (activeFilter === 'mp4') return Number(p.exportsCount || 0) > 0;
    return true;
  });
  const el = document.getElementById('projectList');
  if (!filtered.length) { el.innerHTML = '<div class="empty" style="padding:18px 10px">Nenhum projeto corresponde ao filtro.</div>'; return; }

  const showBrand = activeBrandFilter === 'all' && sidebarGroupBy !== 'brand';
  if (sidebarGroupBy === 'flat') {
    el.innerHTML = filtered.map(p => renderProjectItem(p, showBrand)).join('');
    return;
  }

  let groups = [];
  if (sidebarGroupBy === 'brand') {
    const byBrand = new Map();
    for (const p of filtered) {
      const k = p.brand || 'sem-marca';
      if (!byBrand.has(k)) byBrand.set(k, []);
      byBrand.get(k).push(p);
    }
    groups = [...byBrand.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .map(([k, items]) => ({ id: 'b:' + k, title: k, items, openByDefault: true }));
  } else {
    const prod = filtered.filter(p => classifyProjectGroup(p) === 'production');
    const drafts = filtered.filter(p => classifyProjectGroup(p) === 'drafts');
    const demos = filtered.filter(p => classifyProjectGroup(p) === 'demos');
    groups = [
      { id: 'production', title: 'Em Produção', items: prod, openByDefault: true },
      { id: 'drafts', title: 'Referências & Sem Cenas', items: drafts, openByDefault: Boolean(q) || drafts.some(p => p.slug === currentSlug) },
      { id: 'demos', title: 'Demos & Testes', items: demos, openByDefault: Boolean(q) || demos.some(p => p.slug === currentSlug) },
    ].filter(g => g.items.length > 0);
  }

  el.innerHTML = groups.map(g => \`
    <details class="proj-group" \${g.openByDefault ? 'open' : ''}>
      <summary>
        <span>\${escHtml(g.title)}</span>
        <span class="proj-group-cnt">\${g.items.length}</span>
      </summary>
      <div class="proj-group-items">\${g.items.map(p => renderProjectItem(p, showBrand)).join('')}</div>
    </details>\`).join('');
}

async function selectProject(slug) {
  currentSlug = slug;
  selectedExport = null;
  renderSidebar();
  currentDetail = await api('/api/project/' + encodeURIComponent(slug));
  const mp4s = (currentDetail?.exports || []).filter(f => f.endsWith('.mp4'));
  selectedExport = mp4s[0] || null;
  draftScenes = JSON.parse(JSON.stringify(currentDetail?.video?.scenes || []));
  draftPunchIns = JSON.parse(JSON.stringify(currentDetail?.video?.punchIns || []));
  selectedSceneIdx = Math.min(selectedSceneIdx, Math.max(0, draftScenes.length - 1));
  scenesDirty = false;
  draftCaptions = JSON.parse(JSON.stringify(currentDetail?.captions || []));
  draftCapStyle = JSON.parse(JSON.stringify(currentDetail?.video?.captionStyle || { variant: 'boxed', maxWords: 3, maxChars: 24, fontSize: 48, uppercase: false, keywords: [] }));
  captionsDirty = false;
  renderDetail();
}

async function runAction(action, extra = {}) {
  if (!currentSlug || busy) return;
  if (action === 'approve-plan') {
    const res = await api('/api/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: currentSlug, action })
    });
    logText = res.stdout || 'Plano aprovado.';
    showToast('Plano marcado como aprovado.');
    await refreshAll();
    return;
  }

  setBusy(true, action + ' em ' + currentSlug + '...');
  consoleOpen = true;
  jobProgress = 8;
  logText = '[' + action + '] iniciando em ' + currentSlug + '...\\n';
  renderDetail();

  const jobRes = await api('/api/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug: currentSlug, action, ...extra })
  });
  if (!jobRes.ok || !jobRes.jobId) {
    setBusy(false);
    logText += 'Erro ao iniciar tarefa: ' + (jobRes.error || 'falha');
    showToast('Erro ao iniciar "' + action + '".');
    renderDetail();
    return;
  }

  await new Promise((resolve) => {
    const es = new EventSource('/api/jobs/' + encodeURIComponent(jobRes.jobId) + '/stream');
    es.addEventListener('log', (ev) => {
      const data = JSON.parse(ev.data);
      logText += data.text;
      if (typeof data.progress === 'number') jobProgress = data.progress;
      const cEl = document.getElementById('consoleOut');
      if (cEl) {
        cEl.textContent = logText;
        cEl.scrollTop = cEl.scrollHeight;
      }
      const pEl = document.getElementById('jobProgFill');
      if (pEl) pEl.style.width = jobProgress + '%';
    });
    es.addEventListener('progress', (ev) => {
      const data = JSON.parse(ev.data);
      jobProgress = data.progress;
      const pEl = document.getElementById('jobProgFill');
      if (pEl) pEl.style.width = jobProgress + '%';
    });
    es.addEventListener('done', async (ev) => {
      es.close();
      const data = JSON.parse(ev.data);
      jobProgress = data.ok ? 100 : jobProgress;
      setBusy(false);
      if (action === 'preview' && data.ok) playerMode = 'studio';
      showToast(data.ok ? 'Ação "' + action + '" concluída.' : 'Falha em "' + action + '" (veja o console).');
      await refreshAll();
      resolve();
    });
    es.onerror = () => {
      es.close();
      setBusy(false);
      resolve();
    };
  });
}

function setTab(t) { leftMode = 'inspector'; activeTab = t; renderDetail(); }
function pickExport(f) { selectedExport = f; renderDetail(); }
function selectScene(i) {
  selectedSceneIdx = i;
  activeTab = 'scenes';
  const sc = draftScenes[i];
  if (sc && sc.start != null) playheadSec = Number(sc.start);
  renderDetail();
  if (sc && sc.start != null) seekTo(Number(sc.start), true);
}

function escHtml(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

const SCENE_TYPES = ['hook','statement','list','flow','swap','paths','cta','stat','chart','tree','media','person-kinetic','broll-full','pip-demo','floating-overlay','stage-3d','stage-3d-full','cutout-layer','virtual-studio-3d'];
const SCENE_LABELS = {
  hook:'Hook', statement:'Frase', list:'Lista', flow:'Fluxo', swap:'Troca', paths:'Caminhos',
  cta:'CTA', stat:'Número', chart:'Gráfico', tree:'Árvore', media:'Mídia',
  'person-kinetic':'Texto + Pessoa', 'broll-full':'B-Roll', 'pip-demo':'PiP Demo',
  'floating-overlay':'Cartão', 'stage-3d':'Palco 3D', 'stage-3d-full':'3D Cheio',
  'cutout-layer':'Recorte + Fundo', 'virtual-studio-3d':'Estúdio 3D'
};
const CUTOUT_TYPES = new Set(['virtual-studio-3d', 'cutout-layer']);

function getSceneScenario(type) {
  if (type === 'virtual-studio-3d') return 'vstudio';
  if (type === 'cutout-layer') return 'cutout';
  if (type === 'broll-full' || type === 'stage-3d-full') return 'broll';
  if (type === 'person-kinetic' || type === 'floating-overlay') return 'fullcam';
  return 'split';
}

function changeSceneScenario(scenario) {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur) return;
  const map = {
    split: 'statement',
    fullcam: 'person-kinetic',
    vstudio: 'virtual-studio-3d',
    cutout: 'cutout-layer',
    broll: 'broll-full',
  };
  const nextType = map[scenario] || 'statement';
  if (cur.type === nextType) return;
  changeSceneType(nextType);
}

function makeDefaultScene(type, start, end) {
  const s = Number(start.toFixed(2)), e = Number(end.toFixed(2)), mid = Number(((s + e) / 2).toFixed(2));
  if (type === 'hook' || type === 'person-kinetic') return { type, start: s, end: e, eyebrow: 'DESTAQUE', lines: [{ text: 'Nova linha', at: Number((s + 0.2).toFixed(2)), accent: true }] };
  if (type === 'cta') return { type, start: s, end: e, eyebrow: 'CHAMADA', lines: [{ text: 'Próximo passo', at: Number((s + 0.2).toFixed(2)), accent: true }], button: { text: 'SAIBA MAIS', at: mid } };
  if (type === 'list') return { type, start: s, end: e, eyebrow: 'PONTOS', dimPrevious: true, items: [{ text: 'Item 1', at: Number((s + 0.2).toFixed(2)) }, { text: 'Item 2', at: mid }] };
  if (type === 'flow') return { type, start: s, end: e, eyebrow: 'ETAPAS', nodes: [{ text: 'Etapa 1', at: Number((s + 0.2).toFixed(2)) }, { text: 'Etapa 2', at: mid, accent: true }] };
  if (type === 'swap') return { type, start: s, end: e, eyebrow: 'TROCA', from: { text: 'Antes', at: Number((s + 0.2).toFixed(2)) }, to: { text: 'Depois', at: mid } };
  if (type === 'broll-full' || type === 'pip-demo' || type === 'media') return { type, start: s, end: e, src: '', label: 'Nova mídia' };
  if (type === 'stage-3d' || type === 'stage-3d-full') return { type, start: s, end: e, eyebrow: '3D', title: 'Palco em perspectiva', cameraPath: 'showcase', cards: [{ src: '', label: 'Card 1' }] };
  if (type === 'cutout-layer') return { type, start: s, end: e, eyebrow: 'CAMADAS', src: '', alphaFormat: 'packed', backLines: [{ text: 'DESTAQUE', at: 0.2, accent: true }] };
  if (type === 'virtual-studio-3d') return { type, start: s, end: e, eyebrow: 'ESTÚDIO 3D', src: 'assets/cutout-packed.mp4', alphaFormat: 'packed', dissolveAt: 0.3, dissolveDuration: 1.4, illuminateAt: 1.2, backLines: [{ text: 'CONTEÚDO 2.0', at: 1.4, accent: true }] };
  return { type, start: s, end: e, eyebrow: 'IDEIA', text: 'Novo texto da cena.', at: Number((s + 0.2).toFixed(2)) };
}

function addScene() {
  const dur = Number(currentDetail?.video?.duration || 20);
  const last = draftScenes[draftScenes.length - 1];
  const s = last ? Math.min(dur - 0.5, Number(last.end)) : 0;
  const e = Math.min(dur, s + 3);
  if (e <= s) { showToast('Não há espaço livre no final; ajuste a cena anterior.'); return; }
  draftScenes.push(makeDefaultScene('statement', s, e));
  selectedSceneIdx = draftScenes.length - 1;
  scenesDirty = true;
  renderDetail();
}

function duplicateScene() {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur) return;
  const copy = JSON.parse(JSON.stringify(cur));
  const dur = Number(currentDetail?.video?.duration || 20);
  const span = Math.max(0.5, Number(cur.end) - Number(cur.start));
  const nextStart = Number(cur.end);
  if (nextStart >= dur) { showToast('Sem tempo restante após esta cena.'); return; }
  copy.start = Number(nextStart.toFixed(2));
  copy.end = Number(Math.min(dur, nextStart + span).toFixed(2));
  draftScenes.splice(selectedSceneIdx + 1, 0, copy);
  selectedSceneIdx += 1;
  scenesDirty = true;
  renderDetail();
}

function moveScene(delta) {
  const ni = selectedSceneIdx + delta;
  if (ni < 0 || ni >= draftScenes.length) return;
  const a = draftScenes[selectedSceneIdx], b = draftScenes[ni];
  const aSpan = a.end - a.start, bSpan = b.end - b.start;
  const baseStart = Math.min(a.start, b.start);
  const first = delta > 0 ? b : a, second = delta > 0 ? a : b;
  const fSpan = delta > 0 ? bSpan : aSpan, sSpan = delta > 0 ? aSpan : bSpan;
  first.start = Number(baseStart.toFixed(2));
  first.end = Number((baseStart + fSpan).toFixed(2));
  second.start = first.end;
  second.end = Number((first.end + sSpan).toFixed(2));
  draftScenes[Math.min(selectedSceneIdx, ni)] = first;
  draftScenes[Math.max(selectedSceneIdx, ni)] = second;
  selectedSceneIdx = ni;
  scenesDirty = true;
  renderDetail();
}

function deleteScene() {
  if (draftScenes.length <= 1) { showToast('O vídeo precisa ter pelo menos 1 cena.'); return; }
  draftScenes.splice(selectedSceneIdx, 1);
  selectedSceneIdx = Math.max(0, Math.min(selectedSceneIdx, draftScenes.length - 1));
  scenesDirty = true;
  renderDetail();
}

function changeSceneType(newType) {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur) return;
  const fresh = makeDefaultScene(newType, Number(cur.start), Number(cur.end));
  if (cur.eyebrow) fresh.eyebrow = cur.eyebrow;
  draftScenes[selectedSceneIdx] = fresh;
  scenesDirty = true;
  renderDetail();
}

function updateSceneField(field, val, isNum = false) {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur) return;
  cur[field] = isNum ? Number(val) : val;
  scenesDirty = true;
}

function updateNestedItem(arrKey, idx, prop, val, isNum = false) {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur || !Array.isArray(cur[arrKey])) return;
  cur[arrKey][idx][prop] = isNum ? Number(val) : val;
  scenesDirty = true;
}

function addNestedItem(arrKey) {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur) return;
  cur[arrKey] = cur[arrKey] || [];
  const t = Number(((Number(cur.start) + Number(cur.end)) / 2).toFixed(2));
  if (arrKey === 'cards') cur[arrKey].push({ src: '', label: 'Novo card' });
  else if (arrKey === 'marks') cur[arrKey].push({ text: '', at: t });
  else cur[arrKey].push({ text: 'Novo item', at: t });
  scenesDirty = true;
  renderDetail();
}

function removeNestedItem(arrKey, idx) {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur || !Array.isArray(cur[arrKey])) return;
  cur[arrKey].splice(idx, 1);
  scenesDirty = true;
  renderDetail();
}

function addPunchIn() {
  const cur = draftScenes[selectedSceneIdx];
  const t = cur ? Number(((Number(cur.start) + Number(cur.end)) / 2).toFixed(2)) : 1.5;
  draftPunchIns.push({ at: t, scale: 1.09, hold: 1.5 });
  scenesDirty = true;
  renderDetail();
}

function removePunchIn(idx) {
  draftPunchIns.splice(idx, 1);
  scenesDirty = true;
  renderDetail();
}

async function saveScenesNow() {
  if (!currentSlug || busy) return;
  setBusy(true, 'Salvando cenas e reconstruindo...');
  consoleOpen = true;
  const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/scenes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenes: draftScenes, punchIns: draftPunchIns, rebuild: true })
  });
  setBusy(false);
  if (res.ok) {
    scenesDirty = false;
    logText = 'Cenas salvas e reconstruídas (' + res.sceneCount + ' cenas). QA: ' + (res.qaResult?.pass ? 'APROVADO' : 'ATENÇÃO');
    showToast('Cenas salvas e HTML reconstruído!');
    await refreshAll();
  } else {
    logText = 'Erro ao salvar cenas: ' + (res.error || 'verifique os tempos.');
    showToast('Erro: ' + (res.error || 'falha ao salvar cenas'));
    renderDetail();
  }
}

function toggleKeyword(rawWord) {
  const clean = String(rawWord || '').replace(/[.,!?;:]+$/g, '').trim();
  if (!clean) return;
  const kws = draftCapStyle.keywords || [];
  const idx = kws.findIndex(k => k.toLowerCase() === clean.toLowerCase());
  if (idx >= 0) kws.splice(idx, 1);
  else kws.push(clean);
  draftCapStyle.keywords = kws;
  captionsDirty = true;
  renderDetail();
}

function editCaptionWord(gIdx, wIdx) {
  const cur = draftCaptions[gIdx]?.words?.[wIdx];
  if (!cur) return;
  const next = window.prompt('Corrigir palavra da legenda:', cur.word);
  if (next !== null && next.trim()) {
    cur.word = next.trim();
    captionsDirty = true;
    renderDetail();
  }
}

async function saveCaptionsNow() {
  if (!currentSlug || busy) return;
  setBusy(true, 'Salvando legendas e reconstruindo...');
  consoleOpen = true;
  const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/captions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ captions: draftCaptions, captionStyle: draftCapStyle, rebuild: true })
  });
  setBusy(false);
  if (res.ok) {
    captionsDirty = false;
    logText = 'Legendas salvas (' + res.captionGroups + ' grupos, ' + res.keywords + ' palavras-chave) e reconstruídas.';
    showToast('Legendas atualizadas e aplicadas no vídeo!');
    await refreshAll();
  } else {
    logText = 'Erro ao salvar legendas: ' + (res.error || 'falha desconhecida.');
    showToast('Erro ao salvar legendas.');
    renderDetail();
  }
}

function assetSelectHtml(currentVal, onChangeExpr) {
  const assets = currentDetail?.assets || [];
  const opts = ['<option value="">(selecione um arquivo de assets/)</option>', ...assets.map(a =>
    \`<option value="\${escHtml(a)}" \${a === currentVal ? 'selected' : ''}>\${escHtml(a)}</option>\`
  )];
  if (currentVal && !assets.includes(currentVal)) {
    opts.push(\`<option value="\${escHtml(currentVal)}" selected>\${escHtml(currentVal)}</option>\`);
  }
  return \`<select onchange="\${onChangeExpr}">\${opts.join('')}</select>\`;
}

function renderSceneEditor() {
  if (!draftScenes.length) {
    return \`<div class="ed-wrap"><div class="empty" style="padding:18px">Nenhuma cena no projeto. Clique abaixo para criar ou rascunhar.<br><br><button class="primary" onclick="addScene()">+ Nova Cena</button></div></div>\`;
  }
  const s = draftScenes[selectedSceneIdx] || draftScenes[0];
  const typeOpts = SCENE_TYPES.map(t => \`<option value="\${t}" \${t === s.type ? 'selected' : ''}>\${SCENE_LABELS[t] || t} (\${t})</option>\`).join('');
  const curScenario = getSceneScenario(s.type);
  const scenarioOpts = [
    { id: 'split', label: 'Câmera Original (Tela Dividida)' },
    { id: 'fullcam', label: 'Câmera Original (Tela Cheia + Texto)' },
    { id: 'vstudio', label: 'Trocar Fundo: Estúdio 3D Virtual' },
    { id: 'cutout', label: 'Trocar Fundo: Vídeo / Imagem + Texto Atrás' },
    { id: 'broll', label: 'B-Roll / Palco 3D (Sem Apresentador)' },
  ].map(o => \`<option value="\${o.id}" \${o.id === curScenario ? 'selected' : ''}>\${o.label}</option>\`).join('');
  const hasCutoutFile = (currentDetail?.assets || []).includes('assets/cutout-packed.mp4') || Boolean(currentDetail?.video?.cutout);
  const cutoutWarnHtml = CUTOUT_TYPES.has(s.type) && !hasCutoutFile
    ? \`<div class="cutout-warn"><span>Esta cena usa pessoa recortada, mas <b>cutout-packed.mp4</b> ainda não foi gerado.</span><button class="primary" onclick="runAction('cutout-auto')">Gerar Recorte IA agora</button></div>\`
    : '';

  let specificHtml = '';
  if (['hook', 'cta', 'person-kinetic'].includes(s.type)) {
    const lines = s.lines || [];
    specificHtml += \`<div class="field"><label>Linhas de texto sincronizadas</label>\` + lines.map((l, idx) => \`
      <div class="ed-row">
        <input type="text" value="\${escHtml(l.text)}" oninput="updateNestedItem('lines',\${idx},'text',this.value)" placeholder="Texto">
        <input type="number" step="0.05" style="max-width:85px" value="\${l.at ?? s.start}" oninput="updateNestedItem('lines',\${idx},'at',this.value,true)" title="Tempo (s)">
        <label style="font-size:11.5px;display:flex;align-items:center;gap:4px"><input type="checkbox" \${l.accent ? 'checked' : ''} onchange="updateNestedItem('lines',\${idx},'accent',this.checked)"> Destaque</label>
        <button class="ghost" onclick="removeNestedItem('lines',\${idx})">✕</button>
      </div>\`).join('') + \`<button onclick="addNestedItem('lines')" style="width:fit-content">+ Linha</button></div>\`;
    if (s.type === 'cta') {
      specificHtml += \`<div class="ed-row"><label style="font-size:12px">Botão CTA:</label><input type="text" value="\${escHtml(s.button?.text || '')}" oninput="draftScenes[selectedSceneIdx].button=draftScenes[selectedSceneIdx].button||{};draftScenes[selectedSceneIdx].button.text=this.value;scenesDirty=true"><input type="number" step="0.05" style="max-width:85px" value="\${s.button?.at ?? s.end}" oninput="draftScenes[selectedSceneIdx].button=draftScenes[selectedSceneIdx].button||{};draftScenes[selectedSceneIdx].button.at=Number(this.value);scenesDirty=true"></div>\`;
    }
  } else if (s.type === 'statement') {
    specificHtml += \`<div class="field"><label>Frase principal</label><input type="text" value="\${escHtml(s.text || '')}" oninput="updateSceneField('text',this.value)"></div>
      <div class="ed-grid"><div class="field"><label>Entrada (s)</label><input type="number" step="0.05" value="\${s.at ?? s.start}" oninput="updateSceneField('at',this.value,true)"></div>
      <div class="field"><label>Nota de rodapé</label><input type="text" value="\${escHtml(s.note || '')}" oninput="updateSceneField('note',this.value)"></div></div>\`;
  } else if (s.type === 'list') {
    specificHtml += \`<div class="field"><label>Itens da lista</label>\` + (s.items || []).map((it, idx) => \`
      <div class="ed-row">
        <input type="text" value="\${escHtml(it.text)}" oninput="updateNestedItem('items',\${idx},'text',this.value)">
        <input type="number" step="0.05" style="max-width:85px" value="\${it.at ?? s.start}" oninput="updateNestedItem('items',\${idx},'at',this.value,true)">
        <button class="ghost" onclick="removeNestedItem('items',\${idx})">✕</button>
      </div>\`).join('') + \`<button onclick="addNestedItem('items')" style="width:fit-content">+ Item</button></div>\`;
  } else if (s.type === 'flow') {
    specificHtml += \`<div class="field"><label>Etapas do fluxo</label>\` + (s.nodes || []).map((it, idx) => \`
      <div class="ed-row">
        <input type="text" value="\${escHtml(it.text)}" oninput="updateNestedItem('nodes',\${idx},'text',this.value)">
        <input type="number" step="0.05" style="max-width:85px" value="\${it.at ?? s.start}" oninput="updateNestedItem('nodes',\${idx},'at',this.value,true)">
        <label style="font-size:11.5px;display:flex;align-items:center;gap:4px"><input type="checkbox" \${it.accent ? 'checked' : ''} onchange="updateNestedItem('nodes',\${idx},'accent',this.checked)"> Destaque</label>
        <button class="ghost" onclick="removeNestedItem('nodes',\${idx})">✕</button>
      </div>\`).join('') + \`<button onclick="addNestedItem('nodes')" style="width:fit-content">+ Etapa</button></div>\`;
  } else if (s.type === 'swap') {
    specificHtml += \`<div class="ed-row"><label style="font-size:12px">De:</label><input type="text" value="\${escHtml(s.from?.text || '')}" oninput="draftScenes[selectedSceneIdx].from=draftScenes[selectedSceneIdx].from||{};draftScenes[selectedSceneIdx].from.text=this.value;scenesDirty=true"><input type="number" step="0.05" style="max-width:85px" value="\${s.from?.at ?? s.start}" oninput="draftScenes[selectedSceneIdx].from.at=Number(this.value);scenesDirty=true"></div>
      <div class="ed-row"><label style="font-size:12px">Para:</label><input type="text" value="\${escHtml(s.to?.text || '')}" oninput="draftScenes[selectedSceneIdx].to=draftScenes[selectedSceneIdx].to||{};draftScenes[selectedSceneIdx].to.text=this.value;scenesDirty=true"><input type="number" step="0.05" style="max-width:85px" value="\${s.to?.at ?? s.start}" oninput="draftScenes[selectedSceneIdx].to.at=Number(this.value);scenesDirty=true"></div>\`;
  } else if (['broll-full', 'pip-demo', 'media'].includes(s.type)) {
    specificHtml += \`<div class="field"><label>Arquivo de mídia (assets/)</label>\${assetSelectHtml(s.src || '', "updateSceneField('src',this.value)")}</div>
      <div class="ed-grid"><div class="field"><label>Rótulo / Legenda</label><input type="text" value="\${escHtml(s.label ?? s.caption ?? '')}" oninput="updateSceneField('\${s.type==='broll-full'?'label':'caption'}',this.value)"></div>
      <div class="field"><label>Zoom</label><input type="number" step="0.02" value="\${s.zoom ?? 1.09}" oninput="updateSceneField('zoom',this.value,true)"></div></div>\`;
  } else if (s.type === 'stage-3d' || s.type === 'stage-3d-full') {
    specificHtml += \`<div class="ed-grid"><div class="field"><label>Título do palco 3D</label><input type="text" value="\${escHtml(s.title || '')}" oninput="updateSceneField('title',this.value)"></div>
      <div class="field"><label>Movimento de câmera</label><select onchange="updateSceneField('cameraPath',this.value)"><option value="showcase" \${s.cameraPath==='showcase'?'selected':''}>showcase</option><option value="orbit" \${s.cameraPath==='orbit'?'selected':''}>orbit</option><option value="dolly" \${s.cameraPath==='dolly'?'selected':''}>dolly</option></select></div></div>
      <div class="field"><label>Cards 3D</label>\` + (s.cards || []).map((c, idx) => \`
      <div class="ed-row">
        \${assetSelectHtml(c.src || '', \`updateNestedItem('cards',\${idx},'src',this.value)\`)}
        <input type="text" value="\${escHtml(c.label || '')}" oninput="updateNestedItem('cards',\${idx},'label',this.value)" placeholder="Rótulo">
        <button class="ghost" onclick="removeNestedItem('cards',\${idx})">✕</button>
      </div>\`).join('') + \`<button onclick="addNestedItem('cards')" style="width:fit-content">+ Card 3D</button></div>\`;
  } else if (s.type === 'cutout-layer') {
    specificHtml += \`<div class="ed-grid"><div class="field"><label>Vídeo de recorte (packed/webm)</label>\${assetSelectHtml(s.src || '', "updateSceneField('src',this.value)")}</div>
      <div class="field"><label>Fundo (imagem ou vídeo)</label>\${assetSelectHtml(s.bgSrc || '', "updateSceneField('bgSrc',this.value)")}</div></div>\`;
  } else if (s.type === 'virtual-studio-3d') {
    specificHtml += \`<div class="ed-grid"><div class="field"><label>Vídeo recortado (cutout-packed.mp4)</label>\${assetSelectHtml(s.src || '', "updateSceneField('src',this.value)")}</div>
      <div class="field"><label>Dissolver em (s)</label><input type="number" step="0.1" value="\${s.dissolveAt ?? 0.3}" oninput="updateSceneField('dissolveAt',this.value,true)"></div>
      <div class="field"><label>Iluminar em (s)</label><input type="number" step="0.1" value="\${s.illuminateAt ?? 1.2}" oninput="updateSceneField('illuminateAt',this.value,true)"></div></div>\`;
  } else {
    specificHtml += \`<p style="font-size:12px;color:var(--muted);margin:0">Cena avançada do tipo <b>\${s.type}</b>: ajuste os parâmetros específicos diretamente em video.json se precisar de campos extras.</p>\`;
  }

  const punchHtml = \`<div style="border-top:1px solid var(--line);padding-top:10px;display:flex;flex-direction:column;gap:6px">
    <div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:12px;font-weight:700;color:var(--muted)">PUNCH-INS NA GRAVAÇÃO (\${draftPunchIns.length})</span><button onclick="addPunchIn()" style="padding:4px 9px;font-size:11.5px">+ Punch-in</button></div>
    \${draftPunchIns.map((p, idx) => \`<div class="ed-row" style="padding:5px 8px">
      <span style="font-size:11.5px;color:var(--muted)">Em (s):</span><input type="number" step="0.1" style="max-width:75px" value="\${p.at}" oninput="draftPunchIns[\${idx}].at=Number(this.value);scenesDirty=true">
      <span style="font-size:11.5px;color:var(--muted)">Zoom:</span><input type="number" step="0.01" style="max-width:75px" value="\${p.scale ?? 1.08}" oninput="draftPunchIns[\${idx}].scale=Number(this.value);scenesDirty=true">
      <span style="font-size:11.5px;color:var(--muted)">Hold (s):</span><input type="number" step="0.1" style="max-width:75px" value="\${p.hold ?? 1.5}" oninput="draftPunchIns[\${idx}].hold=this.value===''?null:Number(this.value);scenesDirty=true">
      <button class="ghost" onclick="removePunchIn(\${idx})">✕</button>
    </div>\`).join('')}
  </div>\`;

  return \`<div class="ed-wrap">
    <div class="ed-toolbar">
      <div class="btn-row">
        <span class="pill">Cena \${selectedSceneIdx + 1} de \${draftScenes.length}</span>
        <button onclick="addScene()">+ Nova</button>
        <button onclick="duplicateScene()">Duplicar</button>
        <button onclick="moveScene(-1)">↑</button>
        <button onclick="moveScene(1)">↓</button>
        <button class="ghost" onclick="deleteScene()">Excluir</button>
      </div>
      <button class="primary" onclick="saveScenesNow()">\${scenesDirty ? 'Salvar e Reconstruir *' : 'Salvar e Reconstruir'}</button>
    </div>
    \${cutoutWarnHtml}
    <div class="ed-grid">
      <div class="field"><label>Cenário / Modo Visual</label><select onchange="changeSceneScenario(this.value)">\${scenarioOpts}</select></div>
      <div class="field"><label>Subtipo Técnico</label><select onchange="changeSceneType(this.value)">\${typeOpts}</select></div>
      <div class="field"><label>Início (s)</label><input type="number" step="0.05" value="\${s.start}" oninput="updateSceneField('start',this.value,true)"></div>
      <div class="field"><label>Fim (s)</label><input type="number" step="0.05" value="\${s.end}" oninput="updateSceneField('end',this.value,true)"></div>
      <div class="field"><label>Eyebrow / Rótulo</label><input type="text" value="\${escHtml(s.eyebrow || '')}" oninput="updateSceneField('eyebrow',this.value)"></div>
    </div>
    \${specificHtml}
    \${punchHtml}
  </div>\`;
}

function renderCaptionEditor() {
  const kws = new Set((draftCapStyle.keywords || []).map(k => k.toLowerCase()));
  const styleBar = \`<div class="ed-toolbar">
    <div class="btn-row">
      <select onchange="draftCapStyle.variant=this.value;captionsDirty=true">
        <option value="boxed" \${draftCapStyle.variant!=='clean'?'selected':''}>Estilo: Caixa Editorial</option>
        <option value="clean" \${draftCapStyle.variant==='clean'?'selected':''}>Estilo: Cinema Limpa</option>
      </select>
      <input type="number" style="width:74px" value="\${draftCapStyle.fontSize || 48}" title="Tamanho da fonte" oninput="draftCapStyle.fontSize=Number(this.value);captionsDirty=true">
      <label style="font-size:12px;display:flex;align-items:center;gap:4px"><input type="checkbox" \${draftCapStyle.uppercase?'checked':''} onchange="draftCapStyle.uppercase=this.checked;captionsDirty=true"> CAIXA ALTA</label>
    </div>
    <button class="primary" onclick="saveCaptionsNow()">\${captionsDirty ? 'Salvar Legendas *' : 'Salvar Legendas'}</button>
  </div>\`;

  if (!draftCaptions.length) {
    return \`<div class="ed-wrap">\${styleBar}<div class="empty" style="padding:18px">Nenhuma legenda encontrada. Rode <b>Transcrever</b> primeiro.</div></div>\`;
  }

  const groupsHtml = draftCaptions.map((g, gi) => {
    const startT = g.words?.[0]?.start ?? 0;
    const wordsHtml = (g.words || []).map((w, wi) => {
      const clean = String(w.word || '').replace(/[.,!?;:]+$/g, '').toLowerCase();
      const isKw = kws.has(clean);
      return \`<span class="w-chip \${isKw ? 'kw' : ''}" onclick="toggleKeyword('\${escHtml(w.word)}')" title="Clique para destacar em dourado | ✎ para editar">
        <span>\${escHtml(w.word)}</span>
        <span class="w-edit" onclick="event.stopPropagation();editCaptionWord(\${gi},\${wi})">✎</span>
      </span>\`;
    }).join('');
    return \`<div class="cap-group"><div class="cap-time">\${Number(startT).toFixed(2)}s</div><div class="cap-words">\${wordsHtml}</div></div>\`;
  }).join('');

  return \`<div class="ed-wrap">\${styleBar}<div style="font-size:12px;color:var(--muted)">Clique na palavra para destacar em <b>dourado</b> na legenda; clique em <b>✎</b> para corrigir o texto.</div><div style="display:flex;flex-direction:column;gap:8px;max-height:360px;overflow-y:auto">\${groupsHtml}</div></div>\`;
}

async function uploadProjectFiles(files, category) {
  if (!currentSlug || !files?.length || busy) return;
  const cat = category || document.getElementById('uploadCatSel')?.value || 'broll';
  setBusy(true, 'Enviando ' + files.length + ' arquivo(s)...');
  consoleOpen = true;
  let lastMsg = '';
  for (const file of files) {
    const r = await fetch('/api/project/' + encodeURIComponent(currentSlug) + '/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Filename': encodeURIComponent(file.name),
        'X-Category': cat
      },
      body: file
    });
    const res = await r.json();
    lastMsg += (res.ok ? 'Enviado: ' + res.relativePath + (res.normalized ? ' (normalizado GOP 15)' : '') : 'Erro: ' + res.error) + '\\n';
  }
  logText = lastMsg.trim();
  setBusy(false);
  showToast('Upload de mídia concluído.');
  await refreshAll();
}

function handleProjectMediaDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('dragover');
  if (e.dataTransfer?.files?.length) uploadProjectFiles(Array.from(e.dataTransfer.files));
}

async function fetchBrollNow() {
  const q = document.getElementById('brollQuery')?.value?.trim();
  const ori = document.getElementById('brollOri')?.value || 'portrait';
  if (!q || !currentSlug || busy) { showToast('Digite um termo para buscar B-Roll.'); return; }
  setBusy(true, 'Buscando e preparando B-Roll "' + q + '"...');
  consoleOpen = true;
  const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/fetch-broll', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: q, orientation: ori, duration: 6 })
  });
  setBusy(false);
  if (res.ok) {
    logText = 'B-Roll salvo e preparado em: ' + res.relativePath;
    showToast('B-Roll "' + q + '" adicionado ao projeto!');
    await refreshAll();
  } else {
    logText = 'Erro ao buscar B-Roll: ' + (res.error || 'falha desconhecida');
    showToast('Erro ao buscar B-Roll.');
    renderDetail();
  }
}

async function importLibraryItem(libPath) {
  if (!currentSlug || busy) return;
  setBusy(true, 'Importando da biblioteca...');
  consoleOpen = true;
  const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/import-library', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: libPath })
  });
  setBusy(false);
  if (res.ok) {
    logText = 'Importado para: ' + res.relativePath + (res.normalized ? ' (GOP 15)' : '');
    showToast('Mídia importada da biblioteca.');
    await refreshAll();
  } else {
    logText = 'Erro ao importar: ' + (res.error || '');
    showToast('Erro ao importar mídia.');
    renderDetail();
  }
}

function addMediaSceneFromAsset(assetPath, kind) {
  const dur = Number(currentDetail?.video?.duration || 20);
  const last = draftScenes[draftScenes.length - 1];
  const s = last ? Math.min(dur - 0.5, Number(last.end)) : 0;
  const e = Math.min(dur, s + 3.5);
  if (e <= s) { showToast('Ajuste a duração da última cena para inserir mais cenas.'); return; }
  const type = kind === 'video' ? 'broll-full' : 'pip-demo';
  draftScenes.push({ type, start: Number(s.toFixed(2)), end: Number(e.toFixed(2)), src: assetPath, label: assetPath.split('/').pop() });
  selectedSceneIdx = draftScenes.length - 1;
  scenesDirty = true;
  activeTab = 'scenes';
  showToast('Cena ' + type + ' criada no rascunho. Clique em Salvar e Reconstruir.');
  renderDetail();
}

function renderMediaTab(d) {
  const items = d.mediaItems || [];
  const uploadBar = \`
    <div class="ed-row" style="justify-content:space-between">
      <div class="btn-row">
        <span style="font-size:12px;font-weight:700;color:var(--muted)">Destino do upload:</span>
        <select id="uploadCatSel">
          <option value="broll">B-Roll (normaliza GOP 15)</option>
          <option value="screens">Imagem / Print (screens)</option>
          <option value="audio">Trilha / Áudio (audio)</option>
        </select>
      </div>
      <div class="btn-row">
        <input id="brollQuery" type="text" placeholder="Buscar B-Roll (ex.: coding, office)" style="min-width:210px">
        <select id="brollOri"><option value="portrait">Vertical 9:16</option><option value="landscape">Horizontal 16:9</option></select>
        <button class="primary" onclick="fetchBrollNow()">Buscar B-Roll</button>
      </div>
    </div>
    <div class="dropzone" onclick="document.getElementById('projMediaInput').click()" ondragover="event.preventDefault();this.classList.add('dragover')" ondragleave="this.classList.remove('dragover')" ondrop="handleProjectMediaDrop(event)">
      Arraste vídeos, imagens, prints ou trilhas MP3/WAV aqui (ou clique para enviar para <b>assets/</b>)
      <input id="projMediaInput" type="file" multiple accept="video/*,image/*,audio/*" style="display:none" onchange="uploadProjectFiles(Array.from(this.files))">
    </div>\`;

  const projCards = items.map(it => {
    const mediaUrl = '/api/media/' + encodeURIComponent(d.slug) + '/' + it.path.split('/').map(encodeURIComponent).join('/');
    let preview = '<span style="font-size:12px;color:var(--muted)">ÁUDIO</span>';
    if (it.kind === 'image') preview = \`<img src="\${mediaUrl}" loading="lazy">\`;
    else if (it.kind === 'video') preview = \`<video src="\${mediaUrl}" muted preload="metadata"></video>\`;
    const actBtn = it.kind === 'audio'
      ? \`<button onclick="runAction('audio-master',{bgmPath:'\${escHtml(it.path)}',preset:document.getElementById('audioPresetSel')?.value||'editorial'})">Usar como trilha</button>\`
      : \`<button onclick="addMediaSceneFromAsset('\${escHtml(it.path)}','\${it.kind}')">+ Cena</button>\`;
    return \`<div class="media-card">
      <div class="media-thumb">\${preview}</div>
      <div class="media-body">
        <div class="media-name" title="\${escHtml(it.path)}">\${escHtml(it.name)}</div>
        <div style="color:var(--muted);font-size:11px">\${it.folder} · \${it.sizeMB} MB</div>
        <div class="btn-row">\${actBtn}</div>
      </div>
    </div>\`;
  }).join('');

  const libCards = sharedLibrary.slice(0, 24).map(it => \`
    <div class="ed-row" style="justify-content:space-between;padding:6px 10px">
      <span style="font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="\${escHtml(it.path)}"><b>[\${it.kind}]</b> \${escHtml(it.path)} <span style="color:var(--muted)">(\${it.sizeMB} MB)</span></span>
      <button onclick="importLibraryItem('\${escHtml(it.path)}')" style="padding:4px 9px;font-size:11.5px">Importar p/ Projeto</button>
    </div>\`).join('');

  return \`<div class="ed-wrap">
    \${uploadBar}
    <div style="font-size:12px;font-weight:700;color:var(--muted)">ASSETS DO PROJETO (\${items.length})</div>
    \${items.length ? \`<div class="media-grid">\${projCards}</div>\` : '<div class="empty" style="padding:14px">Nenhum asset encontrado.</div>'}
    <div style="font-size:12px;font-weight:700;color:var(--muted);margin-top:6px">BIBLIOTECA COMPARTILHADA DO ESTÚDIO (\${sharedLibrary.length})</div>
    <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto">\${libCards || '<div class="empty" style="padding:10px">Biblioteca vazia.</div>'}</div>
  </div>\`;
}

function renderTimeline(v, qa, d) {
  const scenes = draftScenes.length ? draftScenes : (v.scenes || []);
  const dur = Math.max(1, Number(v.duration || 1));
  if (!scenes.length) return '<div class="empty" style="padding:14px">Nenhuma cena definida. Clique em "Rascunhar" ou "+ Nova" no Editor de Cenas.</div>';
  const segs = scenes.map((s, i) => {
    const pct = Math.max(2, ((Number(s.end) - Number(s.start)) / dur) * 100);
    const col = SCENE_COLORS[s.type] || '#a5c3b3';
    const lbl = SCENE_LABELS[s.type] || s.type;
    const handle = i < scenes.length - 1
      ? \`<span class="tl-handle" onmousedown="startSceneResize(event,\${i})" title="Arraste para ajustar o corte entre Cena \${i+1} e Cena \${i+2}"></span>\`
      : '';
    return \`<div class="tl-seg \${i === selectedSceneIdx ? 'active' : ''}" onclick="selectScene(\${i})" ondblclick="leftMode='inspector';activeTab='scenes';selectScene(\${i})" style="width:\${pct}%;background:\${col}" title="Clique para selecionar · Duplo clique para editar Cena \${i+1}: \${lbl} (\${s.start}s a \${s.end}s)">\${lbl}\${handle}</div>\`;
  }).join('');
  const personSegs = scenes.map((s, i) => {
    const pct = Math.max(2, ((Number(s.end) - Number(s.start)) / dur) * 100);
    const isCut = CUTOUT_TYPES.has(s.type);
    const isHidden = s.type === 'broll-full' || s.type === 'stage-3d-full';
    const cls = isCut ? 'cutout' : isHidden ? 'hidden' : 'cam';
    const lbl = isCut ? 'Recorte IA' : isHidden ? 'Oculta' : 'Câmera';
    return \`<div class="mt-person \${cls}" onclick="selectScene(\${i})" style="width:\${pct}%" title="Camada Pessoa: \${lbl}">\${lbl}</div>\`;
  }).join('');

  const film = (d?.filmstrip || []);
  const filmHtml = film.length
    ? film.map(src => \`<img src="\${src}" alt="">\`).join('')
    : '<span style="font-size:11px;color:var(--muted);padding:0 10px;align-self:center">Filmstrip indisponível</span>';

  const caps = draftCaptions.length ? draftCaptions : (d?.captions || []);
  const capHtml = caps.map(c => {
    const cs = Number(c.start || 0), ce = Number(c.end || cs + 0.5);
    const left = Math.max(0, (cs / dur) * 100);
    const w = Math.max(1.2, ((ce - cs) / dur) * 100);
    const txt = (c.words || []).map(x => x.word).join(' ').trim();
    return \`<div class="nle-cap-seg" style="left:\${left}%;width:\${w}%" onclick="seekTo(\${cs},true)" title="\${cs.toFixed(2)}s: \${escHtml(txt)}">\${escHtml(txt)}</div>\`;
  }).join('');

  const bars = (d?.waveformBars || []).length ? d.waveformBars : Array.from({ length: 72 }, () => 0.25);
  const waveHtml = bars.map(amp => \`<div class="mt-bar" style="height:\${Math.round(amp * 100)}%"></div>\`).join('');
  const gaps = (qa?.longGaps || []).map(g => {
    const left = (g.from / dur) * 100, w = ((g.to - g.from) / dur) * 100;
    return \`<div class="tl-gap" style="left:\${left}%;width:\${w}%" title="Janela estática: \${g.span}s (\${g.from}s a \${g.to}s)"></div>\`;
  }).join('');
  const punches = (draftPunchIns.length ? draftPunchIns : (v.punchIns || [])).map((p, i) => {
    const left = (Number(p.at) / dur) * 100;
    return \`<div class="tl-punch" style="left:\${left}%" onmousedown="startPunchDrag(event,\${i})" onclick="event.stopPropagation();seekTo(\${Number(p.at)},true)" title="Arraste para mover · Punch-in em \${p.at}s (scale \${p.scale || 1.08})"></div>\`;
  }).join('');

  const stepSec = dur > 45 ? 10 : 5;
  const ticks = [];
  for (let t = 0; t <= dur; t += stepSec) {
    const left = (t / dur) * 100;
    ticks.push(\`<div class="nle-tick" style="left:\${left}%">\${fmtTc(t).slice(0, 5)}</div>\`);
  }
  const phPct = Math.max(0, Math.min(100, (playheadSec / dur) * 100));

  return \`
    <div class="nle-scroll">
      <div class="nle-canvas" id="nleCanvas" style="width:\${timelineZoom * 100}%">
        <div class="nle-ruler" id="nleRuler" onmousedown="startPlayheadScrub(event)">\${ticks.join('')}</div>
        <div class="nle-tracks-wrap">
          <div class="nle-playhead-overlay"><div class="nle-playhead" id="nlePlayhead" style="left:\${phPct}%"></div></div>
          <div class="mt-row"><div class="mt-lbl">1. Cenas</div><div class="timeline-track">\${segs}\${gaps}</div></div>
          <div class="mt-row"><div class="mt-lbl">2. Video</div><div class="nle-filmstrip" onmousedown="startPlayheadScrub(event)">\${filmHtml}</div></div>
          <div class="mt-row"><div class="mt-lbl">3. Captions</div><div class="nle-captions-lane">\${capHtml}</div></div>
          <div class="mt-row"><div class="mt-lbl">4. Pessoa / Alpha</div><div class="mt-lane">\${personSegs}</div></div>
          <div class="mt-row"><div class="mt-lbl">5. Áudio & SFX</div><div class="mt-wave" onmousedown="startPlayheadScrub(event)">\${waveHtml}\${punches}</div></div>
        </div>
      </div>
    </div>
    <div class="tl-legend">
      <span>\${scenes.length} cenas em \${dur.toFixed(1)}s</span>
      <span style="color:var(--gold)">■ \${(v.punchIns || []).length} punch-ins</span>
      <span style="color:var(--sky)">■ \${caps.length} blocos de legenda</span>
      \${(qa?.longGaps || []).length ? '<span style="color:var(--err)">■ ' + qa.longGaps.length + ' janela(s) > 3,5s</span>' : '<span style="color:var(--ok)">■ Sem janelas estáticas longas</span>'}
    </div>\`;
}

function renderVisualQa(qa, aq) {
  const kpis = \`
    <div class="qa-grid">
      <div class="kpi \${qa.pass === true ? 'ok' : qa.pass === false ? 'warn' : ''}"><div class="k">Status Ritmo</div><div class="v">\${qa.pass === true ? 'APROVADO' : qa.pass === false ? 'ATENÇÃO' : 'Sem QA'}</div></div>
      <div class="kpi \${qa.firstChangeSec <= 1.5 ? 'ok' : qa.firstChangeSec ? 'warn' : ''}"><div class="k">1ª Mudança</div><div class="v">\${qa.firstChangeSec != null ? qa.firstChangeSec + 's' : 'n/d'}</div></div>
      <div class="kpi \${qa.maxGap?.span <= 3.5 ? 'ok' : qa.maxGap ? 'warn' : ''}"><div class="k">Maior Janela</div><div class="v">\${qa.maxGap ? qa.maxGap.span + 's' : 'n/d'}</div></div>
      <div class="kpi"><div class="k">Ritmo (beats/m)</div><div class="v">\${qa.beatsPerMin ?? 'n/d'}</div></div>
      <div class="kpi \${aq.clipping === false ? 'ok' : aq.clipping ? 'err' : ''}"><div class="k">Áudio Master</div><div class="v">\${aq.integrated_lufs != null ? aq.integrated_lufs + ' LUFS' : 'Original'}</div></div>
      <div class="kpi \${qa.safeZoneStatus === 'ok' ? 'ok' : qa.safeZoneStatus ? 'warn' : ''}"><div class="k">Zonas Seguras</div><div class="v">\${qa.safeZoneStatus === 'ok' ? 'OK' : qa.safeZoneStatus ? 'ATENÇÃO' : 'n/d'}</div></div>
    </div>\`;
  const alerts = [
    ...(qa.warnings || []).map(w => \`<li class="warn">\${w}</li>\`),
    ...(qa.safeZoneNotes || []).map(n => \`<li>\${n}</li>\`),
    ...(aq.clipping ? ['<li class="warn">Alerta: Clipping detectado no áudio masterizado (' + aq.true_peak_dbfs + ' dBFS).</li>'] : []),
  ];
  return kpis + (alerts.length ? '<ul class="alert-list">' + alerts.join('') + '</ul>' : '<p style="margin:6px 0 0;font-size:13px;color:var(--ok)">Nenhum alerta de ritmo, áudio ou zona segura.</p>');
}

function renderDetail() {
  const pane = document.getElementById('detailPane');
  if (!currentDetail) { pane.innerHTML = '<div class="empty">Projeto não encontrado.</div>'; return; }
  const d = currentDetail, s = d.summary || {}, v = d.video || {}, qa = d.qaRhythm || {}, aq = d.audioQa || {};
  const next = s.nextStep || { action: 'build', label: 'Construir composição', step: 3 };
  const brandOpts = brands.map(b => \`<option value="\${b.id}" \${b.id === (v.brand || 'kaiketsu') ? 'selected' : ''}>\${b.name}</option>\`).join('');
  const curAudioPreset = v.audioPreset || 'editorial';
  const audioOpts = ['editorial', 'anuncio', 'dinamico', 'podcast'].map(p =>
    \`<option value="\${p}" \${p === curAudioPreset ? 'selected' : ''}>Preset: \${p}</option>\`
  ).join('');
  const mp4Exports = (d.exports || []).filter(f => f.endsWith('.mp4'));

  const tabBodyHtml = activeTab === 'scenes'
    ? renderSceneEditor()
    : activeTab === 'captions'
      ? renderCaptionEditor()
      : activeTab === 'media'
        ? renderMediaTab(d)
        : activeTab === 'qa'
          ? renderVisualQa(qa, aq)
          : \`<pre>\${({
              direction: d.directionMd || 'Rode Transcrever para gerar DIRECAO.md.',
              safe: d.safeZones ? JSON.stringify(d.safeZones, null, 2) : 'Clique em Auto Enquadrar para gerar safe-zones.json.',
              json: JSON.stringify(v, null, 2),
            }[activeTab] || '').replace(/&/g,'&amp;').replace(/</g,'&lt;')}</pre>\`;

  const videoSrc = selectedExport
    ? \`/api/media/\${encodeURIComponent(d.slug)}/exports/\${encodeURIComponent(selectedExport)}\`
    : (v.recording ? \`/api/media/\${encodeURIComponent(d.slug)}/\${String(v.recording).split('/').map(encodeURIComponent).join('/')}\` : '');

  const playerHtml = playerMode === 'studio'
    ? (studioUp
        ? \`<div class="rm-stage" style="padding:0"><iframe id="studioIframe" src="http://localhost:4567" style="width:100%;height:100%;border:none"></iframe></div>\`
        : \`<div class="rm-stage"><div class="empty" style="padding:20px">Servidor do Studio (:4567) está parado.<br><br><button class="primary" onclick="runAction('preview')">Iniciar Studio Ao Vivo</button></div></div>\`)
    : (videoSrc
        ? \`<div class="rm-stage"><video id="nleVideo" preload="metadata" src="\${videoSrc}" onclick="toggleNlePlay()"></video></div>\`
        : \`<div class="rm-stage"><div class="empty" style="padding:20px">Nenhum vídeo carregado ainda.<br><br><button class="primary" onclick="runAction('render')">Renderizar MP4</button></div></div>\`);

  const thread = getChatThread(d.slug);
  const curScene = draftScenes[selectedSceneIdx];
  const curSceneLabel = curScene ? ('Cena ' + (selectedSceneIdx + 1) + ' · ' + (SCENE_LABELS[curScene.type] || curScene.type)) : 'Nenhuma cena selecionada';

  const chatMessagesHtml = thread.length
    ? thread.map(m => m.role === 'user'
        ? \`<div class="rm-msg user">\${escHtml(m.text)}</div>\`
        : \`<div class="rm-msg ai">
             \${m.provider ? \`<div class="rm-msg-meta"><span class="pill" style="padding:1px 7px;font-size:10px">\${escHtml(m.provider)}</span></div>\` : ''}
             <div>\${m.pending ? '<span class="spinner" style="margin-right:6px"></span>' : ''}\${escHtml(m.text)}</div>
             \${(m.updatedScenes || m.updatedKeywords) ? \`<div class="rm-msg-card">
               \${m.updatedScenes ? '<span class="pill ok">Cenas atualizadas</span>' : ''}
               \${m.updatedKeywords ? '<span class="pill ok">Legendas atualizadas</span>' : ''}
               <button onclick="setTab('scenes')" style="padding:3px 8px;font-size:11px">Ver no Inspetor</button>
               <button class="primary" onclick="runAction('render')" style="padding:3px 8px;font-size:11px">Render MP4</button>
             </div>\` : ''}
           </div>\`).join('')
    : \`<div class="rm-msg ai">
         <div class="rm-msg-meta"><span class="pill ok">Copilot NLE</span> <span>\${escHtml(curSceneLabel)}</span></div>
         <div>Projeto <b>\${escHtml(d.slug)}</b> pronto com <b>\${draftScenes.length} cenas</b> em <b>\${Number(v.duration || 0).toFixed(1)}s</b>. Peça qualquer mudança na composição, no cenário 3D, nos zoom punch-ins ou nas legendas.</div>
         <div class="cmd-chips" style="margin-top:6px">
           <span class="cmd-chip" onclick="runQuickCommand('coloca a cena atual em 3d')">Colocar cena em 3D</span>
           <span class="cmd-chip" onclick="runQuickCommand('coloca a cena atual em tela dividida')">Tela dividida</span>
           <span class="cmd-chip" onclick="runQuickCommand('adiciona zoom aqui')">+ Zoom no cursor</span>
           <span class="cmd-chip" onclick="runQuickCommand('adiciona endcard no final')">+ Endcard</span>
           <span class="cmd-chip" onclick="runQuickCommand('gerar recorte')">Gerar Recorte IA</span>
           <span class="cmd-chip" onclick="runQuickCommand('render')">Render MP4</span>
         </div>
       </div>\`;

  const aiList = Array.isArray(d.aiProviders) ? d.aiProviders : [];
  if (!selectedAiProvider && aiList.length) selectedAiProvider = aiList[0].id;
  const aiSelectHtml = aiList.length
    ? \`<select id="aiProviderSel" onchange="setAiProvider(this.value)" title="Escolher qual IA instalada neste computador executa os comandos" style="padding:3px 8px;font-size:11px;border-radius:999px;border-color:rgba(52,211,153,.35);color:var(--ok);background:#0f1722">
         \${aiList.map(p => \`<option value="\${escHtml(p.id)}" \${selectedAiProvider===p.id?'selected':''}>IA: \${escHtml(p.label)} ✓</option>\`).join('')}
         <option value="local" \${selectedAiProvider==='local'?'selected':''}>IA: Modo Local</option>
       </select>\`
    : '<span class="pill warn" style="font-size:10.5px;padding:2px 8px" title="Conecte agy, claude, codex ou gemini CLI para comandos livres">IA: Modo Local</span>';

  const leftBodyHtml = leftMode === 'chat'
    ? \`<div class="rm-chat-wrap">
         <div class="rm-chat-feed" id="rmChatFeed">\${chatMessagesHtml}</div>
         <div class="rm-composer-wrap">
           <div class="rm-composer">
             <input id="nleCmdInput" type="text" placeholder="Peça qualquer edição no vídeo..." onkeydown="if(event.key==='Enter')runQuickCommand()">
             <div class="rm-composer-foot">
               <div class="btn-row" style="gap:5px">
                 <button onclick="setTab('scenes')" style="padding:3px 8px;font-size:10.5px" title="Abrir Inspetor de Cenas">\${escHtml(curSceneLabel)}</button>
                 \${aiSelectHtml}
               </div>
               <button class="rm-send-btn" onclick="runQuickCommand()" title="Enviar comando">↑</button>
             </div>
           </div>
         </div>
       </div>\`
    : leftMode === 'inspector'
      ? \`<div class="rm-inspector-wrap">
           <div class="tabs" style="padding-bottom:6px">
             <button class="tab \${activeTab==='scenes'?'active':''}" onclick="setTab('scenes')">Editor de Cenas</button>
             <button class="tab \${activeTab==='captions'?'active':''}" onclick="setTab('captions')">Legendas</button>
             <button class="tab \${activeTab==='media'?'active':''}" onclick="setTab('media')">Mídia</button>
             <button class="tab \${activeTab==='qa'?'active':''}" onclick="setTab('qa')">QA</button>
             <button class="tab \${activeTab==='direction'?'active':''}" onclick="setTab('direction')">Direção</button>
             <button class="tab \${activeTab==='safe'?'active':''}" onclick="setTab('safe')">Zonas</button>
             <button class="tab \${activeTab==='json'?'active':''}" onclick="setTab('json')">JSON</button>
           </div>
           <div>\${tabBodyHtml}</div>
         </div>\`
      : \`<div class="rm-inspector-wrap">
           <div class="btn-row" style="justify-content:space-between">
             <span style="font-size:12px;font-weight:700">Próximo passo: \${escHtml(next.label)}</span>
             <button class="primary" onclick="runAction('\${next.action}')" style="padding:4px 10px;font-size:11px">Executar Etapa \${next.step}/5</button>
           </div>
           <div class="stepper">
             <div class="step-box \${s.hasTranscript ? 'done' : next.step===1 ? 'current' : ''}">
               <div class="step-head"><span>1. Fala</span><span>\${s.hasTranscript ? '✓' : '•'}</span></div>
               <div class="step-actions">
                 <button onclick="runAction('trim-silence')">Cortar Silêncios</button>
                 <button onclick="runAction('transcribe')">Transcrever</button>
               </div>
             </div>
             <div class="step-box \${s.hasAutoFraming ? 'done' : next.step===2 ? 'current' : ''}">
               <div class="step-head"><span>2. Enquadramento</span><span>\${s.hasAutoFraming ? '✓' : '•'}</span></div>
               <div class="step-actions">
                 <button onclick="runAction('frame-auto')">Auto Enquadrar</button>
                 <select id="brandSel">\${brandOpts}</select>
                 <button onclick="runAction('brand-apply',{brand:document.getElementById('brandSel').value})">Marca</button>
               </div>
             </div>
             <div class="step-box \${s.qaPass ? 'done' : next.step===3 ? 'current' : ''}">
               <div class="step-head"><span>3. Cenas & QA</span><span>\${s.qaPass ? '✓' : '•'}</span></div>
               <div class="step-actions">
                 <button onclick="runAction('draft-scenes')">Rascunhar</button>
                 <button onclick="runAction('sync')">Sync Studio</button>
                 <button onclick="runAction('build')">Build</button>
                 <button onclick="runAction('qa-rhythm')">QA</button>
                 <button onclick="runAction('approve-plan')">\${d.plano?.approved ? 'Plano ✓' : 'Aprovar Plano'}</button>
               </div>
             </div>
             <div class="step-box \${s.audioLufs != null ? 'done' : next.step===4 ? 'current' : ''}">
               <div class="step-head"><span>4. Áudio & Prévia</span><span>\${s.audioLufs != null ? '✓' : '•'}</span></div>
               <div class="step-actions">
                 <select id="audioPresetSel">\${audioOpts}</select>
                 <button onclick="runAction('audio-master',{preset:document.getElementById('audioPresetSel').value})">Masterizar</button>
                 <button onclick="runAction('build',{safeZones:'all'})">Zonas Seguras</button>
               </div>
             </div>
             <div class="step-box \${s.exportsCount ? 'done' : next.step===5 ? 'current' : ''}">
               <div class="step-head"><span>5. Entrega</span><span>\${s.exportsCount ? '✓' : '•'}</span></div>
               <div class="step-actions">
                 <button class="primary" onclick="runAction('render')">Render MP4</button>
                 <button onclick="runAction('export-zip')">ZIP</button>
                 <button class="ghost" onclick="runAction('stop')">Parar</button>
               </div>
             </div>
           </div>
           <details class="console-wrap" open>
             <summary><span>Console de Execução (\${jobProgress}%)</span><span style="font-size:11px">Tempo real (SSE)</span></summary>
             <div class="progress-wrap"><div class="progress-fill" id="jobProgFill" style="width:\${jobProgress}%"></div></div>
             <div class="console-out" id="consoleOut"></div>
           </details>
         </div>\`;

  pane.innerHTML = \`
    <div class="rm-workspace">
      <div class="rm-left">
        <div class="rm-pane-head">
          <span class="rm-pane-title" title="\${escHtml(d.slug)}">\${escHtml(d.slug)}</span>
          <div class="rm-mode-seg">
            <button type="button" class="rm-mode-btn \${leftMode==='chat'?'active':''}" onclick="setLeftMode('chat')">Chat IA</button>
            <button type="button" class="rm-mode-btn \${leftMode==='inspector'?'active':''}" onclick="setLeftMode('inspector')">Inspetor</button>
            <button type="button" class="rm-mode-btn \${leftMode==='pipeline'?'active':''}" onclick="setLeftMode('pipeline')">Etapas</button>
          </div>
        </div>
        \${leftBodyHtml}
      </div>

      <div class="rm-right">
        <div class="rm-studio-bar">
          <div class="rm-crumb">
            <span>\${escHtml(v.brand || 'kaiketsu')}</span>
            <span>/</span>
            <b>\${escHtml(d.slug)}</b>
            <span style="opacity:.6">· \${Number(v.duration || 0).toFixed(1)}s</span>
          </div>
          <div class="btn-row">
            <div class="rm-mode-seg">
              <button type="button" class="rm-mode-btn \${playerMode==='exports'?'active':''}" onclick="playerMode='exports';renderDetail()">Player NLE</button>
              <button type="button" class="rm-mode-btn \${playerMode==='studio'?'active':''}" onclick="playerMode='studio';refreshStudioStatus().then(renderDetail)">Studio Ao Vivo \${studioUp?'●':''}</button>
            </div>
            \${mp4Exports.length ? \`<select onchange="pickExport(this.value)" style="padding:3px 7px;font-size:11px;max-width:145px">\${mp4Exports.map(f => \`<option value="\${escHtml(f)}" \${f===selectedExport?'selected':''}>\${escHtml(f)}</option>\`).join('')}</select>
            <a class="btn-link" style="padding:3px 8px;font-size:11px" href="/api/media/\${encodeURIComponent(d.slug)}/exports/\${encodeURIComponent(selectedExport)}" download>Baixar</a>\` : ''}
            \${playerMode==='studio' && studioUp ? \`<button onclick="document.getElementById('studioIframe').src='http://localhost:4567/?t='+Date.now()" style="padding:3px 8px;font-size:11px">↻</button>\` : ''}
          </div>
        </div>

        \${playerHtml}

        <div class="rm-transport">
          <span id="nleActiveCap" style="font-size:11.5px;color:#fde047;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">—</span>
          <div class="rm-transport-center">
            <button class="ghost" onclick="seekTo(0,true)" style="padding:4px 7px;font-size:11px" title="Início">⏮</button>
            <button class="rm-play-btn" id="nlePlayBtn" onclick="toggleNlePlay()" title="Reproduzir / Pausar (Espaço)">▶</button>
            <button class="ghost" onclick="splitSceneAtPlayhead()" style="padding:4px 8px;font-size:11px" title="Dividir cena no cursor (Tecla S)">✂ Dividir</button>
            <button class="ghost" onclick="seekTo(getTimelineDuration(),true)" style="padding:4px 7px;font-size:11px" title="Final">⏭</button>
          </div>
          <div class="btn-row" style="justify-content:flex-end">
            <button onclick="runAction('preview')" style="padding:4px 9px;font-size:11px">Preview</button>
            <button class="primary" onclick="runAction('render')" style="padding:4px 11px;font-size:11.5px">Render MP4</button>
          </div>
        </div>

        <div class="rm-timeline">
          <div class="rm-tl-bar">
            <div class="btn-row" style="gap:10px">
              <span style="display:inline-flex;align-items:baseline">
                <span class="nle-tc" id="nleTimecode">\${fmtTc(playheadSec)} / \${fmtTc(v.duration || 0)}</span>
                <span class="nle-frames" id="nleFrames">\${Math.round(playheadSec * 30)}f</span>
              </span>
              <span style="font-size:10.5px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.6px">Timeline NLE</span>
              <label style="font-size:11px;color:var(--muted);display:inline-flex;align-items:center;gap:5px">🔍 <input type="range" min="1" max="4" step="0.5" value="\${timelineZoom}" oninput="setTimelineZoom(this.value)" style="width:68px"> <span id="nleZoomVal">\${timelineZoom}x</span></label>
            </div>
            <div class="btn-row" style="gap:6px">
              \${scenesDirty ? '<button class="primary" onclick="saveScenesNow()" style="padding:2px 9px;font-size:10.5px" title="Atalho: Cmd+S / Ctrl+S">Salvar alterações *</button>' : ''}
              <button onclick="addPunchInAtPlayhead()" style="padding:2px 8px;font-size:10.5px" title="Adicionar zoom punch-in na posição do cursor">+ Zoom</button>
              \${(d.assets || []).includes('assets/cutout-packed.mp4') || v.cutout ? '<span class="pill ok" style="font-size:10.5px;padding:2px 7px">Recorte IA ✓</span>' : '<button onclick="runAction(\\'cutout-auto\\')" style="padding:2px 8px;font-size:10.5px">Recorte IA</button>'}
              \${d.syncState?.hasEdits ? '<span class="pill warn" style="font-size:10.5px;padding:2px 7px">Sync pendente</span>' : '<span class="pill ok" style="font-size:10.5px;padding:2px 7px">Sincronizado</span>'}
            </div>
          </div>
          <div class="rm-tl-body">\${renderTimeline(v, qa, d)}</div>
        </div>
      </div>
    </div>
  \`;
  const feedEl = document.getElementById('rmChatFeed');
  if (feedEl) feedEl.scrollTop = feedEl.scrollHeight;
  const cEl = document.getElementById('consoleOut');
  if (cEl) cEl.textContent = logText;
  bindNlePlayer();
  if (busy) setBusy(true);
}

loadDoctor();
refreshAll();
</script>
</body>
</html>`;

export async function handleDashboardRequest(root, req, res) {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    const p = url.pathname;

    if (req.method === 'GET' && p === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(DASHBOARD_HTML);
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
    if (req.method === 'GET' && p === '/api/doctor') {
      sendJson(res, 200, runDoctor(root, { silent: true }));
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
    console.log(`Painel do Estúdio HyperFrames ativo em http://127.0.0.1:${port}`);
  });
}
