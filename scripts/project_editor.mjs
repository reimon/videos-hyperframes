// Persistência validada e segura de cenas, punch-ins e legendas para o painel do estúdio.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { build } from './layout.mjs';
import { analyzeRhythm } from './rhythm_qa.mjs';
import { recordBuildState } from './sync_studio.mjs';

const r3 = (n) => Math.round(Number(n) * 1000) / 1000;

export function listProjectAssets(projectDir) {
  const assetsDir = path.join(projectDir, 'assets');
  if (!fs.existsSync(assetsDir)) return [];
  const results = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'vendor' || entry.name === 'fonts') continue;
        walk(full);
      } else if (/\.(mp4|mov|webm|png|jpe?g|webp|svg|mp3|wav|m4a)$/i.test(entry.name)) {
        const rel = path.relative(projectDir, full).split(path.sep).join('/');
        results.push(rel);
      }
    }
  };
  walk(assetsDir);
  return results.sort();
}

function backupVideoJson(projectDir, videoJsonPath, tag) {
  const workDir = path.join(projectDir, 'work');
  fs.mkdirSync(workDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(workDir, `video-before-${tag}-${stamp}.json`);
  fs.copyFileSync(videoJsonPath, backupPath);
  return backupPath;
}

export function saveProjectScenes(projectDir, payload, opts = {}) {
  const videoJsonPath = path.join(projectDir, 'video.json');
  if (!fs.existsSync(videoJsonPath)) {
    throw new Error(`video.json não encontrado em ${projectDir}`);
  }
  const c = JSON.parse(fs.readFileSync(videoJsonPath, 'utf8'));
  const duration = Number(c.duration ?? 0);

  if (!Array.isArray(payload?.scenes) || payload.scenes.length === 0) {
    throw new Error('Informe ao menos uma cena válida.');
  }

  let prevEnd = 0;
  const cleanedScenes = payload.scenes.map((s, idx) => {
    if (!s || typeof s !== 'object' || !s.type) {
      throw new Error(`Cena ${idx + 1}: tipo ausente.`);
    }
    const start = r3(Number(s.start));
    const end = r3(Number(s.end));
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      throw new Error(`Cena ${idx + 1}: intervalo inválido (${s.start} a ${s.end}).`);
    }
    if (start < prevEnd - 0.002) {
      throw new Error(`Cena ${idx + 1}: início (${start}s) sobrepõe o fim da cena anterior (${prevEnd}s).`);
    }
    if (duration > 0 && end > duration + 0.05) {
      throw new Error(`Cena ${idx + 1}: fim (${end}s) ultrapassa a duração do vídeo (${duration}s).`);
    }
    prevEnd = end;
    return { ...s, start, end };
  });

  let cleanedPunchIns = c.punchIns ?? [];
  if (Array.isArray(payload.punchIns)) {
    cleanedPunchIns = payload.punchIns
      .map((p) => ({
        at: r3(Number(p.at)),
        scale: r3(Number(p.scale ?? 1.08)),
        ...(p.hold != null && p.hold !== '' ? { hold: r3(Number(p.hold)) } : {}),
      }))
      .filter((p) => Number.isFinite(p.at) && p.at >= 0 && Number.isFinite(p.scale) && p.scale > 0);
  }

  const backupPath = backupVideoJson(projectDir, videoJsonPath, 'scenes-edit');
  c.composition = 'scenes';
  c.scenes = cleanedScenes;
  c.punchIns = cleanedPunchIns;
  fs.writeFileSync(videoJsonPath, JSON.stringify(c, null, 2) + '\n');

  let buildResult = null;
  let qaResult = null;
  if (opts.rebuild !== false) {
    buildResult = build(projectDir);
    recordBuildState(projectDir);
    qaResult = analyzeRhythm(projectDir);
  }

  return {
    ok: true,
    sceneCount: cleanedScenes.length,
    punchIns: cleanedPunchIns.length,
    backupPath,
    buildResult,
    qaResult,
  };
}

export function saveProjectCaptions(projectDir, payload, opts = {}) {
  const videoJsonPath = path.join(projectDir, 'video.json');
  if (!fs.existsSync(videoJsonPath)) {
    throw new Error(`video.json não encontrado em ${projectDir}`);
  }
  const c = JSON.parse(fs.readFileSync(videoJsonPath, 'utf8'));
  const legPath = path.join(projectDir, 'legendas.json');

  const backupPath = backupVideoJson(projectDir, videoJsonPath, 'captions-edit');

  if (Array.isArray(payload?.captions)) {
    const cleanedCaps = payload.captions.map((g) => {
      const words = (g.words ?? [])
        .map((w) => ({
          word: String(w.word ?? '').trim(),
          start: r3(Number(w.start)),
          end: r3(Number(w.end)),
        }))
        .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end));
      return {
        words,
        end: words.length ? words[words.length - 1].end : r3(Number(g.end ?? 0)),
      };
    }).filter((g) => g.words.length > 0);

    c.captions = cleanedCaps;
    fs.writeFileSync(
      legPath,
      JSON.stringify({ reviewed: true, language: 'pt-BR', captions: cleanedCaps }, null, 2) + '\n'
    );
    const fullText = cleanedCaps.map((g) => g.words.map((w) => w.word).join(' ')).join(' ');
    fs.writeFileSync(path.join(projectDir, 'transcricao.txt'), fullText.trim() + '\n');
  }

  if (payload?.captionStyle && typeof payload.captionStyle === 'object') {
    const st = payload.captionStyle;
    c.captionStyle = {
      ...(c.captionStyle ?? {}),
      variant: st.variant === 'clean' ? 'clean' : 'boxed',
      uppercase: Boolean(st.uppercase),
      maxWords: Math.max(1, Math.min(8, Number(st.maxWords ?? c.captionStyle?.maxWords ?? 3))),
      maxChars: Math.max(10, Math.min(60, Number(st.maxChars ?? c.captionStyle?.maxChars ?? 24))),
      fontSize: Math.max(24, Math.min(84, Number(st.fontSize ?? c.captionStyle?.fontSize ?? 48))),
      keywords: Array.isArray(st.keywords)
        ? [...new Set(st.keywords.map((k) => String(k).trim()).filter(Boolean))]
        : (c.captionStyle?.keywords ?? []),
    };
  }

  fs.writeFileSync(videoJsonPath, JSON.stringify(c, null, 2) + '\n');

  let buildResult = null;
  if (opts.rebuild !== false) {
    buildResult = build(projectDir);
    recordBuildState(projectDir);
  }

  return {
    ok: true,
    captionGroups: (c.captions ?? []).length,
    keywords: (c.captionStyle?.keywords ?? []).length,
    backupPath,
    buildResult,
  };
}

export function getAudioWaveformBars(projectDir, barCount = 96) {
  const cachePath = path.join(projectDir, 'work', 'waveform-ui.json');
  if (fs.existsSync(cachePath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      if (Array.isArray(cached.bars) && cached.bars.length === barCount) {
        return cached.bars;
      }
    } catch {
      // ignora cache corrompido
    }
  }

  const vPath = path.join(projectDir, 'video.json');
  if (!fs.existsSync(vPath)) return [];
  const v = JSON.parse(fs.readFileSync(vPath, 'utf8'));
  const rel = v.audio && fs.existsSync(path.join(projectDir, v.audio)) ? v.audio : v.recording;
  if (!rel || !fs.existsSync(path.join(projectDir, rel))) return [];

  const ff = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-loglevel', 'error', '-i', path.join(projectDir, rel), '-vn', '-ac', '1', '-ar', '200', '-f', 's16le', 'pipe:1'],
    { maxBuffer: 8 * 1024 * 1024 }
  );
  if (ff.error || ff.status !== 0 || !ff.stdout?.length) {
    return Array.from({ length: barCount }, () => 0.15);
  }

  const buf = ff.stdout;
  const totalSamples = Math.floor(buf.length / 2);
  if (!totalSamples) return Array.from({ length: barCount }, () => 0.15);

  const step = Math.max(1, Math.floor(totalSamples / barCount));
  const raw = [];
  let maxAmp = 1;
  for (let b = 0; b < barCount; b++) {
    const start = b * step;
    const end = Math.min(totalSamples, start + step);
    let peak = 0;
    for (let i = start; i < end; i++) {
      const s = Math.abs(buf.readInt16LE(i * 2));
      if (s > peak) peak = s;
    }
    raw.push(peak);
    if (peak > maxAmp) maxAmp = peak;
  }

  const bars = raw.map((p) => Math.max(0.08, Math.round((p / maxAmp) * 100) / 100));
  fs.mkdirSync(path.join(projectDir, 'work'), { recursive: true });
  fs.writeFileSync(cachePath, JSON.stringify({ bars, generatedAt: new Date().toISOString() }) + '\n');
  return bars;
}

export function getVideoFilmstrip(projectDir, frameCount = 16) {
  const cachePath = path.join(projectDir, 'work', 'filmstrip-ui.json');
  if (fs.existsSync(cachePath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      if (Array.isArray(cached.frames) && cached.frames.length > 0) {
        return cached.frames;
      }
    } catch {
      // ignora cache corrompido
    }
  }

  const vPath = path.join(projectDir, 'video.json');
  if (!fs.existsSync(vPath)) return [];
  const v = JSON.parse(fs.readFileSync(vPath, 'utf8'));
  const rel = v.recording;
  if (!rel || !fs.existsSync(path.join(projectDir, rel))) return [];

  const dur = Math.max(1, Number(v.duration || 10));
  const fpsVal = Math.max(0.05, frameCount / dur).toFixed(4);
  const ff = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      path.join(projectDir, rel),
      '-vf',
      `fps=${fpsVal},scale=84:-1`,
      '-frames:v',
      String(frameCount),
      '-q:v',
      '10',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      'pipe:1',
    ],
    { maxBuffer: 8 * 1024 * 1024 }
  );
  if (ff.error || ff.status !== 0 || !ff.stdout?.length) return [];

  const buf = ff.stdout;
  const frames = [];
  let start = -1;
  for (let i = 0; i < buf.length - 1; i++) {
    if (buf[i] === 0xff && buf[i + 1] === 0xd8) {
      start = i;
    } else if (start !== -1 && buf[i] === 0xff && buf[i + 1] === 0xd9) {
      const jpg = buf.subarray(start, i + 2);
      frames.push('data:image/jpeg;base64,' + jpg.toString('base64'));
      start = -1;
      if (frames.length >= frameCount) break;
    }
  }
  if (!frames.length) return [];

  fs.mkdirSync(path.join(projectDir, 'work'), { recursive: true });
  fs.writeFileSync(cachePath, JSON.stringify({ frames, generatedAt: new Date().toISOString() }) + '\n');
  return frames;
}
