// Trilha da pessoa (personTrack): mudanças na gravação presas às palavras da fala.
//
// Cada entrada de video.json.personTrack tem uma janela (from/to ou at) e UMA operação:
//   grade    → cor e luz da gravação, por filtro CSS animado no GSAP (sem custo, aplicado no build)
//   set      → troca de cenário             (requer recorte + fundo; gerado fora do build)
//   face     → melhoria de rosto            (API paga; só estimada por `npm run custo`)
//   wardrobe → troca de roupa ou personagem (API paga; só estimada)
//   avatar   → avatar falante               (API paga; só estimada)
//
// Âncoras aceitas em from/to/at:
//   número           → segundos
//   "word:N"         → início da N-ésima palavra (1 = primeira) das legendas
//   "word:N:end"     → fim da N-ésima palavra
//   {"palavra":"agora","ocorrencia":2,"borda":"start"|"end"} → por texto, sem acentos ou pontuação
//   "start" / "end"  → início ou fim do vídeo

export const PERSON_OPS = ['grade', 'set', 'face', 'wardrobe', 'avatar'];
export const FREE_OPS = new Set(['grade']);

// brightness, contrast, saturate, sepia, hue-rotate(deg): mesma estrutura em todos para o GSAP interpolar.
export const GRADE_PRESETS = {
  natural: [1, 1, 1, 0, 0],
  quente: [1.03, 1.04, 1.08, 0.18, -8],
  frio: [1.01, 1.05, 0.95, 0.1, 165],
  contraste: [1, 1.18, 1.06, 0, 0],
  suave: [1.06, 0.92, 0.94, 0.04, 0],
  vivo: [1.03, 1.08, 1.28, 0, 0],
  pb: [1.02, 1.12, 0, 0, 0],
  cinema: [0.96, 1.12, 0.88, 0.12, -6],
};

const NEUTRAL = GRADE_PRESETS.natural;
const r3 = (n) => Math.round(n * 1000) / 1000;

export const filterString = ([b, c, s, sep, hue]) =>
  `brightness(${r3(b)}) contrast(${r3(c)}) saturate(${r3(s)}) sepia(${r3(sep)}) hue-rotate(${r3(hue)}deg)`;

const normWord = (w) =>
  String(w ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}-]/gu, '');

export function captionWords(c) {
  return (c.captions ?? [])
    .flatMap((g) => g.words ?? [])
    .map((w) => ({ word: String(w.word ?? w.text ?? '').trim(), start: Number(w.start), end: Number(w.end) }))
    .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end));
}

export function resolveAnchor(anchor, words, duration, label = 'âncora') {
  if (anchor === 'start') return 0;
  if (anchor === 'end') return duration;
  if (typeof anchor === 'number') {
    if (!Number.isFinite(anchor)) throw new Error(`${label}: número inválido`);
    return Math.min(Math.max(anchor, 0), duration);
  }
  if (typeof anchor === 'string') {
    const m = /^word:(\d+)(?::(start|end))?$/.exec(anchor.trim());
    if (!m) throw new Error(`${label}: use segundos, "word:N", "word:N:end" ou {"palavra":...} (recebido ${JSON.stringify(anchor)})`);
    const idx = Number(m[1]);
    if (idx < 1 || idx > words.length) throw new Error(`${label}: "${anchor}" fora das ${words.length} palavras das legendas`);
    const w = words[idx - 1];
    return m[2] === 'end' ? w.end : w.start;
  }
  if (anchor && typeof anchor === 'object' && anchor.palavra != null) {
    const target = normWord(anchor.palavra);
    const nth = Number(anchor.ocorrencia ?? 1);
    const hits = words.filter((w) => normWord(w.word) === target);
    if (hits.length < nth) {
      throw new Error(`${label}: a palavra "${anchor.palavra}" aparece ${hits.length} vez(es) nas legendas; pedida a ocorrência ${nth}`);
    }
    const w = hits[nth - 1];
    return anchor.borda === 'end' ? w.end : w.start;
  }
  throw new Error(`${label}: âncora ausente ou inválida`);
}

function gradeValues(spec, label) {
  if (typeof spec === 'string') {
    const preset = GRADE_PRESETS[spec];
    if (!preset) throw new Error(`${label}: preset de cor desconhecido "${spec}". Disponíveis: ${Object.keys(GRADE_PRESETS).join(', ')}`);
    return preset;
  }
  if (spec && typeof spec === 'object') {
    const base = spec.preset ? gradeValues(spec.preset, label) : NEUTRAL;
    const pick = (key, i, min, max) => {
      if (spec[key] == null) return base[i];
      const v = Number(spec[key]);
      if (!Number.isFinite(v) || v < min || v > max) throw new Error(`${label}: ${key} deve estar entre ${min} e ${max}`);
      return v;
    };
    return [pick('brilho', 0, 0.5, 1.5), pick('contraste', 1, 0.5, 1.6), pick('saturacao', 2, 0, 2), pick('sepia', 3, 0, 1), pick('matiz', 4, -180, 180)];
  }
  throw new Error(`${label}: "grade" precisa ser um preset ou um objeto`);
}

// Converte video.json.personTrack em janelas em segundos, validando âncoras e operações.
export function normalizePersonTrack(c) {
  const track = c.personTrack ?? [];
  if (!Array.isArray(track)) throw new Error('personTrack precisa ser uma lista.');
  const duration = Number(c.duration);
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('personTrack: duração do vídeo inválida.');
  const words = captionWords(c);
  const out = track.map((entry, i) => {
    const label = `personTrack[${i}]`;
    const ops = PERSON_OPS.filter((op) => entry[op] != null);
    if (ops.length !== 1) throw new Error(`${label}: informe exatamente uma operação entre ${PERSON_OPS.join(', ')} (encontradas: ${ops.join(', ') || 'nenhuma'})`);
    const op = ops[0];
    let start, end;
    if (entry.range === 'all') {
      start = 0;
      end = duration;
    } else if (entry.at != null) {
      start = resolveAnchor(entry.at, words, duration, `${label}.at`);
      end = entry.to != null ? resolveAnchor(entry.to, words, duration, `${label}.to`) : duration;
    } else {
      start = resolveAnchor(entry.from ?? 'start', words, duration, `${label}.from`);
      end = resolveAnchor(entry.to ?? 'end', words, duration, `${label}.to`);
    }
    if (!(end > start)) throw new Error(`${label}: o fim (${r3(end)} s) precisa vir depois do início (${r3(start)} s)`);
    const transition = entry.transicao == null ? 0.6 : Number(entry.transicao);
    if (!Number.isFinite(transition) || transition < 0 || transition > 3) throw new Error(`${label}: transicao deve estar entre 0 e 3 segundos`);
    const item = { index: i, op, start: r3(start), end: r3(end), seconds: r3(end - start), spec: entry[op], transition, free: FREE_OPS.has(op), note: entry.nota ?? null };
    if (op === 'grade') item.values = gradeValues(entry.grade, `${label}.grade`);
    return item;
  });
  const grades = out.filter((e) => e.op === 'grade').sort((a, b) => a.start - b.start);
  for (let k = 1; k < grades.length; k++) {
    if (grades.at(k).start < grades.at(k - 1).end) {
      throw new Error(`personTrack: janelas de "grade" sobrepostas (entradas ${grades.at(k - 1).index} e ${grades.at(k).index})`);
    }
  }
  return out;
}

// Linhas de timeline GSAP (seek-safe) para as operações sem custo. Retorna também eventos para o QA de ritmo.
export function personTrackTimeline(entries, duration, target = '#recording') {
  const lines = [];
  const events = [];
  const J = JSON.stringify;
  const neutral = filterString(NEUTRAL);
  entries
    .filter((e) => e.op === 'grade')
    .forEach((e) => {
      const look = filterString(e.values);
      const tIn = Math.min(e.transition, e.seconds / 2);
      lines.push(`tl.fromTo(${J(target)},{filter:${J(neutral)}},{filter:${J(look)},duration:${r3(Math.max(tIn, 0.001))},ease:'power1.inOut',immediateRender:false},${r3(e.start)});`);
      if (e.end < duration) {
        const tOut = Math.min(e.transition, e.seconds / 2);
        lines.push(`tl.fromTo(${J(target)},{filter:${J(look)}},{filter:${J(neutral)},duration:${r3(Math.max(tOut, 0.001))},ease:'power1.inOut',immediateRender:false},${r3(Math.max(e.start + tIn, e.end - tOut))});`);
      }
      events.push({ t: e.start, kind: 'look', label: typeof e.spec === 'string' ? e.spec : 'grade' });
    });
  return { lines, events, pending: entries.filter((e) => !e.free) };
}
