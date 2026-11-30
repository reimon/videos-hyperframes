// Persistência validada e segura de cenas, punch-ins e legendas para o painel do estúdio.
import fs from 'node:fs';
import path from 'node:path';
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
