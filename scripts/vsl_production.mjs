#!/usr/bin/env node
// Produção da VSL a partir do roteiro aprovado, em segundo plano (job do painel):
//  - formatos: o mesmo roteiro como "narrada" (cenas animadas) e "texto" (ugly VSL, frase a frase na tela);
//  - variantes: corpo montado uma vez + uma abertura por lead do plano; com render, junta cada abertura
//    ao corpo em library/vsl/<id>/variantes/ para testar leads no player;
//  - provas enviadas entram como cenas "media" no ponto do marcador;
//  - kit do player: miniaturas PNG com os textos do kit e o segundo do pitch.
//   node scripts/vsl_production.mjs run <config.json>
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createClonedProject } from './clone_video.mjs';
import { build } from './layout.mjs';
import { recordBuildState } from './sync_studio.mjs';
import { listBrands } from './brands.mjs';
import { readVsl, writeVsl, textoParaVoz, listarProvas, linkProject, mapaDeTempo, provaPath, vslDir } from './vsl.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODOS = new Set(['storyboard', 'voice-kokoro', 'voice-gemini']);
const slugify = (s) => String(s || 'vsl').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'vsl';
const countWords = (s) => String(s ?? '').trim().split(/\s+/).filter(Boolean).length;
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (f, d) => fs.writeFileSync(f, JSON.stringify(d, null, 2) + '\n');

// Tempo de início de cada palavra nas legendas do projeto montado.
export function captionWordTimes(dest) {
  try {
    const c = readJson(path.join(dest, 'video.json'));
    return (c.captions || []).flatMap((cap) => (cap.words || []).map((w) => Number(w.start))).filter(Number.isFinite);
  } catch { return []; }
}

// Formato "texto na tela": troca as cenas por frases curtas, uma por vez, no ritmo da narração.
export function textScenesFromCaptions(captions, { maxPalavras = 12 } = {}) {
  const words = (captions || []).flatMap((c) => c.words || []).filter((w) => Number.isFinite(Number(w.start)));
  const scenes = [];
  let cur = [];
  const flush = (next) => {
    if (!cur.length) return;
    const start = Number(cur[0].start);
    const end = next ? Number(next.start) : Number(cur[cur.length - 1].end ?? cur[cur.length - 1].start) + 0.6;
    scenes.push({ type: 'statement', start: Number(start.toFixed(2)), end: Number(Math.max(end, start + 0.8).toFixed(2)), at: Number((start + 0.05).toFixed(2)), text: cur.map((w) => w.word ?? w.text).join(' ').trim(), size: 92 });
    cur = [];
  };
  for (let i = 0; i < words.length; i++) {
    cur.push(words[i]);
    const txt = String(words[i].word ?? words[i].text ?? '');
    if (/[.!?]$/.test(txt) || cur.length >= maxPalavras || (/[,;:]$/.test(txt) && cur.length >= 7)) flush(words[i + 1]);
  }
  flush(null);
  for (let i = 0; i < scenes.length - 1; i++) scenes[i].end = scenes[i + 1].start;
  if (scenes.length) scenes[0].start = 0;
  return scenes;
}

export function applyTextFormat(dest, { limparLegendas = true } = {}) {
  const f = path.join(dest, 'video.json');
  const c = readJson(f);
  const scenes = textScenesFromCaptions(c.captions);
  if (!scenes.length) return false;
  scenes[scenes.length - 1].end = Math.max(scenes[scenes.length - 1].end, Number(c.duration) || 0);
  c.scenes = scenes;
  c.layout = { ...(c.layout || {}), mode: 'tela-cheia' };
  if (limparLegendas) c.captions = []; // o texto já está na tela; legenda por palavra duplicaria
  writeJson(f, c);
  return true;
}
export function clearCaptions(dest) {
  const f = path.join(dest, 'video.json');
  const c = readJson(f);
  c.captions = [];
  writeJson(f, c);
}

// Coloca cada prova enviada no lugar da cena que está no ar quando o marcador seria falado.
export function insertProofs(root, v, dest, { offsetPalavras = 0, limitePalavras = Infinity } = {}) {
  const provas = listarProvas(v).filter((p) => p.arquivo);
  if (!provas.length) return 0;
  const tempos = captionWordTimes(dest);
  const f = path.join(dest, 'video.json');
  const c = readJson(f);
  const scenes = c.scenes || [];
  let n = 0;
  for (const p of provas) {
    const i = p.palavra - offsetPalavras;
    if (i < 0 || i >= limitePalavras) continue;
    const t = tempos.length ? tempos[Math.min(tempos.length - 1, i)] : null;
    if (t == null) continue;
    const k = scenes.findIndex((s) => s.start <= t && t < s.end);
    if (k < 0) continue;
    const src = provaPath(root, v.id, p.arquivo);
    if (!src || !fs.existsSync(src)) continue;
    fs.mkdirSync(path.join(dest, 'assets', 'provas'), { recursive: true });
    fs.copyFileSync(src, path.join(dest, 'assets', 'provas', p.arquivo));
    const s = scenes[k];
    scenes[k] = { type: 'media', start: s.start, end: s.end, at: Number((s.start + 0.1).toFixed(2)), src: `assets/provas/${p.arquivo}`, eyebrow: p.tipo === 'DEPOIMENTO' ? 'DEPOIMENTO' : 'PROVA' };
    n++;
  }
  c.scenes = scenes;
  writeJson(f, c);
  return n;
}

function rebuild(dest) {
  build(dest);
  recordBuildState(dest);
}

export function renderProject(root, slug, log) {
  log(`Renderizando ${slug} (vídeos longos levam bastante tempo)...`);
  const r = spawnSync(process.execPath, [path.join(root, 'scripts', 'studio.mjs'), 'render', slug], { cwd: root, encoding: 'utf8', timeout: 8 * 60 * 60 * 1000, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`Render de ${slug} falhou: ${(r.stderr || r.stdout || '').trim().split('\n').slice(-2).join(' ')}`);
  const dir = path.join(root, 'videos', slug, 'exports');
  const mp4 = fs.readdirSync(dir).filter((f) => f.endsWith('.mp4')).sort().pop();
  if (!mp4) throw new Error(`O render de ${slug} não gerou MP4.`);
  return path.join(dir, mp4);
}

const hasAudio = (file) => {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  return r.status === 0 && r.stdout.trim().length > 0;
};

// Junta abertura + corpo num MP4 só (reencoda para não depender de parâmetros iguais).
export function concatVideos(a, b, out) {
  const audio = hasAudio(a) && hasAudio(b);
  const filtro = audio
    ? '[0:v]scale=1080:1920,setsar=1,fps=30[v0];[1:v]scale=1080:1920,setsar=1,fps=30[v1];[v0][0:a][v1][1:a]concat=n=2:v=1:a=1[v][a]'
    : '[0:v]scale=1080:1920,setsar=1,fps=30[v0];[1:v]scale=1080:1920,setsar=1,fps=30[v1];[v0][v1]concat=n=2:v=1:a=0[v]';
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-i', a, '-i', b, '-filter_complex', filtro, '-map', '[v]', ...(audio ? ['-map', '[a]', '-c:a', 'aac', '-b:a', '160k'] : []), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out];
  const r = spawnSync('ffmpeg', args, { encoding: 'utf8', timeout: 2 * 60 * 60 * 1000 });
  if (r.status !== 0) throw new Error(`Falha ao juntar os vídeos: ${r.stderr}`);
  return out;
}

async function montar(root, v, cfg, { sufixo, texto, papel }, log) {
  const res = await createClonedProject(root, { slug: `${slugify(v.titulo)}-${sufixo}`, scriptText: texto, mode: cfg.modo, brand: cfg.brand || v.briefing.marca || listBrands(root)[0]?.id || '', voice: cfg.voice || (cfg.modo === 'voice-kokoro' ? 'pf_dora' : 'Charon') }, log);
  if (!res?.ok || !res.slug) throw new Error(`Não foi possível montar o projeto ${sufixo}.`);
  linkProject(root, v.id, { slug: res.slug, papel });
  return path.join(root, 'videos', res.slug);
}

export async function runProduction(root, cfg, log = console.log) {
  const v = readVsl(root, cfg.vslId);
  if (!v?.secoes?.length) throw new Error('VSL sem roteiro.');
  if (!MODOS.has(cfg.modo)) throw new Error('Modo de voz inválido.');
  const feitos = [];

  if (cfg.acao === 'formatos') {
    const texto = textoParaVoz(v);
    for (const f of (cfg.formatos || ['narrada']).filter((x) => ['narrada', 'texto'].includes(x))) {
      log(`\n== Formato ${f} ==`);
      const dest = await montar(root, v, cfg, { sufixo: f, texto, papel: `formato-${f}` }, log);
      const emTexto = f === 'texto' && applyTextFormat(dest, { limparLegendas: false });
      if (f === 'texto') log(emTexto ? 'Cenas trocadas por frases na tela.' : 'Aviso: sem legendas com tempo; mantive as cenas.');
      const np = insertProofs(root, readVsl(root, v.id), dest);
      if (np) log(`${np} prova(s) inserida(s) como cena.`);
      if (emTexto) clearCaptions(dest);
      rebuild(dest);
      const slug = path.basename(dest);
      feitos.push({ papel: `formato-${f}`, slug, mp4: cfg.renderizar ? renderProject(root, slug, log) : '' });
    }
  } else if (cfg.acao === 'variantes') {
    const leads = (cfg.leads || []).filter((i) => Number.isInteger(i) && v.plano?.leads?.[i]).slice(0, 5);
    if (!leads.length) throw new Error('Escolha pelo menos uma lead do plano.');
    log('\n== Corpo da VSL (montado uma vez) ==');
    const aberturaPadrao = countWords(textoParaVoz(v, { parte: 'abertura' }));
    const corpo = await montar(root, v, cfg, { sufixo: 'corpo', texto: textoParaVoz(v, { parte: 'corpo' }), papel: 'corpo' }, log);
    const np = insertProofs(root, readVsl(root, v.id), corpo, { offsetPalavras: aberturaPadrao });
    if (np) log(`${np} prova(s) inserida(s) no corpo.`);
    rebuild(corpo);
    const corpoMp4 = cfg.renderizar ? renderProject(root, path.basename(corpo), log) : '';
    const outDir = path.join(vslDir(root), v.id, 'variantes');
    fs.mkdirSync(outDir, { recursive: true });
    for (const i of leads) {
      log(`\n== Abertura com a lead ${i + 1} (${v.plano.leads[i].angulo}) ==`);
      const dest = await montar(root, v, cfg, { sufixo: `lead-${i + 1}`, texto: textoParaVoz(v, { parte: 'abertura', leadIdx: i }), papel: `lead-${i + 1}` }, log);
      rebuild(dest);
      const item = { lead: i, angulo: v.plano.leads[i].angulo, slug: path.basename(dest), corpo: path.basename(corpo), arquivo: '' };
      if (cfg.renderizar) {
        const ab = renderProject(root, item.slug, log);
        const nome = `vsl-lead-${i + 1}.mp4`;
        log(`Juntando abertura ${i + 1} + corpo...`);
        concatVideos(ab, corpoMp4, path.join(outDir, nome));
        item.arquivo = nome;
      }
      feitos.push(item);
    }
    const fresh = readVsl(root, v.id);
    fresh.variantes = { criadoEm: new Date().toISOString(), modo: cfg.modo, itens: feitos };
    writeVsl(root, fresh);
  } else {
    throw new Error('Ação desconhecida.');
  }
  log(`\nPronto: ${feitos.map((x) => x.slug).join(', ')}`);
  return feitos;
}

// ---------- Kit do player: miniaturas 1280x720 com o texto do kit ----------
const fontPath = (root) => path.join(root, 'template', 'assets', 'fonts', 'Manrope.ttf');
const escDraw = (t) => String(t).replace(/\\/g, '\\\\').replace(/'/g, '\u2019').replace(/:/g, '\\:').replace(/%/g, '\\%');
function wrap(t, max = 26) {
  const out = [];
  let line = '';
  for (const w of String(t).split(/\s+/)) { if ((line + ' ' + w).trim().length > max && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }
  if (line) out.push(line);
  return out.slice(0, 4);
}
export function thumbnailPng(root, texto, out, { fundo = '0x111520', destaque = '0xf2c94c' } = {}) {
  const linhas = wrap(texto);
  const font = fontPath(root);
  const fontArg = fs.existsSync(font) ? `fontfile='${font}':` : '';
  const h = 88, y0 = 360 - (linhas.length * h) / 2;
  const draws = linhas.map((l, i) => `drawtext=${fontArg}text='${escDraw(l)}':fontcolor=white:borderw=3:bordercolor=white:fontsize=72:x=(w-text_w)/2:y=${Math.round(y0 + i * h)}`);
  const vf = [`drawbox=x=0:y=0:w=iw:h=14:color=${destaque}:t=fill`, ...draws].join(',');
  const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', `color=c=${fundo}:s=1280x720:d=1`, '-vf', vf, '-frames:v', '1', out], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`Falha ao gerar miniatura: ${r.stderr}`);
  return out;
}

export function buildPlayerKit(root, id) {
  const v = readVsl(root, id);
  if (!v?.kit?.textos) throw new Error('Gere os textos do kit primeiro.');
  const dir = path.join(vslDir(root), id, 'kit');
  fs.mkdirSync(dir, { recursive: true });
  const t = v.kit.textos;
  const arquivos = {};
  for (const [k, txt] of [['thumbInicio', t.thumbInicio], ['thumbPausa', t.thumbPausa], ['thumbPosPitch', t.thumbPosPitch]]) {
    if (!txt) continue;
    const nome = `${k}.png`;
    thumbnailPng(root, txt, path.join(dir, nome));
    arquivos[k] = nome;
  }
  const mapa = mapaDeTempo(root, v);
  const pitch = mapa.secoes.find((s) => s.id === 'oferta')?.inicio ?? null;
  v.kit = { ...v.kit, arquivos, pitchSeg: pitch != null ? Math.round(pitch) : null, fonteTempo: mapa.fonte, montadoEm: new Date().toISOString() };
  writeVsl(root, v);
  fs.writeFileSync(path.join(dir, 'kit.json'), JSON.stringify({ ...t, botaoAparecerEmSegundos: v.kit.pitchSeg, fonteDoTempo: mapa.fonte }, null, 2) + '\n');
  return v.kit;
}
export const kitFile = (root, id, nome) => (/^(thumbInicio|thumbPausa|thumbPosPitch)\.png$|^kit\.json$/.test(String(nome)) ? path.join(vslDir(root), id, 'kit', nome) : '');
export const varianteFile = (root, id, nome) => (/^vsl-lead-\d\.mp4$/.test(String(nome)) ? path.join(vslDir(root), id, 'variantes', nome) : '');

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, cfgPath] = process.argv.slice(2);
  if (cmd !== 'run' || !cfgPath || !fs.existsSync(cfgPath)) { console.log('Uso: node scripts/vsl_production.mjs run <config.json>'); process.exit(1); }
  const cfg = readJson(cfgPath);
  runProduction(ROOT, cfg).then(() => { fs.rmSync(cfgPath, { force: true }); process.exit(0); }).catch((err) => { console.error('ERRO: ' + (err.message || err)); fs.rmSync(cfgPath, { force: true }); process.exit(1); });
}
