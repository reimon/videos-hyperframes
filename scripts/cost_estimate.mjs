// Orçamento das operações pagas da trilha da pessoa (personTrack), sem chamar nenhuma API.
// Preços e margens vêm de config/precos-api.json, editável quando os fornecedores mudarem a tabela.
import fs from 'node:fs';
import path from 'node:path';
import { normalizePersonTrack } from './person_track.mjs';

const r2 = (n) => Math.round(n * 100) / 100;

export function loadPrices(root) {
  const file = path.join(root, 'config', 'precos-api.json');
  if (!fs.existsSync(file)) throw new Error(`Tabela de preços ausente: ${file}`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function model(prices, id, label) {
  const m = prices.modelos?.[id];
  if (!m || !Number.isFinite(Number(m.usdPorSegundo))) {
    throw new Error(`${label}: modelo "${id}" não está em config/precos-api.json. Disponíveis: ${Object.keys(prices.modelos ?? {}).join(', ')}`);
  }
  return { id, ...m, usdPorSegundo: Number(m.usdPorSegundo) };
}

const pickModel = (spec, fallback) => (spec && typeof spec === 'object' && spec.modelo) || fallback;

// Devolve as linhas do orçamento de uma entrada já normalizada.
function lineItems(entry, prices) {
  const label = `personTrack[${entry.index}]`;
  const mRosto = Number(prices.margens?.rosto ?? 1);
  const mGerado = Number(prices.margens?.gerado ?? 1);
  const P = prices.padroes ?? {};
  const items = [];
  const perSecond = (id, seconds, margin, what) => {
    const m = model(prices, id, label);
    items.push({ what, model: id, seconds: r2(seconds), base: r2(m.usdPorSegundo * seconds), margin, total: r2(m.usdPorSegundo * seconds * margin) });
  };
  switch (entry.op) {
    case 'grade':
      items.push({ what: 'cor e luz (filtro no HyperFrames)', model: 'local', seconds: entry.seconds, base: 0, margin: 1, total: 0 });
      break;
    case 'face':
      perSecond(pickModel(entry.spec, P.face), entry.seconds, mRosto, 'melhorar o rosto');
      break;
    case 'wardrobe': {
      perSecond(pickModel(entry.spec, P.wardrobe), entry.seconds, mGerado, 'trocar roupa ou personagem');
      const lip = entry.spec && typeof entry.spec === 'object' ? entry.spec.lipSync : undefined;
      if (lip !== false) perSecond(P.lipSync, entry.seconds, mGerado, 'sincronia labial após a troca');
      break;
    }
    case 'avatar':
      perSecond(pickModel(entry.spec, P.avatar), entry.seconds, mGerado, 'avatar falante');
      break;
    case 'set': {
      const modo = entry.spec && typeof entry.spec === 'object' ? entry.spec.modo ?? 'composicao' : 'composicao';
      if (modo === 'composicao') {
        const m = model(prices, pickModel(entry.spec, P.setFundo), label);
        const secs = Number(m.segundosPorFundo ?? 5);
        items.push({ what: 'fundo do cenário (loop gerado, pessoa recortada)', model: m.id, seconds: secs, base: r2(m.usdPorSegundo * secs), margin: mGerado, total: r2(m.usdPorSegundo * secs * mGerado) });
      } else if (modo === 'gerado') {
        perSecond(pickModel(entry.spec, P.wardrobe), entry.seconds, mGerado, 'cenário regenerado junto com a pessoa');
      } else {
        throw new Error(`${label}: set.modo deve ser "composicao" ou "gerado"`);
      }
      break;
    }
    default:
      throw new Error(`${label}: operação sem preço: ${entry.op}`);
  }
  return items;
}

export function estimateProjectCost(projectDir, root) {
  const c = JSON.parse(fs.readFileSync(path.join(projectDir, 'video.json'), 'utf8'));
  const legendas = path.join(projectDir, 'legendas.json');
  if (fs.existsSync(legendas)) c.captions = JSON.parse(fs.readFileSync(legendas, 'utf8')).captions ?? c.captions;
  const prices = loadPrices(root);
  const entries = normalizePersonTrack(c);
  const lines = entries.flatMap((e) => lineItems(e, prices).map((it) => ({ entry: e.index, op: e.op, start: e.start, end: e.end, ...it })));
  const total = r2(lines.reduce((s, l) => s + l.total, 0));
  return { project: path.basename(projectDir), duration: Number(c.duration), moeda: prices.moeda ?? 'USD', verificadoEm: prices.verificadoEm, margens: prices.margens, lines, total };
}

export function formatCostReport(rep) {
  const out = [];
  out.push(`Orçamento de API para ${rep.project} (${r2(rep.duration)} s), preços verificados em ${rep.verificadoEm}:`);
  if (!rep.lines.length) {
    out.push('  personTrack vazio: nada a orçar.');
  } else {
    for (const l of rep.lines) {
      const custo = l.total === 0 ? 'sem custo' : `${rep.moeda} ${l.total.toFixed(2)} (base ${l.base.toFixed(2)} x margem ${l.margin})`;
      out.push(`  [${l.entry}] ${l.start}-${l.end}s ${l.what}, ${l.model}, ${l.seconds}s: ${custo}`);
    }
  }
  out.push(`  Total estimado: ${rep.moeda} ${rep.total.toFixed(2)}`);
  out.push('  Nenhuma API foi chamada. Preços em config/precos-api.json; confirme com os fornecedores antes de gerar.');
  return out.join('\n');
}
