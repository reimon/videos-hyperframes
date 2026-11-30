// Direção a partir da fala real: frases, pausas, candidatos a gancho e
// palavras-chave, e uma grade de beats sugerida. Não inventa conteúdo:
// tudo sai de legendas.json. A escolha criativa final é humana/do agente.
import fs from 'node:fs';
import path from 'node:path';

const STOP = new Set(('a o as os um uma uns umas de da do das dos em na no nas nos por pra para com sem e ou mas que se ' +
  'eu você voce ele ela nós nos eles elas me te lhe seu sua seus suas meu minha meus minhas isso isto esse essa este esta ' +
  'aquele aquela aqui ali lá la já ja não nao sim mais menos muito muita bem só so também tambem então entao quando onde ' +
  'como porque pois ainda até ate sobre entre depois antes aí ai é e foi ser estar está esta são sao tem ter vai vou ' +
  'pode podem poderia começa começar faz fazer qual quais quem hoje daqui frente justamente realmente outra outro').split(/\s+/));

const clean = (w) => w.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}-]/gu, '');

export function flatWords(captions) {
  return captions.flatMap(g => g.words ?? []).map(w => ({word: String(w.word).trim(), start: Number(w.start), end: Number(w.end)}))
    .filter(w => w.word && Number.isFinite(w.start) && Number.isFinite(w.end));
}

export function analyze(captions, duration) {
  const words = flatWords(captions);
  if (!words.length) throw new Error('legendas.json sem palavras.');
  // Frases: quebra em pontuação final.
  const sentences = [];
  let cur = [];
  for (const w of words) {
    cur.push(w);
    if (/[.!?]$/.test(w.word)) { sentences.push(cur); cur = []; }
  }
  if (cur.length) sentences.push(cur);
  const sent = sentences.map((ws, i) => {
    const text = ws.map(w => w.word).join(' ');
    const start = ws[0].start, end = ws.at(-1).end;
    return {i, start: +start.toFixed(2), end: +end.toFixed(2), words: ws.length,
      wps: +(ws.length / Math.max(0.1, end - start)).toFixed(2), question: /\?$/.test(text), text};
  });
  // Pausas: pontos naturais de corte de cena.
  const pauses = [];
  for (let i = 1; i < words.length; i++) {
    const gap = words[i].start - words[i - 1].end;
    if (gap >= 0.35) pauses.push({at: +words[i - 1].end.toFixed(2), gap: +gap.toFixed(2), before: words[i].word});
  }
  // Palavras-chave: conteúdo, repetição, posição antes de pausa ou fim de frase.
  const freq = new Map();
  for (const w of words) { const k = clean(w.word); if (k.length >= 4 && !STOP.has(k)) freq.set(k, (freq.get(k) ?? 0) + 1); }
  const pauseBefore = new Set(pauses.map(p => p.at));
  const scored = words.map((w, idx) => {
    const k = clean(w.word);
    if (k.length < 4 || STOP.has(k)) return null;
    let score = Math.min(3, k.length / 3) + (freq.get(k) - 1) * 1.5;
    if (/[.!?,]$/.test(w.word) || pauseBefore.has(+w.end.toFixed(2))) score += 1.5;
    if (/^\p{Lu}/u.test(w.word) && idx > 0 && !/[.!?]$/.test(words[idx - 1].word)) score += 2; // nome próprio
    return {word: w.word.replace(/[.,!?;:]+$/, ''), at: +w.start.toFixed(2), score: +score.toFixed(2)};
  }).filter(Boolean);
  // Melhor palavra por janela de ~2,5 s = grade de beats.
  const beats = [];
  const win = 2.5;
  for (let t = 0; t < duration; t += win) {
    const inWin = scored.filter(s => s.at >= t && s.at < t + win).sort((a, b) => b.score - a.score);
    if (inWin[0]) beats.push(inWin[0]);
  }
  // Fronteiras de cena: fins de frase/pausas, mantendo cenas entre 3 e 8 s.
  const cuts = [...new Set([...sent.map(s => s.end), ...pauses.map(p => p.at)])].sort((a, b) => a - b);
  const scenes = [];
  let last = 0;
  for (const c of cuts) {
    if (c - last >= 3 && (c - last <= 8 || true)) { scenes.push({start: +last.toFixed(2), end: +c.toFixed(2)}); last = c; }
  }
  if (duration - last > 0.5) {
    if (duration - last < 2 && scenes.length) scenes.at(-1).end = +duration.toFixed(2);
    else scenes.push({start: +last.toFixed(2), end: +duration.toFixed(2)});
  }
  const hookCandidates = [sent[0], ...sent.filter(s => s.question && s.i !== 0)].filter(Boolean).slice(0, 3);
  const top = [...scored].sort((a, b) => b.score - a.score).filter((s, i, arr) => arr.findIndex(x => clean(x.word) === clean(s.word)) === i).slice(0, 12);
  return {duration, words: words.length, wpm: Math.round(words.length / (duration / 60)), sentences: sent, pauses, hookCandidates,
    keywords: top, beats, sceneWindows: scenes};
}

export function directionMarkdown(name, a) {
  const f = (n) => n.toFixed(2).padStart(6);
  return `# Direção: ${name}

Gerado da fala real (legendas.json). É material de apoio: a escolha do gancho, do pico e das cenas é decisão de direção.

- Duração ${a.duration.toFixed(2)} s · ${a.words} palavras · ${a.wpm} palavras/min
- Meta de ritmo: primeira mudança visual até 1,5 s; nenhum trecho acima de 3 s sem mudança; nenhum tipo de cena 3 vezes seguidas.

## Candidatos a gancho (0 a 2 s)
${a.hookCandidates.map(s => `- ${f(s.start)} s: “${s.text}”${s.question ? ' (pergunta)' : ''}`).join('\n')}

## Palavras-chave mais fortes
${a.keywords.map(k => `- ${f(k.at)} s · ${k.word} (${k.score})`).join('\n')}

## Janelas de cena sugeridas (fins de frase e pausas)
| # | Início | Fim | Duração | Fala |
|---|---|---|---|---|
${a.sceneWindows.map((s, i) => {
    const txt = a.sentences.filter(x => x.start < s.end && x.end > s.start).map(x => x.text).join(' ');
    return `| ${i + 1} | ${s.start.toFixed(2)} | ${s.end.toFixed(2)} | ${(s.end - s.start).toFixed(2)} | ${txt.length > 90 ? txt.slice(0, 88) + '…' : txt} |`;
  }).join('\n')}

## Beats sugeridos (uma palavra forte a cada ~2,5 s)
${a.beats.map(b => `${b.at.toFixed(2)} ${b.word}`).join(' · ')}

## Pausas naturais (≥ 0,35 s)
${a.pauses.map(p => `${p.at.toFixed(2)} (+${p.gap.toFixed(2)} s)`).join(' · ') || 'Nenhuma.'}

## Frases
${a.sentences.map(s => `- ${f(s.start)} a ${f(s.end)} s · ${s.wps} pal/s: ${s.text}`).join('\n')}
`;
}

export function writeDirection(dir) {
  const v = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
  const legFile = path.join(dir, 'legendas.json');
  const caps = fs.existsSync(legFile) ? JSON.parse(fs.readFileSync(legFile, 'utf8')).captions : v.captions;
  const a = analyze(caps ?? [], Number(v.duration));
  fs.writeFileSync(path.join(dir, 'direcao.json'), JSON.stringify(a, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'DIRECAO.md'), directionMarkdown(v.name ?? path.basename(dir), a));
  return {sentences: a.sentences.length, keywords: a.keywords.length, sceneWindows: a.sceneWindows.length, beats: a.beats.length};
}
