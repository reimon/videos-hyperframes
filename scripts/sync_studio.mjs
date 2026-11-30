// Sincronização reversa: lê edições visuais salvas pelo HyperFrames Studio em
// index.html e compositions/*.html e transfere de volta para video.json antes de
// qualquer reconstrução, preservando enquadramento, tempos de cena, volume e duração.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const r3 = (n) => Math.round(n * 1000) / 1000;
const approxEq = (a, b, eps = 0.01) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= eps;

const TRACKED_REL_PATHS = ['index.html', 'compositions/upper.html', 'compositions/full.html'];

function sha256File(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

export function recordBuildState(projectDir) {
  const workDir = path.join(projectDir, 'work');
  fs.mkdirSync(workDir, { recursive: true });
  const hashes = {};
  for (const rel of TRACKED_REL_PATHS) {
    const h = sha256File(path.join(projectDir, rel));
    if (h) hashes[rel] = h;
  }
  const state = {
    builtAt: new Date().toISOString(),
    hashes,
  };
  fs.writeFileSync(path.join(workDir, 'studio-build-state.json'), JSON.stringify(state, null, 2) + '\n');
  return state;
}

export function detectStudioEdits(projectDir) {
  const indexPath = path.join(projectDir, 'index.html');
  if (!fs.existsSync(indexPath)) {
    return { hasEdits: false, modifiedFiles: [], hasStudioAttrs: false, reason: 'index.html ausente' };
  }

  let hasStudioAttrs = false;
  const modifiedFiles = [];
  const stateFile = path.join(projectDir, 'work', 'studio-build-state.json');
  const savedHashes = fs.existsSync(stateFile)
    ? (JSON.parse(fs.readFileSync(stateFile, 'utf8')).hashes ?? {})
    : null;

  for (const rel of TRACKED_REL_PATHS) {
    const full = path.join(projectDir, rel);
    if (!fs.existsSync(full)) continue;
    const content = fs.readFileSync(full, 'utf8');
    if (content.includes('data-hf-studio-')) hasStudioAttrs = true;
    if (savedHashes && savedHashes[rel] && sha256File(full) !== savedHashes[rel]) {
      modifiedFiles.push(rel);
    }
  }

  const hasEdits = hasStudioAttrs || modifiedFiles.length > 0;
  const reason = hasStudioAttrs
    ? 'atributos do Studio detectados no HTML'
    : modifiedFiles.length
      ? `HTML alterado após o último build (${modifiedFiles.join(', ')})`
      : 'sem edições pendentes do Studio';

  return { hasEdits, modifiedFiles, hasStudioAttrs, reason };
}

function extractOpeningTagById(html, id) {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<([a-zA-Z0-9-]+)\\b[^>]*\\bid\\s*=\\s*["']${escaped}["'][^>]*>`, 'i');
  const m = html.match(re);
  return m ? m[0] : null;
}

function parseAttributes(tag) {
  const attrs = {};
  if (!tag) return attrs;
  const re = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let m;
  while ((m = re.exec(tag)) !== null) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
}

function parseInlineStyle(styleStr = '') {
  const out = {};
  for (const decl of String(styleStr).split(';')) {
    const idx = decl.indexOf(':');
    if (idx === -1) continue;
    const key = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}

function parsePx(val) {
  if (val == null) return null;
  const m = String(val).trim().match(/^(-?\d+(?:\.\d+)?)(?:px)?$/i);
  return m ? Number(m[1]) : null;
}

function parseTranslate(styleObj) {
  if (styleObj.translate) {
    const parts = styleObj.translate.trim().split(/\s+/).map(parsePx);
    if (parts.length >= 1 && Number.isFinite(parts[0])) {
      return { x: parts[0], y: Number.isFinite(parts[1]) ? parts[1] : 0 };
    }
  }
  if (styleObj.transform) {
    const m = styleObj.transform.match(/translate(?:3d)?\(\s*(-?\d+(?:\.\d+)?)px(?:\s*,\s*(-?\d+(?:\.\d+)?)px)?/i);
    if (m) {
      return { x: Number(m[1]), y: m[2] != null ? Number(m[2]) : 0 };
    }
  }
  return null;
}

function extractSceneSections(html) {
  const map = new Map();
  const re = /<section\b[^>]*\bid\s*=\s*["']s(\d+)["'][^>]*>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const idx = Number(m[1]) - 1;
    const attrs = parseAttributes(m[0]);
    const start = Number(attrs['data-start']);
    const dur = Number(attrs['data-duration']);
    if (idx >= 0 && Number.isFinite(start) && Number.isFinite(dur) && dur > 0) {
      map.set(idx, { start: r3(start), end: r3(start + dur) });
    }
  }
  return map;
}

function shiftSceneInternalTimes(scene, delta, newStart, newEnd) {
  if (Math.abs(delta) < 0.005) return;
  const clampT = (t) => r3(Math.max(newStart, Math.min(newEnd, Number(t) + delta)));
  for (const key of ['at', 'highlightAt']) {
    if (Number.isFinite(Number(scene[key]))) scene[key] = clampT(scene[key]);
  }
  if (scene.button && Number.isFinite(Number(scene.button.at))) {
    scene.button.at = clampT(scene.button.at);
  }
  for (const arrKey of ['lines', 'items', 'nodes', 'marks', 'branches']) {
    if (!Array.isArray(scene[arrKey])) continue;
    for (const item of scene[arrKey]) {
      if (item && typeof item === 'object') {
        if (Number.isFinite(Number(item.at))) item.at = clampT(item.at);
        if (Number.isFinite(Number(item.markAt))) item.markAt = clampT(item.markAt);
      }
    }
  }
}

export function syncStudio(projectDir, opts = {}) {
  const dryRun = Boolean(opts.dryRun);
  const videoJsonPath = path.join(projectDir, 'video.json');
  const indexPath = path.join(projectDir, 'index.html');

  if (!fs.existsSync(videoJsonPath)) {
    throw new Error(`video.json não encontrado em ${projectDir}`);
  }
  if (!fs.existsSync(indexPath)) {
    return { changed: false, changes: [], backupPath: null, studioDetected: false };
  }

  const c = JSON.parse(fs.readFileSync(videoJsonPath, 'utf8'));
  const indexHtml = fs.readFileSync(indexPath, 'utf8');
  const detection = detectStudioEdits(projectDir);
  const changes = [];

  // 1. Duração total em #root
  const rootAttrs = parseAttributes(extractOpeningTagById(indexHtml, 'root'));
  const htmlDur = Number(rootAttrs['data-duration']);
  if (Number.isFinite(htmlDur) && htmlDur > 0 && !approxEq(htmlDur, Number(c.duration), 0.01)) {
    changes.push(`duration: ${c.duration} -> ${r3(htmlDur)}`);
    c.duration = r3(htmlDur);
  }

  // 2. Enquadramento e volume de #recording
  const recTag = extractOpeningTagById(indexHtml, 'recording');
  if (recTag) {
    const recAttrs = parseAttributes(recTag);
    const st = parseInlineStyle(recAttrs.style);
    const width = parsePx(st['--hf-studio-width']) ?? parsePx(st.width);
    const height = parsePx(st['--hf-studio-height']) ?? parsePx(st.height);
    const tr = parseTranslate(st);

    if (Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0 && tr) {
      const prev = c.layout?.recordingFrame;
      const changedFrame =
        !prev ||
        !approxEq(Number(prev.width), width, 0.05) ||
        !approxEq(Number(prev.height), height, 0.05) ||
        !approxEq(Number(prev.x), tr.x, 0.05) ||
        !approxEq(Number(prev.y), tr.y, 0.05);

      if (changedFrame) {
        c.layout = {
          ...(c.layout ?? {}),
          recordingFrame: {
            width: r3(width),
            height: r3(height),
            x: r3(tr.x),
            y: r3(tr.y),
            units: prev?.units ?? 'pixels in the 1080x1920 canvas; relative to the lower panel',
          },
        };
        changes.push(`layout.recordingFrame: ${r3(width)}x${r3(height)} (${r3(tr.x)}, ${r3(tr.y)})`);
      }
    }

    const recVol = Number(recAttrs['data-volume']);
    const curRecVol = Number.isFinite(Number(c.recordingVolume)) ? Number(c.recordingVolume) : 1;
    if (Number.isFinite(recVol) && recVol >= 0 && !approxEq(recVol, curRecVol, 0.01)) {
      c.recordingVolume = r3(recVol);
      changes.push(`recordingVolume: ${curRecVol} -> ${r3(recVol)}`);
    }
  }

  // 3. Volume do áudio master em #master-audio
  const audioTag = extractOpeningTagById(indexHtml, 'master-audio');
  if (audioTag) {
    const audioAttrs = parseAttributes(audioTag);
    const aVol = Number(audioAttrs['data-volume']);
    const curAVol = Number.isFinite(Number(c.audioVolume)) ? Number(c.audioVolume) : 1;
    if (Number.isFinite(aVol) && aVol >= 0 && !approxEq(aVol, curAVol, 0.01)) {
      c.audioVolume = r3(aVol);
      changes.push(`audioVolume: ${curAVol} -> ${r3(aVol)}`);
    }
  }

  // 4. Altura do painel superior (#upper)
  const upperTag = extractOpeningTagById(indexHtml, 'upper');
  if (upperTag) {
    const upperAttrs = parseAttributes(upperTag);
    const upperStyle = parseInlineStyle(upperAttrs.style);
    const upperH = parsePx(upperStyle['--hf-studio-height']) ?? parsePx(upperStyle.height) ?? Number(upperAttrs['data-height']);
    const curTopH = Number(c.layout?.topHeight ?? 1080);
    if (Number.isFinite(upperH) && upperH >= 800 && upperH <= 1200 && !approxEq(upperH, curTopH, 0.5)) {
      c.layout = { ...(c.layout ?? {}), topHeight: Math.round(upperH) };
      changes.push(`layout.topHeight: ${curTopH} -> ${Math.round(upperH)}`);
    }
  }

  // 5. Tempos das cenas em compositions/upper.html e compositions/full.html
  if (Array.isArray(c.scenes) && c.scenes.length > 0) {
    const sceneTimings = new Map();
    for (const rel of ['compositions/upper.html', 'compositions/full.html']) {
      const full = path.join(projectDir, rel);
      if (!fs.existsSync(full)) continue;
      for (const [idx, timing] of extractSceneSections(fs.readFileSync(full, 'utf8')).entries()) {
        sceneTimings.set(idx, timing);
      }
    }
    for (const [idx, timing] of sceneTimings.entries()) {
      const sc = c.scenes[idx];
      if (!sc) continue;
      const oldStart = Number(sc.start);
      const oldEnd = Number(sc.end);
      if (!approxEq(oldStart, timing.start, 0.015) || !approxEq(oldEnd, timing.end, 0.015)) {
        const delta = timing.start - oldStart;
        sc.start = timing.start;
        sc.end = timing.end;
        shiftSceneInternalTimes(sc, delta, timing.start, timing.end);
        changes.push(`scenes[${idx}] (${sc.type}): ${oldStart}..${oldEnd} -> ${timing.start}..${timing.end}`);
      }
    }
  }

  let backupPath = null;
  if (changes.length > 0 && !dryRun) {
    const workDir = path.join(projectDir, 'work');
    fs.mkdirSync(workDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    backupPath = path.join(workDir, `video-before-sync-${stamp}.json`);
    fs.copyFileSync(videoJsonPath, backupPath);
    fs.writeFileSync(videoJsonPath, JSON.stringify(c, null, 2) + '\n');
  }

  return {
    changed: changes.length > 0,
    changes,
    backupPath,
    studioDetected: detection.hasEdits,
    detectionReason: detection.reason,
  };
}
