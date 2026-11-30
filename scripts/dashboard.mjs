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
import { listProjectAssets, saveProjectScenes, saveProjectCaptions } from './project_editor.mjs';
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
    --bg:#0e1211;--panel:#151b19;--panel2:#1d2522;--panel3:#25302c;
    --line:rgba(165,195,179,.16);--line-hi:rgba(238,198,109,.42);
    --fg:#f4f0e6;--muted:#9cb7a8;--gold:#eec66d;--ok:#5eead4;--warn:#fbbf24;--err:#f87171;--sky:#38bdf8;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--fg);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;flex-direction:column;min-height:100vh}
  header{display:flex;align-items:center;justify-content:space-between;padding:12px 20px;border-bottom:1px solid var(--line);background:rgba(21,27,25,.92);backdrop-filter:blur(10px);position:sticky;top:0;z-index:20;gap:12px}
  header h1{margin:0;font-size:16px;letter-spacing:.4px;display:flex;align-items:center;gap:10px;white-space:nowrap}
  .dot{width:9px;height:9px;border-radius:50%;background:var(--gold);box-shadow:0 0 12px var(--gold)}
  .pill{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:700;background:var(--panel2);border:1px solid var(--line);color:var(--muted);white-space:nowrap}
  .pill.clickable{cursor:pointer}.pill.clickable:hover{border-color:var(--gold)}
  .pill.ok{color:var(--ok);border-color:rgba(94,234,212,.35)}
  .pill.warn{color:var(--warn);border-color:rgba(251,191,36,.35)}
  .pill.err{color:var(--err);border-color:rgba(248,113,113,.35)}

  main{display:grid;grid-template-columns:295px 1fr;flex:1;min-height:0}
  @media (max-width:960px){main{grid-template-columns:1fr}}

  aside{border-right:1px solid var(--line);padding:14px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;background:#121715;max-height:calc(100vh - 57px)}
  .search-box{width:100%;padding:8px 11px;border-radius:8px;background:var(--panel);border:1px solid var(--line);color:var(--fg);font-size:13px;outline:none}
  .search-box:focus{border-color:var(--gold)}
  .chips{display:flex;flex-wrap:wrap;gap:5px}
  .chip{padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;background:var(--panel);border:1px solid var(--line);color:var(--muted);cursor:pointer}
  .chip.active{background:rgba(238,198,109,.18);border-color:var(--gold);color:var(--gold)}
  .proj-list{display:flex;flex-direction:column;gap:8px}
  .proj-card{padding:11px 12px;border-radius:11px;background:var(--panel);border:1px solid var(--line);cursor:pointer;transition:.15s;display:flex;flex-direction:column;gap:5px;position:relative;overflow:hidden}
  .proj-card::before{content:'';position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--accent,var(--gold));opacity:.55}
  .proj-card:hover,.proj-card.active{border-color:var(--gold);background:var(--panel2)}
  .proj-card.active::before{opacity:1}
  .proj-title{font-weight:700;font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:6px}
  .proj-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .proj-meta{font-size:11.5px;color:var(--muted);display:flex;flex-wrap:wrap;gap:6px;align-items:center}

  section.detail{padding:20px 24px 36px;overflow-y:auto;display:flex;flex-direction:column;gap:16px;max-height:calc(100vh - 57px)}
  .top-row{display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px}
  .btn-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  button,select,input[type=text]{background:var(--panel2);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:7px 12px;font-size:12.5px;font-weight:600}
  button,select{cursor:pointer}
  button:hover:not(:disabled){border-color:var(--gold)}
  button.primary{background:var(--gold);color:#111514;border-color:var(--gold);font-weight:700}
  button.ghost{background:transparent}
  button:disabled{opacity:.48;cursor:wait}
  a.btn-link{text-decoration:none;display:inline-flex;align-items:center;gap:6px;background:var(--panel2);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:7px 12px;font-size:12.5px;font-weight:600}
  a.btn-link:hover{border-color:var(--gold);color:var(--gold)}

  .next-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 16px;border-radius:12px;background:linear-gradient(90deg,rgba(238,198,109,.14),rgba(21,27,25,.95));border:1px solid var(--line-hi)}
  .stepper{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}
  @media (max-width:1100px){.stepper{grid-template-columns:repeat(2,1fr)}}
  .step-box{padding:11px 12px;border-radius:11px;background:var(--panel);border:1px solid var(--line);display:flex;flex-direction:column;gap:8px}
  .step-box.done{border-color:rgba(94,234,212,.3)}
  .step-box.current{border-color:var(--gold);background:rgba(238,198,109,.06)}
  .step-head{display:flex;justify-content:space-between;align-items:center;font-size:11.5px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:var(--muted)}
  .step-box.done .step-head{color:var(--ok)}
  .step-box.current .step-head{color:var(--gold)}
  .step-actions{display:flex;flex-wrap:wrap;gap:6px}
  .step-actions button,.step-actions select{padding:5px 8px;font-size:11.5px}

  .work-grid{display:grid;grid-template-columns:1fr 300px;gap:16px;align-items:start}
  @media (max-width:1150px){.work-grid{grid-template-columns:1fr}}

  .card{padding:14px 16px;border-radius:12px;background:var(--panel);border:1px solid var(--line);display:flex;flex-direction:column;gap:12px}
  .card h3{margin:0;font-size:13px;text-transform:uppercase;letter-spacing:1.1px;color:var(--muted);display:flex;justify-content:space-between;align-items:center}

  .timeline-track{position:relative;height:44px;border-radius:8px;background:#0b0f0e;border:1px solid var(--line);overflow:hidden;display:flex}
  .tl-seg{height:100%;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:800;color:#111514;overflow:hidden;white-space:nowrap;padding:0 4px;border-right:1px solid rgba(14,18,17,.7);cursor:pointer;opacity:.88;transition:.12s}
  .tl-seg:hover{opacity:1}
  .tl-seg.active{opacity:1;box-shadow:inset 0 0 0 2.5px #fff}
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
  .tl-punch{position:absolute;top:2px;width:6px;height:10px;border-radius:3px;background:var(--gold);transform:translateX(-50%)}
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
  <h1><span class="dot"></span> Estúdio HyperFrames</h1>
  <div class="btn-row">
    <span id="runningPill" class="pill warn" style="display:none"><span class="spinner"></span> <span id="runningText">Executando...</span></span>
    <span id="doctorBadge" class="pill clickable" onclick="openDoctorModal()">Verificando ambiente...</span>
    <a class="btn-link" href="http://localhost:4567" target="_blank" rel="noopener">Studio (:4567) ↗</a>
    <button class="primary" onclick="openNewModal()">+ Novo Vídeo</button>
    <button onclick="refreshAll()">Atualizar</button>
  </div>
</header>

<main>
  <aside>
    <input id="searchInput" class="search-box" type="search" placeholder="Buscar projeto..." oninput="renderSidebar()">
    <div id="filterChips" class="chips"></div>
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

<script>
const SCENE_COLORS = {
  hook: '#eec66d', statement: '#a5c3b3', list: '#6ee7b7', flow: '#38bdf8',
  swap: '#f59e0b', paths: '#c084fc', cta: '#fb7185', chart: '#60a5fa',
  tree: '#34d399', stat: '#facc15', media: '#94a3b8', 'person-kinetic': '#fb923c',
  'broll-full': '#818cf8', 'pip-demo': '#2dd4bf', 'floating-overlay': '#e879f9',
  'stage-3d': '#38bdf8', 'stage-3d-full': '#0ea5e9', 'cutout-layer': '#f472b6'
};

let projects = [], brands = [], sharedLibrary = [], editorialData = { scripts: [], radarItems: [] }, doctorData = null, currentSlug = null, currentDetail = null, newSelectedFile = null, newCreateMode = 'recording';
let activeTab = 'scenes', activeFilter = 'all', selectedExport = null, playerMode = 'exports', studioUp = false, busy = false, jobProgress = 0, logText = 'Nenhuma ação executada ainda.', consoleOpen = false;
let draftScenes = [], draftPunchIns = [], selectedSceneIdx = 0, scenesDirty = false;
let draftCaptions = [], draftCapStyle = {}, captionsDirty = false;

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

function renderFilters() {
  const chips = [
    { id: 'all', label: 'Todos (' + projects.length + ')' },
    { id: 'pending', label: 'Edições Studio' },
    { id: 'warn', label: 'QA Atenção' },
    ...brands.map(b => ({ id: 'brand:' + b.id, label: b.id })),
  ];
  document.getElementById('filterChips').innerHTML = chips.map(c =>
    \`<span class="chip \${activeFilter === c.id ? 'active' : ''}" onclick="setFilter('\${c.id}')">\${c.label}</span>\`
  ).join('');
}

function setFilter(f) { activeFilter = f; renderFilters(); renderSidebar(); }

function renderSidebar() {
  const q = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
  const filtered = projects.filter(p => {
    if (q && !p.slug.toLowerCase().includes(q) && !p.brand.toLowerCase().includes(q)) return false;
    if (activeFilter === 'pending') return p.studioPendingEdits;
    if (activeFilter === 'warn') return p.qaPass === false;
    if (activeFilter.startsWith('brand:')) return p.brand === activeFilter.slice(6);
    return true;
  });
  const el = document.getElementById('projectList');
  if (!filtered.length) { el.innerHTML = '<div class="empty">Nenhum projeto corresponde ao filtro.</div>'; return; }
  el.innerHTML = filtered.map(p => \`
    <div class="proj-card \${p.slug === currentSlug ? 'active' : ''}" style="--accent:\${p.accent}" onclick="selectProject('\${p.slug}')">
      <div class="proj-title">
        <span class="proj-name" title="\${p.slug}">\${p.slug}</span>
        <span class="pill \${p.qaPass === true ? 'ok' : p.qaPass === false ? 'warn' : ''}">\${p.qaPass === true ? 'QA OK' : p.qaPass === false ? 'Atenção' : 'Rascunho'}</span>
      </div>
      <div class="proj-meta">
        <span>\${p.duration.toFixed(1)}s</span>
        <span>· \${p.sceneCount} cenas</span>
        <span>· \${p.brand}</span>
        \${p.exportsCount ? '<span style="color:var(--ok)">· MP4</span>' : ''}
        \${p.studioPendingEdits ? '<span style="color:var(--warn)">· Sync</span>' : ''}
      </div>
    </div>\`).join('');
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

function setTab(t) { activeTab = t; renderDetail(); }
function pickExport(f) { selectedExport = f; renderDetail(); }
function selectScene(i) { selectedSceneIdx = i; activeTab = 'scenes'; renderDetail(); }

function escHtml(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

const SCENE_TYPES = ['hook','statement','list','flow','swap','paths','cta','stat','chart','tree','media','person-kinetic','broll-full','pip-demo','floating-overlay','stage-3d','stage-3d-full','cutout-layer'];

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
  const typeOpts = SCENE_TYPES.map(t => \`<option value="\${t}" \${t === s.type ? 'selected' : ''}>\${t}</option>\`).join('');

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
    <div class="ed-grid">
      <div class="field"><label>Tipo de Cena</label><select onchange="changeSceneType(this.value)">\${typeOpts}</select></div>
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

function renderTimeline(v, qa) {
  const scenes = draftScenes.length ? draftScenes : (v.scenes || []);
  const dur = Math.max(1, Number(v.duration || 1));
  if (!scenes.length) return '<div class="empty" style="padding:14px">Nenhuma cena definida. Clique em "Rascunhar" ou "+ Nova" no Editor de Cenas.</div>';
  const segs = scenes.map((s, i) => {
    const pct = Math.max(2, ((Number(s.end) - Number(s.start)) / dur) * 100);
    const col = SCENE_COLORS[s.type] || '#a5c3b3';
    return \`<div class="tl-seg \${i === selectedSceneIdx ? 'active' : ''}" onclick="selectScene(\${i})" style="width:\${pct}%;background:\${col}" title="Clique para editar Cena \${i+1}: \${s.type} (\${s.start}s a \${s.end}s)">\${s.type}</div>\`;
  }).join('');
  const gaps = (qa?.longGaps || []).map(g => {
    const left = (g.from / dur) * 100, w = ((g.to - g.from) / dur) * 100;
    return \`<div class="tl-gap" style="left:\${left}%;width:\${w}%" title="Janela estática: \${g.span}s (\${g.from}s a \${g.to}s)"></div>\`;
  }).join('');
  const punches = (v.punchIns || []).map(p => {
    const left = (Number(p.at) / dur) * 100;
    return \`<div class="tl-punch" style="left:\${left}%" title="Punch-in em \${p.at}s (scale \${p.scale || 1.08})"></div>\`;
  }).join('');
  return \`
    <div class="timeline-track">\${segs}\${gaps}</div>
    <div class="tl-punch-row">\${punches}</div>
    <div class="tl-legend">
      <span>\${scenes.length} cenas em \${dur.toFixed(1)}s</span>
      <span style="color:var(--gold)">■ \${(v.punchIns || []).length} punch-ins</span>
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

  const playerHtml = playerMode === 'studio'
    ? (studioUp
        ? \`<div class="btn-row" style="justify-content:space-between">
             <span class="pill ok">Preview ativo (:4567)</span>
             <div class="btn-row">
               <button onclick="document.getElementById('studioIframe').src='http://localhost:4567/?t='+Date.now()">Recarregar</button>
               <a class="btn-link" href="http://localhost:4567" target="_blank" rel="noopener">Tela Cheia ↗</a>
             </div>
           </div>
           <div class="studio-frame-wrap"><iframe id="studioIframe" src="http://localhost:4567"></iframe></div>\`
        : \`<div class="empty" style="padding:20px">Servidor do Studio (:4567) está parado.<br><br><button class="primary" onclick="runAction('preview')">Iniciar Studio Ao Vivo</button></div>\`)
    : (selectedExport
        ? \`<video controls preload="metadata" src="/api/media/\${encodeURIComponent(d.slug)}/exports/\${encodeURIComponent(selectedExport)}"></video>
           <div class="export-list">\${mp4Exports.map(f => \`
             <div class="export-item \${f === selectedExport ? 'active' : ''}">
               <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer" onclick="pickExport('\${f}')">\${f}</span>
               <a class="btn-link" style="padding:3px 7px;font-size:11px" href="/api/media/\${encodeURIComponent(d.slug)}/exports/\${encodeURIComponent(f)}" download>Baixar</a>
             </div>\`).join('')}</div>\`
        : \`<div class="empty" style="padding:20px">Nenhum MP4 exportado ainda.<br><br><button class="primary" onclick="runAction('render')">Renderizar MP4</button></div>\`);

  pane.innerHTML = \`
    <div class="top-row">
      <div>
        <h2 style="margin:0;font-size:21px">\${d.slug}</h2>
        <div style="color:var(--muted);font-size:12.5px;margin-top:4px">
          Marca: <b>\${v.brand || 'kaiketsu'}</b> · Duração: <b>\${Number(v.duration || 0).toFixed(2)}s</b> · Motor: <b>\${v.composition || 'legacy'}</b> · Plano: <b>\${d.plano?.approved ? 'Aprovado' : 'Rascunho'}</b>
        </div>
      </div>
      <div class="btn-row">
        <button onclick="runAction('approve-plan')">\${d.plano?.approved ? 'Plano Aprovado ✓' : 'Aprovar Plano'}</button>
        <button onclick="runAction('preview')">Iniciar Preview</button>
        <button class="ghost" onclick="runAction('stop')">Parar</button>
      </div>
    </div>

    <div class="next-banner">
      <div>
        <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:var(--gold)">Próximo passo recomendado (Etapa \${next.step}/5)</div>
        <div style="font-size:14px;font-weight:700;margin-top:2px">\${next.label}</div>
      </div>
      <button class="primary" onclick="runAction('\${next.action}')">Executar agora</button>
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
        </div>
      </div>
    </div>

    <div class="work-grid">
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="card">
          <h3><span>Linha do Tempo de Cenas</span><span>\${d.syncState?.hasEdits ? '<span style="color:var(--warn)">Edições no Studio pendentes</span>' : '<span style="color:var(--ok)">Sincronizado</span>'}</span></h3>
          \${renderTimeline(v, qa)}
        </div>

        <div class="card">
          <div class="tabs">
            <button class="tab \${activeTab==='scenes'?'active':''}" onclick="setTab('scenes')">Editor de Cenas</button>
            <button class="tab \${activeTab==='captions'?'active':''}" onclick="setTab('captions')">Legendas & Palavras</button>
            <button class="tab \${activeTab==='media'?'active':''}" onclick="setTab('media')">Mídia & B-Roll</button>
            <button class="tab \${activeTab==='qa'?'active':''}" onclick="setTab('qa')">QA Visual</button>
            <button class="tab \${activeTab==='direction'?'active':''}" onclick="setTab('direction')">Direção</button>
            <button class="tab \${activeTab==='safe'?'active':''}" onclick="setTab('safe')">Zonas Seguras</button>
            <button class="tab \${activeTab==='json'?'active':''}" onclick="setTab('json')">video.json</button>
          </div>
          <div>\${tabBodyHtml}</div>
        </div>

        <details class="console-wrap" \${consoleOpen ? 'open' : ''}>
          <summary><span>Console de Execução (\${jobProgress}%)</span><span style="font-size:11px">Tempo real (SSE)</span></summary>
          <div class="progress-wrap"><div class="progress-fill" id="jobProgFill" style="width:\${jobProgress}%"></div></div>
          <div class="console-out" id="consoleOut"></div>
        </details>
      </div>

      <div class="card player-box">
        <div class="tabs" style="padding-bottom:6px">
          <button class="tab \${playerMode==='exports'?'active':''}" onclick="playerMode='exports';renderDetail()">Exports MP4 (\${mp4Exports.length})</button>
          <button class="tab \${playerMode==='studio'?'active':''}" onclick="playerMode='studio';refreshStudioStatus().then(renderDetail)">Studio Ao Vivo \${studioUp?'●':''}</button>
        </div>
        \${playerHtml}
      </div>
    </div>
  \`;
  const cEl = document.getElementById('consoleOut');
  if (cEl) cEl.textContent = logText;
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
