// Gerador automático de rascunho de cenas (scenes + punchIns + keywords)
// a partir de direcao.json / legendas.json reais, sem inventar conteúdo.
// Garante variedade visual (< 3 cenas iguais), primeira mudança <= 1,5 s e
// eventos internos para manter janelas estáticas <= 3,5 s no QA de ritmo.
import fs from 'node:fs';
import path from 'node:path';
import { writeDirection, flatWords } from './direction.mjs';

const r2 = (n) => Math.round(n * 100) / 100;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function splitIntoChunks(text, maxChunks = 3) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const count = Math.min(maxChunks, Math.max(1, Math.ceil(words.length / 4)));
  const size = Math.ceil(words.length / count);
  const out = [];
  for (let i = 0; i < words.length; i += size) {
    out.push(words.slice(i, i + size).join(' '));
  }
  return out;
}

function wordsInWindow(allWords, start, end) {
  return allWords.filter((w) => w.start >= start - 0.05 && w.start < end);
}

function pickKeywordsInWindow(keywords, winWords, start, end, limit = 2) {
  const kwSet = new Set(keywords.map((k) => k.word.toLowerCase()));
  const found = [];
  for (const w of winWords) {
    const clean = w.word.replace(/[.,!?;:]+$/, '');
    if (clean.length >= 4 && kwSet.has(clean.toLowerCase()) && !found.some((x) => x.text.toLowerCase() === clean.toLowerCase())) {
      found.push({ text: clean, at: r2(clamp(w.start, start + 0.15, end - 0.15)) });
      if (found.length >= limit) break;
    }
  }
  return found;
}

export function buildDraftPlan({ direction, captions, duration, badge = 'ESTÚDIO', landscape = false }) {
  const allWords = flatWords(captions ?? []);
  const windows = (direction.sceneWindows ?? []).filter((w) => w.end > w.start + 0.3);
  if (!windows.length) {
    throw new Error('direcao.json sem janelas de cena válidas. Revise legendas.json antes.');
  }

  // Normaliza fronteiras contínuas cobrindo 0..duration sem sobreposição ou duração nula
  const dur = Math.floor(Number(duration) * 1000) / 1000;
  const rawWindows = windows
    .map((w, idx) => ({
      start: idx === 0 ? 0 : r2(windows[idx - 1].end),
      end: idx === windows.length - 1 ? dur : r2(Math.min(dur, w.end)),
    }))
    .filter((w) => w.end - w.start >= 0.4);
  const normWindows = rawWindows.length ? rawWindows : [{ start: 0, end: dur }];
  normWindows[0].start = 0;
  for (let i = 1; i < normWindows.length; i++) normWindows[i].start = normWindows[i - 1].end;
  normWindows[normWindows.length - 1].end = dur;

  // Em 16:9 não há cena de tela cheia: a pessoa fica sempre na coluna da direita.
  const middleCycle = landscape ? ['statement', 'list', 'flow', 'swap'] : ['statement', 'list', 'flow', 'person-kinetic', 'swap'];
  const scenes = [];
  const punchIns = [];
  let prevType = null;

  normWindows.forEach((win, idx) => {
    const start = win.start;
    const end = win.end;
    const span = Math.max(0.5, end - start);
    const winWords = wordsInWindow(allWords, start, end);
    const fullText = winWords.map((w) => w.word).join(' ').trim() ||
      (direction.sentences ?? []).filter((s) => s.start < end && s.end > start).map((s) => s.text).join(' ').trim() ||
      'Continue acompanhando.';
    const marks = pickKeywordsInWindow(direction.keywords ?? [], winWords, start, end, 2);

    if (idx === 0) {
      // Abertura: hook com primeira mudança <= 0.35s
      const chunks = splitIntoChunks(fullText, span > 4 ? 3 : 2);
      const lines = chunks.map((txt, k) => ({
        text: txt,
        at: r2(clamp(start + 0.25 + k * Math.min(1.6, (span - 0.6) / Math.max(1, chunks.length)), start + 0.15, end - 0.25)),
        ...(k === chunks.length - 1 ? { accent: true } : {}),
      }));
      scenes.push({
        type: 'hook',
        start,
        end,
        eyebrow: String(badge).toUpperCase(),
        lines,
      });
      prevType = 'hook';
      return;
    }

    if (idx === normWindows.length - 1 && normWindows.length >= 3) {
      // Fechamento: cta
      const chunks = splitIntoChunks(fullText, 2);
      const lines = chunks.map((txt, k) => ({
        text: txt,
        at: r2(clamp(start + 0.2 + k * Math.min(1.8, (span - 0.8) / Math.max(1, chunks.length)), start + 0.15, end - 0.5)),
        ...(k === chunks.length - 1 ? { accent: true } : {}),
      }));
      scenes.push({
        type: 'cta',
        start,
        end,
        eyebrow: 'PRÓXIMO PASSO',
        lines,
        button: {
          text: String(badge),
          at: r2(clamp(end - Math.min(1.6, span * 0.35), start + 0.5, end - 0.25)),
        },
      });
      prevType = 'cta';
      return;
    }

    // Seleciona tipo variado (nunca igual ao anterior)
    let type = middleCycle[(idx - 1) % middleCycle.length];
    if (type === prevType) {
      type = middleCycle[idx % middleCycle.length];
    }

    const chunks = splitIntoChunks(fullText, span > 5.5 ? 3 : 2);
    if (type === 'list' && chunks.length >= 2) {
      scenes.push({
        type: 'list',
        start,
        end,
        eyebrow: 'PONTOS DA FALA',
        dimPrevious: true,
        items: chunks.map((txt, k) => ({
          text: txt,
          at: r2(clamp(start + 0.3 + k * Math.min(2.1, (span - 0.7) / chunks.length), start + 0.2, end - 0.25)),
        })),
      });
    } else if (type === 'flow' && chunks.length >= 2) {
      scenes.push({
        type: 'flow',
        start,
        end,
        eyebrow: 'SEQUÊNCIA',
        nodes: chunks.map((txt, k) => ({
          text: txt,
          at: r2(clamp(start + 0.25 + k * Math.min(2.0, (span - 0.7) / chunks.length), start + 0.2, end - 0.25)),
          ...(k === chunks.length - 1 ? { accent: true } : {}),
        })),
      });
    } else if (type === 'swap' && chunks.length >= 2) {
      const midAt = r2(clamp(start + span * 0.48, start + 0.8, end - 0.5));
      scenes.push({
        type: 'swap',
        start,
        end,
        eyebrow: 'VIRADA',
        from: { text: chunks[0], at: r2(start + 0.2) },
        to: { text: chunks.slice(1).join(' '), at: midAt },
      });
    } else if (type === 'person-kinetic') {
      scenes.push({
        type: 'person-kinetic',
        start,
        end,
        eyebrow: 'DESTAQUE',
        lines: chunks.map((txt, k) => ({
          text: txt,
          at: r2(clamp(start + 0.2 + k * Math.min(1.9, (span - 0.6) / Math.max(1, chunks.length)), start + 0.15, end - 0.25)),
          ...(k === chunks.length - 1 ? { accent: true } : {}),
        })),
      });
    } else {
      type = 'statement';
      scenes.push({
        type: 'statement',
        start,
        end,
        eyebrow: 'IDEIA CENTRAL',
        text: fullText.length > 110 ? `${fullText.slice(0, 107).trim()}...` : fullText,
        at: r2(start + 0.2),
        ...(marks.length ? { marks } : {}),
      });
    }

    // Garante punch-ins periódicos para manter ritmo dinâmico em janelas longas (> 3.2s)
    if (span > 3.2) {
      let t = start + 2.4;
      while (t < end - 0.9) {
        punchIns.push({
          at: r2(t),
          scale: punchIns.length % 2 === 0 ? 1.08 : 1.1,
          hold: r2(Math.min(1.8, Math.max(0.8, end - t - 0.8))),
        });
        t += 2.8;
      }
    }

    prevType = type;
  });

  const keywords = (direction.keywords ?? []).slice(0, 10).map((k) => k.word);
  return { scenes, punchIns, keywords };
}

export function draftScenesForProject(projectDir, opts = {}) {
  const videoJsonPath = path.join(projectDir, 'video.json');
  if (!fs.existsSync(videoJsonPath)) {
    throw new Error(`video.json não encontrado em ${projectDir}`);
  }
  const c = JSON.parse(fs.readFileSync(videoJsonPath, 'utf8'));
  const dirFile = path.join(projectDir, 'direcao.json');
  if (!fs.existsSync(dirFile)) {
    writeDirection(projectDir);
  }
  const direction = JSON.parse(fs.readFileSync(dirFile, 'utf8'));
  const legFile = path.join(projectDir, 'legendas.json');
  const captions = fs.existsSync(legFile) ? JSON.parse(fs.readFileSync(legFile, 'utf8')).captions : c.captions;

  const plan = buildDraftPlan({
    direction,
    captions,
    duration: Number(c.duration),
    badge: c.badge ?? c.name ?? 'ESTÚDIO',
    landscape: c.layout?.orientation === 'landscape',
  });

  let backupPath = null;
  if (!opts.dryRun) {
    const workDir = path.join(projectDir, 'work');
    fs.mkdirSync(workDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    backupPath = path.join(workDir, `video-before-draft-${stamp}.json`);
    fs.copyFileSync(videoJsonPath, backupPath);

    c.composition = 'scenes';
    c.scenes = plan.scenes;
    c.punchIns = plan.punchIns;
    c.captionStyle = {
      maxWords: 3,
      maxChars: 24,
      fontSize: 48,
      pause: 0.3,
      ...(c.captionStyle ?? {}),
      keywords: plan.keywords,
    };
    fs.writeFileSync(videoJsonPath, JSON.stringify(c, null, 2) + '\n');
  }

  return {
    sceneCount: plan.scenes.length,
    uniqueTypes: [...new Set(plan.scenes.map((s) => s.type))],
    punchIns: plan.punchIns.length,
    keywords: plan.keywords.length,
    backupPath,
    applied: !opts.dryRun,
  };
}
