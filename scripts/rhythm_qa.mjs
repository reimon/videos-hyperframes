// QA criativo de ritmo e variedade visual a partir de ritmo.json (ou video.json).
// Mede tempo até a primeira mudança, maior janela estática, variedade de cenas e
// repetições seguidas. Salva qa-ritmo.json e QA-RITMO.md na pasta do vídeo.
import fs from 'node:fs';
import path from 'node:path';
import { universalSafeZone } from './auto_frame.mjs';
import { loadBeatGrid, onBeatStats, SNAP_TOLERANCE, SPEECH_ANTICIPATION } from './beat_grid.mjs';

const r2 = (n) => Math.round(n * 100) / 100;

function loadRhythmData(dir) {
  const rhythmFile = path.join(dir, 'ritmo.json');
  if (fs.existsSync(rhythmFile)) {
    return JSON.parse(fs.readFileSync(rhythmFile, 'utf8'));
  }
  const v = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
  const duration = Number(v.duration ?? 0);
  const blocks = v.blocks ?? [];
  const scenes = blocks.map((b, i) => ({
    id: `block-${i}`,
    type: b.type,
    start: Number(b.start ?? 0),
    end: Number(b.end ?? duration),
  }));
  const events = scenes.map((s) => ({ t: s.start, kind: 'scene', label: s.type }));
  return { duration, scenes, events };
}

export function analyzeRhythm(dir) {
  const data = loadRhythmData(dir);
  const duration = Number(data.duration ?? 0);
  const scenes = data.scenes ?? [];
  const events = [...(data.events ?? [])]
    .filter((e) => Number.isFinite(Number(e.t)))
    .sort((a, b) => a.t - b.t);

  // Ignora t === 0 puro de abertura se houver evento logo depois, mas mantém o primeiro evento > 0 ou 0.
  const visualEvents = events.filter((e) => e.kind !== 'chapter');
  const firstEvent = visualEvents.find((e) => e.t > 0.01) ?? visualEvents[0] ?? null;
  const firstChangeSec = firstEvent ? r2(firstEvent.t) : r2(duration);

  // Calcula intervalos entre eventos visuais distintos (agrupando eventos a <= 0.15s).
  const times = [];
  for (const e of visualEvents) {
    if (!times.length || e.t - times.at(-1) > 0.15) times.push(e.t);
  }
  const gaps = [];
  let prev = 0;
  for (const t of times) {
    if (t > prev) gaps.push({ from: r2(prev), to: r2(t), span: r2(t - prev) });
    prev = t;
  }
  if (duration > prev) gaps.push({ from: r2(prev), to: r2(duration), span: r2(duration - prev) });

  const sortedGaps = [...gaps].sort((a, b) => b.span - a.span);
  const maxGap = sortedGaps[0] ?? { from: 0, to: r2(duration), span: r2(duration) };
  const avgGap = gaps.length ? r2(gaps.reduce((s, g) => s + g.span, 0) / gaps.length) : r2(duration);
  const beatsPerMin = duration > 0 ? r2((times.length / duration) * 60) : 0;

  // Variedade de cenas e repetições consecutivas.
  const uniqueTypes = [...new Set(scenes.map((s) => s.type))];
  let maxConsecutive = 0;
  let curRun = 0;
  let prevType = null;
  const repeatedRuns = [];
  for (const s of scenes) {
    if (s.type === prevType) {
      curRun += 1;
    } else {
      if (curRun >= 3) repeatedRuns.push({ type: prevType, count: curRun });
      prevType = s.type;
      curRun = 1;
    }
    if (curRun > maxConsecutive) maxConsecutive = curRun;
  }
  if (curRun >= 3) repeatedRuns.push({ type: prevType, count: curRun });

  const longGaps = gaps.filter((g) => g.span > 3.5);
  const punchCount = events.filter((e) => e.kind === 'punch').length;

  // Encaixe na grade de batidas (fala ou trilha): quantos eventos visuais caem perto de uma batida.
  let beatGrid = null, onBeat = { total: 0, onBeat: 0, pct: null, off: [] };
  try {
    beatGrid = loadBeatGrid(dir);
    onBeat = onBeatStats(visualEvents, beatGrid.times, beatGrid.source === 'fala' ? { early: SPEECH_ANTICIPATION } : {});
  } catch { /* sem legendas ou trilha: métrica fica indisponível */ }

  const warnings = [];
  if (firstChangeSec > 1.5) warnings.push(`Primeira mudança visual em ${firstChangeSec}s (meta <= 1.5s).`);
  if (maxGap.span > 3.5) warnings.push(`Maior janela sem mudança: ${maxGap.span}s (${maxGap.from}s a ${maxGap.to}s; meta <= 3.5s).`);
  if (maxConsecutive >= 3) warnings.push(`Tipo de cena repetido ${maxConsecutive} vezes seguidas.`);
  if (onBeat.pct != null && onBeat.total >= 5 && onBeat.pct < 50) warnings.push(`Só ${onBeat.pct}% dos eventos visuais caem na batida da ${beatGrid.source} (meta >= 50%).`);
  if (scenes.length >= 4 && uniqueTypes.length < 3) warnings.push(`Baixa variedade visual: apenas ${uniqueTypes.length} tipos em ${scenes.length} cenas.`);

  // Verificação de enquadramento e zonas seguras (Reels, TikTok e Shorts).
  const safeZoneNotes = [];
  const videoFile = path.join(dir, 'video.json');
  const safeZonesFile = path.join(dir, 'safe-zones.json');
  let safeZoneStatus = 'ok';
  if (fs.existsSync(videoFile)) {
    const v = JSON.parse(fs.readFileSync(videoFile, 'utf8'));
    const topHeight = Number(v.layout?.topHeight ?? 1080);
    const hasDyn = (v.scenes ?? []).some((s) => ['person-kinetic', 'broll-full', 'pip-demo', 'floating-overlay'].includes(s.type));
    const isCleanCap = v.captionStyle?.variant === 'clean';
    const capBottomY = topHeight + (isCleanCap && hasDyn ? 470 : 30) + 120;
    const univ = universalSafeZone(1080, 1920);
    const bottomDangerStart = 1920 - univ.bottom;
    if (capBottomY > bottomDangerStart) {
      safeZoneStatus = 'atencao';
      safeZoneNotes.push(`Legenda pode invadir a barra inferior de UI das plataformas (y≈${capBottomY}px > limite seguro ${bottomDangerStart}px).`);
    }
    if (v.recording && !v.framing?.auto && !fs.existsSync(safeZonesFile)) {
      safeZoneNotes.push('Enquadramento ainda não calibrado com frame:auto (rode npm run frame:auto -- <projeto>).');
    }
    const indexFile = path.join(dir, 'index.html');
    if (fs.existsSync(indexFile) && fs.readFileSync(indexFile, 'utf8').includes('id="safe-zone-guide"')) {
      safeZoneNotes.push('Guia visual de zona segura ativo em index.html (será removido automaticamente no render).');
    }
  }

  const report = {
    project: path.basename(dir),
    duration: r2(duration),
    sceneCount: scenes.length,
    uniqueSceneTypes: uniqueTypes,
    maxConsecutiveSameType: maxConsecutive,
    visualBeats: times.length,
    beatsPerMin,
    punchIns: punchCount,
    beatSource: beatGrid?.source ?? null,
    bpm: beatGrid?.bpm ?? null,
    onBeatPct: onBeat.pct,
    offBeat: onBeat.off.slice(0, 20),
    firstChangeSec,
    avgGapSec: avgGap,
    maxGap,
    longGaps,
    safeZoneStatus,
    safeZoneNotes,
    warnings,
    pass: warnings.length === 0,
  };

  fs.writeFileSync(path.join(dir, 'qa-ritmo.json'), JSON.stringify(report, null, 2) + '\n');
  const md = `# QA de Ritmo: ${report.project}

Resultado: **${report.pass ? 'APROVADO' : 'ATENÇÃO'}**

| Métrica | Valor | Meta |
|---|---|---|
| Duração | ${report.duration} s |  |
| Cenas | ${report.sceneCount} (${report.uniqueSceneTypes.join(', ') || 'nenhuma'}) | variedade >= 3 |
| Máximo repetido seguido | ${report.maxConsecutiveSameType} | < 3 |
| Eventos visuais | ${report.visualBeats} (${report.beatsPerMin} beats/min) | ~20 a 30/min |
| Eventos na batida (${report.beatSource === 'musica' ? `trilha ${report.bpm} BPM, ±${SNAP_TOLERANCE} s` : `fala, até ${SPEECH_ANTICIPATION} s antes`}) | ${report.onBeatPct == null ? 'n/d' : report.onBeatPct + '%'} | >= 50% |
| Punch-ins na gravação | ${report.punchIns} | ênfases-chave |
| Primeira mudança visual | ${report.firstChangeSec} s | <= 1,5 s |
| Intervalo médio entre mudanças | ${report.avgGapSec} s | <= 2,5 s |
| Maior intervalo sem mudança | ${report.maxGap.span} s (${report.maxGap.from} s a ${report.maxGap.to} s) | <= 3,5 s |
| Zonas seguras (Reels/TikTok/Shorts) | ${report.safeZoneStatus === 'ok' ? 'OK' : 'ATENÇÃO'} | sem invasão de UI |

## Alertas
${report.warnings.length ? report.warnings.map((w) => `- ${w}`).join('\n') : '- Nenhum alerta de ritmo ou repetição.'}

## Enquadramento e Zonas Seguras
${report.safeZoneNotes.length ? report.safeZoneNotes.map((n) => `- ${n}`).join('\n') : '- Enquadramento e margens seguras verificados sem alertas.'}

## Trechos acima de 3,5 s sem mudança
${report.longGaps.length ? report.longGaps.map((g) => `- ${g.from} s a ${g.to} s (${g.span} s)`).join('\n') : '- Nenhum.'}
`;
  fs.writeFileSync(path.join(dir, 'QA-RITMO.md'), md);
  return report;
}
