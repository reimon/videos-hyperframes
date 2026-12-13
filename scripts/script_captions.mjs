// Legendas com o texto exato do roteiro, não com o que o Whisper entendeu.
//
// Cada bloco tem início e fim conhecidos no vídeo final (avatar_blocks.mjs). Dentro do
// bloco, as palavras são distribuídas pelo número de sílabas e pelas pausas de pontuação,
// ancoradas nos silêncios reais do áudio. Se houver transcrição do Whisper, os tempos das
// palavras reconhecidas substituem a estimativa; o texto continua sendo o do roteiro.
import { spawnSync } from 'node:child_process';

const VOGAIS = /[aeiouyáàâãéêíóôõúü]+/gi;

export function tokenize(text) {
  return text.replace(/[“”"]/g, '').split(/\s+/).filter(Boolean);
}

export function syllables(word) {
  const m = word.toLowerCase().match(VOGAIS);
  return Math.max(1, m ? m.length : 1);
}

export function pauseAfter(word) {
  if (/[.!?…]['’”)]*$/.test(word)) return 1.4;
  if (/[,;:]['’”)]*$/.test(word)) return 0.7;
  return 0;
}

export function normalizeWord(w) {
  return w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
}

// Silêncios do clipe: [{start, end}] em segundos.
export function detectSilences(file, { noise = '-35dB', min = 0.15 } = {}) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', `silencedetect=noise=${noise}:d=${min}`, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  const out = [];
  let open = null;
  for (const line of (r.stderr || '').split('\n')) {
    const s = /silence_start:\s*([\d.]+)/.exec(line);
    const e = /silence_end:\s*([\d.]+)/.exec(line);
    if (s) open = Number(s[1]);
    if (e && open !== null) { out.push({ start: open, end: Number(e[1]) }); open = null; }
  }
  if (open !== null) out.push({ start: open, end: Infinity });
  return out;
}

// Distribui palavras entre t0 e t1 proporcionalmente a sílabas + pausas.
function spread(words, t0, t1) {
  const units = words.map(w => ({ fala: syllables(w), pausa: pauseAfter(w) }));
  const last = units.length - 1;
  const total = units.reduce((s, u, i) => s + u.fala + (i < last ? u.pausa : 0), 0) || 1;
  const k = Math.max(0, t1 - t0) / total;
  let t = t0;
  return words.map((w, i) => {
    const start = t;
    const end = start + units[i].fala * k;
    t = end + (i < last ? units[i].pausa * k : 0);
    return { word: w, start, end };
  });
}

// Tempos estimados de um bloco cujo áudio vai de 0 a duration (tempos relativos ao bloco).
export function estimateBlockWords(text, duration, silences = []) {
  const words = tokenize(text);
  if (!words.length) return [];
  const lead = silences.find(s => s.start <= 0.05);
  const tail = silences.find(s => s.end === Infinity || s.end >= duration - 0.05);
  const t0 = lead ? Math.min(lead.end, duration) : 0;
  const t1 = tail && tail !== lead ? Math.max(t0, tail.start) : duration;
  const est = spread(words, t0, t1);
  // Âncoras: cada silêncio interno vira a fronteira da pausa de pontuação mais próxima.
  const internas = silences.filter(s => s !== lead && s !== tail && s.end - s.start >= 0.2 && s.start > t0 && s.end < t1);
  const anchors = [];
  for (const s of internas) {
    let best = -1, dist = Infinity;
    est.forEach((w, i) => {
      if (i === est.length - 1 || !pauseAfter(w.word)) return;
      const d = Math.abs(w.end - s.start);
      if (d < dist) { dist = d; best = i; }
    });
    if (best >= 0 && dist <= 0.8 && !anchors.some(a => a.i === best)) anchors.push({ i: best, end: s.start, next: s.end });
  }
  anchors.sort((a, b) => a.i - b.i);
  const ok = anchors.filter((a, k) => k === 0 || (a.end > anchors[k - 1].next));
  if (!ok.length) return est;
  const out = [];
  let from = 0, start = t0;
  for (const a of ok) {
    out.push(...spread(words.slice(from, a.i + 1), start, a.end));
    from = a.i + 1; start = a.next;
  }
  out.push(...spread(words.slice(from), start, t1));
  return out;
}

// Alinha as palavras do roteiro às do Whisper (maior subsequência comum).
// Palavras casadas ficam com o tempo do Whisper; as outras são interpoladas.
export function refineWithTranscript(words, heard) {
  const a = words.map(w => normalizeWord(w.word));
  const b = heard.map(w => normalizeWord(w.word));
  const n = a.length, m = b.length;
  if (!n || !m) return { words, ratio: 0 };
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    dp[i][j] = a[i] && a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  }
  const match = new Array(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (a[i] && a[i] === b[j]) { match[i] = j; i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  const matched = match.filter(x => x >= 0).length;
  const ratio = matched / n;
  if (ratio < 0.6) return { words, ratio };
  const out = words.map((w, i) => (match[i] >= 0 ? { word: w.word, start: Number(heard[match[i]].start), end: Number(heard[match[i]].end) } : null));
  for (let i = 0; i < n; i++) {
    if (out[i]) continue;
    let j = i;
    while (j < n && !out[j]) j++;
    const left = i > 0 ? out[i - 1].end : words[i].start;
    const right = j < n ? out[j].start : words[n - 1].end;
    const seg = spread(words.slice(i, j).map(w => w.word), left, Math.max(left, right));
    for (let k = i; k < j; k++) out[k] = seg[k - i];
    i = j - 1;
  }
  return { words: out, ratio };
}

// blocos: [{id, fala}], tempos: [{id, start, end}], silencesById: {id: [...]}.
// heard (opcional): palavras do Whisper no vídeo final [{word,start,end}].
export function scriptWords(blocos, tempos, silencesById = {}, heard = null) {
  const all = [];
  const report = [];
  for (const b of blocos) {
    const t = tempos.find(x => x.id === b.id);
    if (!t) throw new Error(`Bloco ${b.id} sem tempo no vídeo final.`);
    const dur = t.end - t.start;
    let words = estimateBlockWords(b.fala, dur, silencesById[b.id] || []).map(w => ({ ...w, start: w.start + t.start, end: w.end + t.start }));
    let fonte = 'estimativa';
    if (heard?.length) {
      const inside = heard.filter(w => Number(w.start) >= t.start - 0.3 && Number(w.end) <= t.end + 0.3);
      const r = refineWithTranscript(words, inside);
      if (r.ratio >= 0.6) { words = r.words; fonte = `whisper (${Math.round(r.ratio * 100)}% casadas)`; }
      else fonte = `estimativa (whisper casou só ${Math.round(r.ratio * 100)}%)`;
    }
    words = words.map(w => ({ word: w.word, start: +Math.max(t.start, w.start).toFixed(3), end: +Math.min(t.end, Math.max(w.start + 0.05, w.end)).toFixed(3) }));
    report.push({ id: b.id, bloco: b.bloco, palavras: words.length, fonte });
    all.push(...words);
  }
  return { words: all, report };
}
