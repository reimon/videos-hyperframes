// Cena "Sob medida" (type: "codigo"): uma animação desenhada em canvas por um corpo de função
//   draw(ctx, t, d, kit)
// em que t é o tempo local da cena em segundos e d a duração. O desenho precisa ser função pura de t:
// sem relógio, sem aleatório sem semente, sem rede e sem estado entre quadros. Assim o GSAP pausado do
// HyperFrames pode buscar qualquer instante e o quadro sai sempre igual.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { captionWords } from './person_track.mjs';
import { runAiJsonPrompt } from './ai_command.mjs';
import { getInspiration, inspirationPromptBlock } from './inspirations.mjs';

export const CODE_SCENE_SRC_RE = /^cenas\/[a-z0-9][a-z0-9-]{0,63}\.js$/;
export const MAX_CODE_CHARS = 24000;
export const DEFAULT_THEME = { background: '#171b1a', foreground: '#f4f0e6', accent: '#eec66d', secondary: '#a5c3b3' };

// Kit entregue ao draw: o mesmo código roda na composição, na prévia do Editor e no teste em node:vm.
export const CODE_SCENE_RUNTIME = String.raw`function __csKit(o){
  var clamp=function(x,a,b){a=a==null?0:a;b=b==null?1:b;return Math.min(b,Math.max(a,x));};
  var lerp=function(a,b,t){return a+(b-a)*t;};
  var ease={linear:function(t){return t;},in:function(t){return t*t*t;},out:function(t){return 1-Math.pow(1-t,3);},
    inOut:function(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;},
    back:function(t){var c=1.45;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2);}};
  var spring=function(t,f,z){f=f==null?2.2:f;z=z==null?.55:z;if(t<=0)return 0;var w=2*Math.PI*f,wd=w*Math.sqrt(1-z*z);
    return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w/wd)*Math.sin(wd*t));};
  var rand=function(seed){var a=(seed>>>0)||1;return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};};
  var alpha=function(hex,a){var h=String(hex).replace('#','');if(h.length===3)h=h.split('').map(function(c){return c+c;}).join('');
    var n=parseInt(h.slice(0,6),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+clamp(a)+')';};
  var font=function(size,weight){return (weight||800)+' '+size+'px Manrope, sans-serif';};
  var progress=function(t,a,b){return b>a?clamp((t-a)/(b-a)):(t>=a?1:0);};
  var words=(o.words||[]).map(function(w){return Object.freeze({word:w.word,t:w.t,fim:w.fim});});
  var wordAt=function(t){var cur=null;for(var i=0;i<words.length;i++){if(words[i].t<=t)cur=words[i];else break;}return cur;};
  return Object.freeze({w:o.w,h:o.h,d:o.d,palette:Object.freeze(Object.assign({},o.palette)),words:Object.freeze(words),
    clamp:clamp,lerp:lerp,ease:Object.freeze(ease),spring:spring,rand:rand,alpha:alpha,font:font,progress:progress,wordAt:wordAt});
}`;

export const CONTRACT_TEXT = `Escreva SOMENTE o corpo de uma função JavaScript draw(ctx, t, d, kit) que desenha um quadro num canvas 2D.
- ctx: CanvasRenderingContext2D transparente, já limpo a cada quadro. Não pinte o fundo inteiro: o painel já tem o fundo e o brilho da marca por trás. Use kit.palette.fundo só para recortes e textos sobre formas.
- t: tempo local da cena em segundos (0 até d). d: duração da cena. kit.w e kit.h: tamanho do canvas.
- kit.palette: {fundo, texto, destaque, apoio}. Use só essas cores; para transparência use kit.alpha(cor, 0..1).
- kit.font(tamanho, peso) devolve a fonte Manrope. kit.words: [{word, t, fim}] palavras faladas na cena com tempo local.
- Movimento: kit.spring(segundosDesdeODisparo, freq?, amortecimento?) dá 0→1 com leve passada do ponto; kit.ease.{in,out,inOut,back,linear}; kit.progress(t, a, b); kit.lerp; kit.clamp.
- Aleatório só com semente: const r = kit.rand(42); r(). Crie o gerador dentro do draw para o quadro sair igual sempre.
- O desenho é função pura de t: nada de Date, performance, Math.random, setTimeout, requestAnimationFrame, fetch, document, window, imagens externas ou variáveis guardadas entre quadros.
- Não use ctx.canvas; use kit.w e kit.h. Algo precisa aparecer até 0,5 s. Mantenha o custo por quadro baixo (sem laços enormes).
- Texto em português do Brasil natural, sem travessões. Não invente números, nomes ou fatos: use só o que está no pedido ou nas palavras faladas.`;

// Palavras e construções proibidas no corpo do draw (checagem estática, além do teste em sandbox).
const FORBIDDEN = [
  ['Date', 'relógio (Date)'], ['performance', 'relógio (performance)'], ['Math\\s*\\.\\s*random', 'Math.random sem semente'],
  ['setTimeout', 'timer'], ['setInterval', 'timer'], ['requestAnimationFrame', 'requestAnimationFrame'], ['queueMicrotask', 'timer'],
  ['fetch', 'rede'], ['XMLHttpRequest', 'rede'], ['WebSocket', 'rede'], ['EventSource', 'rede'], ['navigator', 'navegador'], ['location', 'navegação'],
  ['import', 'import'], ['require', 'require'], ['eval', 'eval'], ['Function', 'Function'], ['constructor', 'constructor'],
  ['prototype', 'prototype'], ['__proto__', '__proto__'], ['globalThis', 'escopo global'], ['window', 'window'], ['self', 'self'],
  ['document', 'document'], ['parent', 'parent'], ['top', 'top'], ['opener', 'opener'], ['frames', 'frames'], ['canvas', 'ctx.canvas (use kit.w/kit.h)'],
  ['ownerDocument', 'ownerDocument'], ['localStorage', 'armazenamento'], ['sessionStorage', 'armazenamento'], ['indexedDB', 'armazenamento'],
  ['postMessage', 'mensagens'], ['Worker', 'workers'], ['Image', 'imagens externas'], ['drawImage', 'imagens externas'], ['getImageData', 'leitura de pixels'],
  ['putImageData', 'escrita de pixels'], ['process', 'process'], ['gsap', 'timeline global'], ['tl', 'timeline global'],
];
const FORBIDDEN_RE = FORBIDDEN.map(([w, why]) => [new RegExp(`(^|[^\\w$])${w}(?![\\w$])`), why]);

// Troca o conteúdo de strings e comentários por espaços, mantendo o código das expressões ${...}.
export function stripStringsAndComments(code) {
  let out = '', i = 0;
  const n = code.length;
  const tplDepth = [];
  while (i < n) {
    const ch = code[i], nx = code[i + 1];
    if (ch === '/' && nx === '/') { while (i < n && code[i] !== '\n') { out += ' '; i++; } continue; }
    if (ch === '/' && nx === '*') { const e = code.indexOf('*/', i + 2); const stop = e < 0 ? n : e + 2; out += ' '.repeat(stop - i); i = stop; continue; }
    if (ch === '"' || ch === "'") {
      out += ch; i++;
      while (i < n && code[i] !== ch && code[i] !== '\n') { if (code[i] === '\\') { out += ' '; i++; } out += ' '; i++; }
      if (i < n) { out += code[i]; i++; }
      continue;
    }
    if (ch === '`' || (ch === '}' && tplDepth.length && tplDepth.at(-1) === 0)) {
      if (ch === '}') tplDepth.pop();
      out += ch; i++;
      while (i < n && code[i] !== '`') {
        if (code[i] === '\\') { out += '  '; i += 2; continue; }
        if (code[i] === '$' && code[i + 1] === '{') { out += '${'; i += 2; tplDepth.push(0); break; }
        out += code[i] === '\n' ? '\n' : ' '; i++;
      }
      if (code[i] === '`') { out += '`'; i++; }
      continue;
    }
    if (tplDepth.length) { if (ch === '{') tplDepth[tplDepth.length - 1]++; else if (ch === '}') tplDepth[tplDepth.length - 1]--; }
    out += ch; i++;
  }
  return out;
}

export function validateCodeScene(src) {
  const errors = [];
  const code = String(src ?? '');
  if (!code.trim()) errors.push('Código vazio.');
  if (code.length > MAX_CODE_CHARS) errors.push(`Código com ${code.length} caracteres (máximo ${MAX_CODE_CHARS}).`);
  if (/<\/script|<!--/i.test(code)) errors.push('O código não pode conter "</script" nem "<!--".');
  const bare = stripStringsAndComments(code);
  for (const [re, why] of FORBIDDEN_RE) if (re.test(bare)) errors.push(`Proibido: ${why}.`);
  // Acesso por colchetes com texto montado ('con' + 'structor') escaparia da checagem acima.
  if (/\[\s*[^\]]*['"`][^\]]*\+[^\]]*\]/.test(code)) errors.push('Proibido: acesso por colchetes com texto concatenado.');
  if (!errors.length) {
    try { new vm.Script(wrapDraw(code)); } catch (e) { errors.push(`Erro de sintaxe: ${e.message}`); }
  }
  return { ok: errors.length === 0, errors: [...new Set(errors)] };
}

export const wrapDraw = (body) => `(function(){"use strict";return function draw(ctx,t,d,kit){\n${body}\n};})()`;

export function themePalette(c) {
  const th = { ...DEFAULT_THEME, ...(c?.theme ?? {}) };
  return { fundo: th.background, texto: th.foreground, destaque: th.accent, apoio: th.secondary };
}

// Palavras faladas dentro da janela da cena, com tempo local.
export function sceneWords(c, start, end) {
  return captionWords(c)
    .filter((w) => w.start >= start - 0.01 && w.start < end)
    .map((w) => ({ word: w.word, t: Math.round((w.start - start) * 1000) / 1000, fim: Math.round((w.end - start) * 1000) / 1000 }));
}

// ---------- Teste em sandbox ----------
const DRAW_OPS = new Set(['fill', 'fillRect', 'fillText', 'stroke', 'strokeRect', 'strokeText']);
const COLOR_PROPS = new Set(['fillStyle', 'strokeStyle', 'shadowColor']);
const NAMED = { transparent: [0, 0, 0, 0], black: [0, 0, 0, 1], white: [255, 255, 255, 1] };

function parseColor(v) {
  const s = String(v).trim().toLowerCase();
  if (NAMED[s]) return NAMED[s];
  let m = /^#([0-9a-f]{3,8})$/.exec(s);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const n = parseInt(h.slice(0, 6), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255, h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1];
  }
  m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(s);
  if (m) return [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]];
  return null;
}

export function colorAllowed(v, palette) {
  const c = parseColor(v);
  if (!c) return false;
  if (c[3] === 0) return true;
  // Preto e branco translúcidos ficam liberados para sombra, brilho e véu.
  if (c[3] <= 0.4 && (c.slice(0, 3).every((x) => x <= 8) || c.slice(0, 3).every((x) => x >= 247))) return true;
  return Object.values(palette).some((p) => {
    const q = parseColor(p);
    return q && Math.max(Math.abs(q[0] - c[0]), Math.abs(q[1] - c[1]), Math.abs(q[2] - c[2])) <= 18;
  });
}

// Contexto 2D falso e persistente, como o canvas real: propriedades criadas pelo draw sobrevivem entre
// quadros (o reset() do canvas só limpa o estado de desenho), e toda leitura entra no traço comparado.
const STD_DEFAULTS = { font: '10px sans-serif', globalAlpha: 1, fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1,
  textAlign: 'start', textBaseline: 'alphabetic', shadowBlur: 0, shadowColor: 'rgba(0, 0, 0, 0)', globalCompositeOperation: 'source-over',
  lineCap: 'butt', lineJoin: 'miter', shadowOffsetX: 0, shadowOffsetY: 0, filter: 'none', letterSpacing: '0px' };

function fakeContext() {
  const f = { ops: [], colors: [] };
  const state = { ...STD_DEFAULTS };
  const num = (x) => (typeof x === 'number' ? Math.round(x * 1000) / 1000 : x);
  const gradient = (kind, args) => {
    f.ops.push([kind, ...args.map(num)]);
    return { addColorStop(o, col) { f.ops.push(['stop', num(o), String(col)]); f.colors.push(String(col)); } };
  };
  f.ctx = new Proxy({}, {
    get(_, k) {
      if (typeof k === 'symbol') return undefined;
      if (k in state) { const v = state[k]; f.ops.push(['?', k, v && typeof v === 'object' ? 'obj' : num(v)]); return v; }
      if (k === 'measureText') return (txt) => {
        const m = /(\d+(?:\.\d+)?)px/.exec(state.font);
        const size = m ? Number(m[1]) : 10;
        f.ops.push(['measureText', String(txt)]);
        return { width: String(txt).length * size * 0.56, actualBoundingBoxAscent: size * 0.74, actualBoundingBoxDescent: size * 0.22 };
      };
      if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createConicGradient') return (...a) => gradient(k, a);
      if (k === 'createPattern') return () => { throw new Error('createPattern não é permitido.'); };
      if (k === 'getLineDash') return () => [];
      if (k === 'isPointInPath' || k === 'isPointInStroke') return () => false;
      return (...a) => { f.ops.push([k, ...a.map((x) => (x && typeof x === 'object' ? 'obj' : num(x)))]); };
    },
    set(_, k, v) {
      state[k] = v;
      f.ops.push(['=', k, v && typeof v === 'object' ? 'obj' : num(v)]);
      if (COLOR_PROPS.has(k) && typeof v === 'string') f.colors.push(v);
      return true;
    },
  });
  f.newFrame = () => { f.ops = []; f.colors = []; Object.assign(state, STD_DEFAULTS); };
  return f;
}

const SANDBOX_GLOBALS = { Math, JSON, Number, String, Array, Object, Boolean, isFinite, isNaN, parseFloat, parseInt, Infinity, NaN, Map, Set };

// Roda o draw em instantes de amostra e devolve os selos de qualidade.
export function probeCodeScene(src, { palette, words = [], w = 952, h = 860, d = 4 } = {}) {
  const seals = [];
  const add = (id, label, ok, detail = '', critical = false) => seals.push({ id, label, ok, detail, critical });
  const stat = validateCodeScene(src);
  add('isolado', 'Sem rede, timers ou acesso à página', stat.ok, stat.errors.join(' '), true);
  if (!stat.ok) return { ok: false, seals };

  const pal = palette ?? themePalette({});
  const context = vm.createContext({ ...SANDBOX_GLOBALS, Path2D: function Path2D() {} });
  let draw, kit;
  try {
    vm.runInContext(CODE_SCENE_RUNTIME, context, { timeout: 500 });
    context.__opts = { w, h, d, palette: pal, words };
    kit = vm.runInContext('__csKit(__opts)', context, { timeout: 500 });
    draw = vm.runInContext(wrapDraw(src), context, { timeout: 500 });
  } catch (e) {
    add('executa', 'Roda sem erro', false, e.message, true);
    return { ok: false, seals };
  }

  const fake = fakeContext();
  const frame = (t) => {
    fake.newFrame();
    context.__draw = draw; context.__ctx = fake.ctx; context.__kit = kit; context.__t = t; context.__d = d;
    const t0 = performance.now();
    vm.runInContext('__draw(__ctx,__t,__d,__kit)', context, { timeout: 1000 });
    return { ops: fake.ops, colors: fake.colors, ms: performance.now() - t0, sig: JSON.stringify(fake.ops) };
  };

  const samples = [0, 0.25, 0.5, d * 0.25, d * 0.5, d * 0.75, Math.max(0, d - 0.05)].map((x) => Math.min(Math.max(x, 0), d));
  const results = {};
  try {
    for (const t of samples) results[t] = frame(t);
  } catch (e) {
    add('executa', 'Roda sem erro', false, e.message, true);
    return { ok: false, seals };
  }
  add('executa', 'Roda sem erro', true, '', true);

  // Determinismo: t1 → t2 → t1 precisa dar o mesmo traço.
  let det = true, detDetail = '';
  try {
    const a = d * 0.6, b = d * 0.2;
    const first = frame(a).sig;
    frame(b);
    if (frame(a).sig !== first) { det = false; detDetail = `O quadro em ${a.toFixed(2)} s mudou depois de visitar ${b.toFixed(2)} s.`; }
    else if (frame(a).sig !== first) { det = false; detDetail = 'O mesmo instante desenhado duas vezes saiu diferente.'; }
  } catch (e) { det = false; detDetail = e.message; }
  add('deterministico', 'Repete igual ao voltar no tempo', det, detDetail, true);

  const allColors = Object.values(results).flatMap((r) => r.colors);
  const bad = [...new Set(allColors.filter((col) => !colorAllowed(col, pal)))];
  add('paleta', 'Só cores da marca', bad.length === 0, bad.length ? `Fora da paleta: ${bad.slice(0, 5).join(', ')}` : '');

  const avg = Object.values(results).reduce((s, r) => s + r.ms, 0) / samples.length;
  add('leve', 'Leve (< 8 ms por quadro)', avg < 8, `${avg.toFixed(2)} ms por quadro no teste`);

  const early = [0.25, 0.5].some((t) => results[Math.min(t, d)]?.ops.some((op) => DRAW_OPS.has(op[0]) && op[0] !== 'fillRect'))
    || results[Math.min(0.5, d)]?.ops.filter((op) => DRAW_OPS.has(op[0])).length > 1;
  add('entrada', 'Algo aparece até 0,5 s', Boolean(early), early ? '' : 'Até 0,5 s só o fundo foi pintado.');

  return { ok: seals.every((s) => s.ok || !s.critical), seals };
}

// ---------- Arquivos ----------
export function readCodeSceneFile(projectDir, src) {
  if (!CODE_SCENE_SRC_RE.test(String(src ?? ''))) throw new Error(`Cena sob medida: src deve ser "cenas/<nome>.js" (recebido ${JSON.stringify(src)}).`);
  const file = path.join(projectDir, src);
  if (!fs.existsSync(file)) throw new Error(`Cena sob medida: arquivo ${src} não encontrado.`);
  return fs.readFileSync(file, 'utf8');
}

export function writeCodeSceneFile(projectDir, code) {
  const v = validateCodeScene(code);
  if (!v.ok) throw new Error(`Código recusado: ${v.errors.join(' ')}`);
  const id = 'cena-' + crypto.createHash('sha256').update(code).digest('hex').slice(0, 12);
  const rel = `cenas/${id}.js`;
  fs.mkdirSync(path.join(projectDir, 'cenas'), { recursive: true });
  fs.writeFileSync(path.join(projectDir, rel), code.endsWith('\n') ? code : code + '\n');
  return rel;
}

// Script da composição para uma cena sob medida (vai dentro do <script> do painel superior).
export function codeSceneScript({ canvasId, body, kitOpts, start, duration }) {
  const J = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  return `(function(){var draw=${wrapDraw(body)};var kit=__csKit(${J(kitOpts)});var cv=null,ctx=null,st={t:0};
function render(t){try{if(!cv){cv=document.getElementById(${J(canvasId)});ctx=cv&&cv.getContext('2d');}if(!ctx)return;if(ctx.reset)ctx.reset();else{ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;}ctx.clearRect(0,0,kit.w,kit.h);draw(ctx,Math.min(Math.max(t,0),kit.d),kit.d,kit);}catch(e){console.error('cena sob medida ${canvasId}:',e);}}
tl.fromTo(st,{t:0},{t:${duration},duration:${duration},ease:'none',immediateRender:false,onStart:function(){render(st.t);},onUpdate:function(){render(st.t);}},${start});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){render(st.t);});})();`;
}

// ---------- Receitas ----------
export function loadRecipes(root) {
  const file = path.join(root, 'config', 'receitas-movimento.json');
  if (!fs.existsSync(file)) return [];
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  return Array.isArray(data.receitas) ? data.receitas : [];
}

// ---------- Prompt para a IA ----------
export function buildCodeScenePrompt({ c, scene, recipe, pedido, ajuste, codigoAtual, erros, inspiracao = null }) {
  const start = Number(scene.start), end = Number(scene.end);
  const words = sceneWords(c, start, end);
  const fala = words.map((w) => w.word).join(' ');
  const system = [
    'Você é um motion designer que escreve animações em canvas 2D para vídeos verticais em português do Brasil.',
    'Responda APENAS com JSON: {"code": "<corpo da função draw>", "resumo": "<uma frase em português do que a animação mostra>", "batidas": [<segundos locais em que algo muda na tela>]}.',
    CONTRACT_TEXT,
    recipe ? `Receita de movimento "${recipe.nome}":\n- ${(recipe.regras ?? []).join('\n- ')}` : 'Regras gerais: um elemento principal que se transforma em vez de cortar; entradas com mola; cada mudança presa a uma palavra falada.',
    recipe?.exemplo ? `Exemplo de corpo de draw nesta receita (adapte, não copie o texto):\n${recipe.exemplo}` : '',
  ].filter(Boolean).join('\n\n');
  const user = [
    `Pedido: ${pedido || 'Ilustre o que está sendo dito nesta cena.'}`,
    `Duração da cena: ${(end - start).toFixed(2)} s. Canvas: ${scene.__w ?? 952} x ${scene.__h ?? 860} px.`,
    `Fala nesta cena: "${fala || '(sem legenda)'}"`,
    `Palavras com tempo local (s): ${JSON.stringify(words.map((w) => [w.word, w.t]))}`,
    `Paleta: ${JSON.stringify(themePalette(c))}`,
    inspiracao ? inspirationPromptBlock(inspiracao) : '',
    codigoAtual ? `Código atual:\n${codigoAtual}` : '',
    ajuste ? `Ajuste pedido sobre o código atual: ${ajuste}` : '',
    erros?.length ? `A versão anterior foi recusada por: ${erros.join(' | ')}. Corrija.` : '',
  ].filter(Boolean).join('\n');
  return { system, user, words };
}

// Área útil do painel para a cena (igual a .scene-in em scenes.mjs).
export const codeCanvasSize = (c) => ({ w: 952, h: 1080 - 150 - (c?.chapters?.length ? 120 : 70) });

function readProject(projectDir) {
  const c = JSON.parse(fs.readFileSync(path.join(projectDir, 'video.json'), 'utf8'));
  const leg = path.join(projectDir, 'legendas.json');
  if (fs.existsSync(leg)) c.captions = JSON.parse(fs.readFileSync(leg, 'utf8')).captions ?? c.captions;
  return c;
}

// Opções do kit para uma janela de cena (usadas na prévia do Editor e no teste).
export function kitOptionsFor(projectDir, scene) {
  const c = readProject(projectDir);
  const start = Number(scene.start), end = Number(scene.end);
  if (!(end > start)) throw new Error('Cena com tempos inválidos.');
  return { ...codeCanvasSize(c), d: Math.round((end - start) * 100) / 100, palette: themePalette(c), words: sceneWords(c, start, end) };
}

export function checkCodeScene(projectDir, scene, code) {
  const kitOpts = kitOptionsFor(projectDir, scene);
  return { kitOpts, ...probeCodeScene(code, kitOpts) };
}

const cleanBeats = (b, d) => (Array.isArray(b) ? [...new Set(b.map(Number).filter((x) => Number.isFinite(x) && x > 0 && x < d).map((x) => Math.round(x * 100) / 100))].sort((x, y) => x - y).slice(0, 24) : []);

// Pede o draw à IA conectada (CLI do usuário ou Gemini), valida e tenta de novo uma vez com os erros.
export async function generateCodeScene({ projectDir, root, scene, pedido = '', receitaId = '', inspiracaoSlug = '', ajuste = '', codigoAtual = '', providerId = '', generateFn = null, providerOverride = undefined, execFn = undefined }) {
  const c = readProject(projectDir);
  const recipe = loadRecipes(root).find((r) => r.id === receitaId) ?? null;
  const inspiracao = inspiracaoSlug ? getInspiration(root, inspiracaoSlug) : null;
  if (inspiracaoSlug && !inspiracao) return { ok: false, error: 'Inspiração não encontrada no catálogo. Baixe o catálogo de novo.' };
  const kitOpts = kitOptionsFor(projectDir, scene);
  let erros = [];
  let last = null;
  const uso = [];
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    const { system, user } = buildCodeScenePrompt({ c, scene: { ...scene, __w: kitOpts.w, __h: kitOpts.h }, recipe, pedido, ajuste, codigoAtual, erros, inspiracao });
    const res = await runAiJsonPrompt({ cwd: projectDir, systemInstruction: system, userPrompt: user, providerId, generateFn, providerOverride, timeoutMs: 240000, ...(execFn ? { execFn } : {}) });
    if (res.usage) uso.push(res.usage);
    if (!res.ok) return { ok: false, mode: 'local', uso, error: 'Nenhuma IA conectada. Instale ou entre num CLI (Claude Code, Codex, Gemini) ou use a receita como ponto de partida.' };
    const code = String(res.data?.code ?? '').replace(/^```(?:js|javascript)?\s*|```\s*$/g, '').trim();
    const probe = probeCodeScene(code, kitOpts);
    last = { ok: probe.ok, uso, code, resumo: String(res.data?.resumo ?? ''), batidas: cleanBeats(res.data?.batidas, kitOpts.d), seals: probe.seals, provider: res.providerLabel, tentativas: tentativa, kitOpts };
    if (probe.ok) return last;
    erros = probe.seals.filter((x) => !x.ok && x.critical).map((x) => `${x.label}: ${x.detail}`);
  }
  return { ...last, error: 'A IA devolveu um código que não passou nos selos obrigatórios, mesmo depois de corrigir uma vez.' };
}
