// Registro do que cada vídeo gastou: chamadas de IA (roteiro, cenas sob medida, comandos) e APIs pagas.
// Fica em videos/<slug>/custo.json. Para a CLI do Claude o custo é o preço de tabela informado pela própria
// CLI; com login de assinatura ele não é cobrado à parte, só consome o limite do plano.
import fs from 'node:fs';
import path from 'node:path';
import { estimateProjectCost } from './cost_estimate.mjs';

export const USAGE_FILE = 'custo.json';
const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

export function cleanUsage(u) {
  if (!u || typeof u !== 'object') return null;
  return {
    provider: String(u.provider ?? '').slice(0, 30),
    modelo: String(u.modelo ?? '').slice(0, 60),
    custoUsd: num(u.custoUsd),
    tokensEntrada: num(u.tokensEntrada),
    tokensSaida: num(u.tokensSaida),
    tokensTotal: num(u.tokensTotal),
    segundos: num(u.segundos),
    cobranca: ['api', 'assinatura'].includes(u.cobranca) ? u.cobranca : 'desconhecida',
  };
}

function readLedger(dir) {
  const f = path.join(dir, USAGE_FILE);
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return { chamadas: [] }; }
}

export function recordUsage(dir, etapa, usages) {
  const list = (Array.isArray(usages) ? usages : [usages]).map(cleanUsage).filter(Boolean);
  if (!list.length || !fs.existsSync(dir)) return;
  const led = readLedger(dir);
  const quando = new Date().toISOString();
  for (const u of list) led.chamadas.push({ etapa: String(etapa).slice(0, 80), quando, ...u });
  fs.writeFileSync(path.join(dir, USAGE_FILE), JSON.stringify(led, null, 2) + '\n');
}

export function copyLedger(fromDir, toDir, etapaPrefix = 'versão anterior') {
  const led = readLedger(fromDir);
  if (!led.chamadas.length) return;
  fs.writeFileSync(path.join(toDir, USAGE_FILE), JSON.stringify({ herdado: led.chamadas.map((c) => ({ ...c, etapa: `${etapaPrefix}: ${c.etapa}` })), chamadas: [] }, null, 2) + '\n');
}

const r4 = (n) => Math.round(n * 10000) / 10000;

export function costSummary(dir, root) {
  const led = readLedger(dir);
  const calls = led.chamadas ?? [];
  const sum = (arr, k) => arr.reduce((s, c) => s + (Number(c[k]) || 0), 0);
  const porEtapa = {};
  for (const c of calls) {
    const key = c.etapa.split(':')[0];
    porEtapa[key] = porEtapa[key] || { chamadas: 0, custoUsd: 0 };
    porEtapa[key].chamadas++;
    porEtapa[key].custoUsd = r4(porEtapa[key].custoUsd + (Number(c.custoUsd) || 0));
  }
  const iaUsd = r4(sum(calls, 'custoUsd'));
  const cobrado = r4(calls.filter((c) => c.cobranca === 'api').reduce((s, c) => s + (Number(c.custoUsd) || 0), 0));
  let apis = { total: 0, lines: [] };
  try { apis = estimateProjectCost(dir, root); } catch {}
  return {
    ia: {
      chamadas: calls.length,
      custoUsd: iaUsd,
      semCusto: calls.filter((c) => c.custoUsd === null).length,
      tokensEntrada: sum(calls, 'tokensEntrada'),
      tokensSaida: sum(calls, 'tokensSaida'),
      provedores: [...new Set(calls.map((c) => c.provider).filter(Boolean))],
      cobranca: calls.some((c) => c.cobranca === 'api') ? (calls.every((c) => c.cobranca === 'api') ? 'api' : 'misto') : (calls.length ? 'assinatura' : 'nenhuma'),
      porEtapa,
    },
    herdadoUsd: r4(sum(led.herdado ?? [], 'custoUsd')),
    apisUsd: r4(Number(apis.total) || 0),
    cobradoUsd: r4(cobrado + (Number(apis.total) || 0)),
    equivalenteUsd: r4(iaUsd + (Number(apis.total) || 0)),
  };
}

export function formatCostSummary(s) {
  const usd = (v) => `USD ${Number(v || 0).toFixed(2)}`;
  const lines = [`IA: ${s.ia.chamadas} chamada(s), ${usd(s.ia.custoUsd)} em preço de API${s.ia.cobranca === 'assinatura' ? ' (coberto pela assinatura, não cobrado à parte)' : ''}.`];
  for (const [k, v] of Object.entries(s.ia.porEtapa)) lines.push(`  ${k}: ${v.chamadas} chamada(s), ${usd(v.custoUsd)}`);
  lines.push(`APIs pagas (voz, avatar, imagem): ${usd(s.apisUsd)}.`);
  lines.push(`Cobrado de fato: ${usd(s.cobradoUsd)}.`);
  return lines.join('\n');
}
