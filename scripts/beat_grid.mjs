// Grade de batidas do vídeo: onde cortes, entradas e zooms devem cair.
// Fonte "fala": o início de cada palavra (com as palavras fortes de direcao.json destacadas).
// Fonte "musica": a grade em BPM da trilha, estimada em beats-musica.json pelo audio-master.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { captionWords } from './person_track.mjs';

export const SNAP_TOLERANCE = 0.12;
const r3 = (n) => Math.round(n * 1000) / 1000;
const readJson = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);

// Na fala, as batidas são o início de cada palavra e o fim das palavras seguidas de pausa (onde se corta).
export function speechBeats(c, minGap = 0.18, pause = 0.3) {
  const words = captionWords(c);
  const raw = [];
  words.forEach((w, i) => {
    raw.push(w.start);
    const next = words[i + 1];
    if (!next || next.start - w.end >= pause - 1e-6) raw.push(w.end);
  });
  const out = [];
  for (const t of raw.sort((a, b) => a - b)) {
    if (!out.length || t - out.at(-1) >= minGap) out.push(r3(t));
  }
  return out;
}

export function musicBeats({ bpm, offset = 0 }, duration) {
  const step = 60 / Number(bpm);
  if (!Number.isFinite(step) || step <= 0) return [];
  const out = [];
  for (let t = Number(offset) % step; t <= duration + 1e-6; t += step) if (t >= 0) out.push(r3(t));
  return out;
}

// Junta legendas (legendas.json tem prioridade), palavras fortes e a trilha, se houver.
export function loadBeatGrid(dir) {
  const c = readJson(path.join(dir, 'video.json')) ?? {};
  const leg = readJson(path.join(dir, 'legendas.json'));
  if (leg?.captions) c.captions = leg.captions;
  const duration = Number(c.duration ?? 0);
  const direcao = readJson(path.join(dir, 'direcao.json'));
  const fortes = (direcao?.beats ?? []).map((b) => ({ t: r3(Number(b.at)), word: b.word })).filter((b) => Number.isFinite(b.t));
  const musica = readJson(path.join(dir, 'beats-musica.json'));
  if (musica?.bpm) {
    return { source: 'musica', bpm: musica.bpm, confidence: musica.confidence ?? null, times: musicBeats(musica, duration), fortes, duration };
  }
  return { source: 'fala', bpm: null, times: speechBeats(c), fortes, duration };
}

export function nearestBeat(t, times) {
  let best = null, dist = Infinity;
  for (const b of times) {
    const d = Math.abs(b - t);
    if (d < dist) { dist = d; best = b; }
  }
  return { beat: best, dist };
}

export function snapTime(t, times, tol = SNAP_TOLERANCE) {
  const { beat, dist } = nearestBeat(t, times);
  return beat != null && dist <= tol ? beat : t;
}

// Um evento está na batida se cai até `late` s depois dela ou até `early` s antes (antecipação).
// Na fala, entrar um pouco antes da palavra é boa edição; na música a janela é simétrica.
export function onBeatStats(events, times, { early = SNAP_TOLERANCE, late = SNAP_TOLERANCE } = {}) {
  const visual = events.filter((e) => e.kind !== 'chapter' && Number.isFinite(Number(e.t)));
  if (!visual.length || !times.length) return { total: visual.length, onBeat: 0, pct: null, off: [] };
  const off = [];
  let on = 0;
  for (const e of visual) {
    const t = Number(e.t);
    if (times.some((b) => b - t <= early && t - b <= late)) on++;
    else { const { beat, dist } = nearestBeat(t, times); off.push({ t: r3(t), kind: e.kind, label: e.label ?? '', beat, dist: r3(dist) }); }
  }
  return { total: visual.length, onBeat: on, pct: Math.round((on / visual.length) * 100), off };
}

export const SPEECH_ANTICIPATION = 0.35;

// Estima o BPM da trilha: envelope de energia → fluxo de ataque → autocorrelação entre 70 e 180 BPM.
export function estimateBpm(audioFile, { maxSeconds = 90, rate = 11025, hop = 256 } = {}) {
  const res = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-t', String(maxSeconds), '-i', audioFile, '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-'], { maxBuffer: 64 * 1024 * 1024 });
  if (res.status !== 0) throw new Error(`ffmpeg não conseguiu ler a trilha: ${String(res.stderr || '').trim()}`);
  const buf = res.stdout;
  const samples = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4));
  const frames = Math.floor(samples.length / hop);
  if (frames < 200) throw new Error('Trilha curta demais para estimar o BPM.');
  const env = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let e = 0;
    for (let i = f * hop; i < (f + 1) * hop; i++) e += samples[i] * samples[i];
    env[f] = Math.log1p(1000 * e / hop);
  }
  const flux = new Float32Array(frames);
  for (let f = 1; f < frames; f++) flux[f] = Math.max(0, env[f] - env[f - 1]);
  const mean = flux.reduce((s, x) => s + x, 0) / frames;
  for (let f = 0; f < frames; f++) flux[f] = Math.max(0, flux[f] - mean);
  const fps = rate / hop;
  const lagMin = Math.floor((60 / 180) * fps), lagMax = Math.ceil((60 / 70) * fps);
  let bestLag = lagMin, bestScore = -Infinity, total = 0;
  const scores = [];
  for (let lag = lagMin; lag <= lagMax; lag++) {
    let sc = 0;
    for (let f = lag; f < frames; f++) sc += flux[f] * flux[f - lag];
    // Leve preferência por andamentos perto de 120 BPM, comuns em trilhas de vídeo curto.
    const bpm = 60 * fps / lag;
    sc *= Math.exp(-0.5 * Math.pow(Math.log2(bpm / 120) / 0.9, 2));
    scores.push(sc); total += sc;
    if (sc > bestScore) { bestScore = sc; bestLag = lag; }
  }
  // Refino sub-quadro pela parábola em volta do pico.
  const k = bestLag - lagMin;
  let lag = bestLag;
  if (k > 0 && k < scores.length - 1) {
    const a = scores[k - 1], b = scores[k], c = scores[k + 1];
    const den = a - 2 * b + c;
    if (den !== 0) lag = bestLag + 0.5 * (a - c) / den;
  }
  const raw = 60 * fps / lag;
  // Trilhas de biblioteca quase sempre têm BPM inteiro; arredondar evita a grade escorregar ao longo do vídeo.
  const bpm = Math.abs(raw - Math.round(raw)) <= 0.6 ? Math.round(raw) : Math.round(raw * 10) / 10;
  // Fase: o deslocamento que mais soma ataques sobre a grade.
  const period = (60 / bpm) * fps;
  let bestOff = 0, bestSum = -Infinity;
  for (let off = 0; off < period; off += 0.25) {
    let sum = 0;
    for (let p = off; p < frames - 1; p += period) {
      const i = Math.floor(p), fr = p - i;
      sum += flux[i] * (1 - fr) + flux[i + 1] * fr;
    }
    if (sum > bestSum) { bestSum = sum; bestOff = off; }
  }
  const confidence = total > 0 ? Math.round((bestScore / (total / scores.length)) * 100) / 100 : 0;
  return { bpm, offset: r3(bestOff / fps), confidence };
}
