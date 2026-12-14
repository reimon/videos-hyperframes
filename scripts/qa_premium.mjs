// Revisão automática para entrega premium. Bloqueia o que não pode sair:
// marcador de roteiro na fala ou na legenda, quadro preto, falta de áudio, volume fora
// de -14 LUFS, pico acima de -1 dBTP, legenda fora do vídeo e duração longe do alvo.
// Congelamento de imagem vira aviso (tela gravada parada pode ser intencional).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const MARCADOR_RE = /\[(A CONFIRMAR|NOME|Nome|PROVA)[^\]]*\]|\*\*\[/;

function ff(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return r.stderr || '';
}

export function loudness(file) {
  const log = ff(['-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const tail = log.slice(log.lastIndexOf('Summary:'));
  const I = /I:\s*(-?[\d.]+)\s*LUFS/.exec(tail);
  const P = /Peak:\s*(-?[\d.]+|-inf)\s*dBFS/.exec(tail);
  return { lufs: I ? Number(I[1]) : null, truePeak: P ? (P[1] === '-inf' ? -Infinity : Number(P[1])) : null };
}

export function blackSegments(file) {
  const log = ff(['-i', file, '-vf', 'blackdetect=d=0.3:pix_th=0.08', '-an', '-f', 'null', '-']);
  return [...log.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)/g)].map(m => ({ start: +m[1], end: +m[2] }));
}

export function freezeSegments(file) {
  const log = ff(['-i', file, '-vf', 'freezedetect=n=0.002:d=2.5', '-an', '-f', 'null', '-']);
  const starts = [...log.matchAll(/freeze_start:\s*([\d.]+)/g)].map(m => +m[1]);
  const ends = [...log.matchAll(/freeze_end:\s*([\d.]+)/g)].map(m => +m[1]);
  return starts.map((s, i) => ({ start: s, end: ends[i] ?? null }));
}

function probe(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`Não consegui ler ${file}`);
  const j = JSON.parse(r.stdout);
  const v = j.streams.find(s => s.codec_type === 'video');
  return { duration: Number(j.format.duration), width: v?.width, height: v?.height, hasAudio: j.streams.some(s => s.codec_type === 'audio') };
}

// Só o texto: checa marcadores na fala, nas legendas e nas cenas.
export function checkText({ blocos = [], captions = [], scenes = [] }) {
  const falhas = [];
  for (const b of blocos) if (MARCADOR_RE.test(b.fala) || MARCADOR_RE.test(b.falaVoz || '')) falhas.push(`Marcador de roteiro na fala do bloco ${b.id}: "${b.fala.slice(0, 80)}"`);
  const legenda = captions.flatMap(c => c.words || []).map(w => w.word).join(' ');
  if (MARCADOR_RE.test(legenda)) falhas.push('Marcador de roteiro dentro das legendas.');
  const textoCenas = JSON.stringify(scenes);
  if (MARCADOR_RE.test(textoCenas)) falhas.push('Marcador de roteiro dentro do texto das cenas.');
  return falhas;
}

export function runQa({ projectDir, videoFile = null, duracaoAlvo = null, orientation = null }) {
  const falhas = [];
  const avisos = [];
  const ok = [];
  const read = f => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
  const vj = read(path.join(projectDir, 'video.json')) || {};
  const leg = read(path.join(projectDir, 'legendas.json')) || {};
  const vsl = read(path.join(projectDir, 'vsl-blocos.json')) || {};
  const captions = leg.captions || vj.captions || [];
  falhas.push(...checkText({ blocos: vsl.blocos || [], captions, scenes: vj.scenes || [] }));
  if (!captions.length) falhas.push('Sem legendas.');
  if (leg.reviewed !== true) avisos.push('legendas.json ainda não foi marcado como revisado ("reviewed": true).');

  const alvo = duracaoAlvo ?? vsl.duracaoAlvo ?? null;
  const orient = orientation ?? vsl.orientation ?? null;
  if (videoFile) {
    const info = probe(videoFile);
    ok.push(`Arquivo: ${path.basename(videoFile)} · ${info.width}×${info.height} · ${info.duration.toFixed(2)} s`);
    if (!info.hasAudio) falhas.push('O vídeo não tem áudio.');
    if (orient) {
      const want = orient === 'landscape' ? [1920, 1080] : [1080, 1920];
      if (info.width !== want[0] || info.height !== want[1]) falhas.push(`Resolução ${info.width}×${info.height}; esperado ${want[0]}×${want[1]} (${orient}).`);
    }
    if (alvo) {
      const desvio = (info.duration - alvo) / alvo;
      if (Math.abs(desvio) > 0.15) falhas.push(`Duração ${info.duration.toFixed(1)} s, alvo ${alvo} s (${Math.round(desvio * 100)}%).`);
      else if (Math.abs(desvio) > 0.08) avisos.push(`Duração ${info.duration.toFixed(1)} s, alvo ${alvo} s (${Math.round(desvio * 100)}%).`);
    }
    const lastCaption = captions.at(-1)?.end ?? 0;
    if (lastCaption > info.duration + 0.05) falhas.push(`Legenda termina em ${lastCaption.toFixed(2)} s, depois do fim do vídeo.`);
    if (info.hasAudio) {
      const l = loudness(videoFile);
      if (l.lufs === null) avisos.push('Não consegui medir o volume.');
      else if (l.lufs < -15.5 || l.lufs > -12.5) falhas.push(`Volume ${l.lufs} LUFS; alvo -14 (rode npm run audio:master).`);
      else ok.push(`Volume ${l.lufs} LUFS.`);
      if (l.truePeak !== null && l.truePeak > -1) falhas.push(`Pico ${l.truePeak} dBTP; máximo -1.`);
    }
    const pretos = blackSegments(videoFile);
    if (pretos.length) falhas.push(`Quadro preto em: ${pretos.map(p => `${p.start.toFixed(1)}–${p.end.toFixed(1)} s`).join(', ')}.`);
    const congelados = freezeSegments(videoFile);
    if (congelados.length) avisos.push(`Imagem parada por mais de 2,5 s em: ${congelados.map(p => `${p.start.toFixed(1)} s`).join(', ')}. Confira se é tela gravada.`);
  } else avisos.push('Sem arquivo renderizado: só o texto foi conferido. Passe o MP4 exportado para a revisão completa.');

  // Buraco de legenda durante a fala de um bloco.
  for (const t of vsl.tempos || []) {
    const ws = captions.flatMap(c => c.words || []).filter(w => w.start >= t.start - 0.05 && w.end <= t.end + 0.05);
    for (let i = 1; i < ws.length; i++) if (ws[i].start - ws[i - 1].end > 2) avisos.push(`Legenda some por ${(ws[i].start - ws[i - 1].end).toFixed(1)} s no bloco ${t.id}.`);
  }

  const aprovado = falhas.length === 0;
  const md = [
    `# Revisão premium ${aprovado ? 'APROVADA' : 'REPROVADA'}`, '',
    ...(falhas.length ? ['## Bloqueia a entrega', ...falhas.map(f => `- ${f}`), ''] : []),
    ...(avisos.length ? ['## Conferir', ...avisos.map(f => `- ${f}`), ''] : []),
    ...(ok.length ? ['## OK', ...ok.map(f => `- ${f}`), ''] : []),
  ].join('\n');
  fs.writeFileSync(path.join(projectDir, 'QA-PREMIUM.md'), md + '\n');
  return { aprovado, falhas, avisos, ok, md };
}
