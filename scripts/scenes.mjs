// Sistema de cenas vivas para a tela dividida (composition: "scenes").
// O painel superior inteiro (1080x1080) é ocupado por uma cena de cada vez;
// cada elemento entra no tempo de uma palavra falada. A gravação ganha
// punch-ins suaves e as legendas ficam maiores e mais curtas.
// Tudo é determinístico: uma timeline GSAP pausada por composição.
import fs from 'node:fs';
import path from 'node:path';
import {recordingStyle} from './style.mjs';
import {PLATFORM_SAFE_ZONES, universalSafeZone} from './auto_frame.mjs';
import {ensureThreeVendor, buildStage3DSubcomp, buildCutoutLayerSubcomp, buildVirtualStudio3DSubcomp, buildLiveCursorSubcomp, buildCloneRowSubcomp, buildOrbitRingSubcomp, buildCodeBodySubcomp} from './scenes_3d.mjs';
import {normalizePersonTrack, personTrackTimeline} from './person_track.mjs';
import {CODE_SCENE_RUNTIME, readCodeSceneFile, probeCodeScene, codeSceneScript, themePalette, sceneWords} from './code_scene.mjs';

const E = v => String(v ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const J = v => JSON.stringify(v).replace(/</g, '\\u003c');
const N = (v, label) => { const n = Number(v); if (!Number.isFinite(n)) throw new Error(`${label}: número inválido`); return n; };
const r2 = n => Math.round(n * 1000) / 1000;
const WIDTH = 952; // largura útil do painel (1080 - 2 x 64)

// Tamanho de fonte que cabe na largura útil (Manrope 800 ~0,6 em por caractere).
const fitLine = (text, base, min = 44, ratio = 0.6) => Math.max(min, Math.min(base, Math.floor(WIDTH / (Math.max(1, [...String(text)].length) * ratio))));
const fitBlock = (text, base = 104, min = 56) => {
  const t = String(text ?? ''), len = [...t].length;
  const longest = Math.max(1, ...t.split(/\s+/).map(w => [...w].length));
  const bySize = len <= 16 ? base : len <= 30 ? base * 0.84 : len <= 46 ? base * 0.72 : base * 0.62;
  return Math.max(min, Math.floor(Math.min(bySize, WIDTH / (longest * 0.6))));
};

// Envolve trechos marcados em spans animáveis (sublinhado dourado que cresce).
function withMarks(text, marks, idBase) {
  let html = E(text);
  (marks ?? []).forEach((m, k) => {
    const needle = E(m.text);
    const i = html.toLowerCase().indexOf(needle.toLowerCase());
    if (i < 0) throw new Error(`Marca “${m.text}” não encontrada em “${text}”.`);
    html = `${html.slice(0, i)}<span id="${idBase}-m${k}" class="mk">${html.slice(i, i + needle.length)}</span>${html.slice(i + needle.length)}`;
  });
  return html;
}

export function buildScenes(project, c) {
  const D = N(c.duration, 'duration');
  const H = 1080, LOW = 1920 - H;
  if ((c.layout?.topHeight ?? 1080) !== H) throw new Error('O sistema de cenas usa o painel superior de 1080 px.');
  // 16:9 (1920x1080): o mesmo painel de cenas 1080x1080 fica à esquerda e a gravação ocupa a coluna
  // da direita (840x1080), com a legenda na base dela. Os renderizadores de cena não mudam.
  const LAND = c.layout?.orientation === 'landscape';
  if (c.layout?.orientation && !['portrait', 'landscape'].includes(c.layout.orientation)) throw new Error('layout.orientation deve ser portrait ou landscape.');
  const CW = LAND ? 1920 : 1080, CH = LAND ? 1080 : 1920;
  const RW = LAND ? CW - H : 1080, RH = LAND ? H : LOW;
  const CAP_W = LAND ? RW : 1080, CAP_H = LAND ? 280 : LOW;
  const th = {background:'#171b1a', foreground:'#f4f0e6', accent:'#eec66d', secondary:'#a5c3b3', ...c.theme};
  const B = th.background, F = th.foreground, A = th.accent, S = th.secondary;
  const scenes = c.scenes ?? [];
  if (!scenes.length) throw new Error('composition "scenes" precisa de uma lista "scenes".');

  const code = [], main = [], events = [], assertions = [], codeScenes = [];
  const CODE_W = 952, CODE_H = H - 150 - (c.chapters?.length ? 120 : 70); // área útil do painel, igual a .scene-in
  const ev = (t, kind, label) => events.push({t: r2(t), kind, label});
  const from = (sel, a, b, t) => code.push(`tl.fromTo(${J(sel)},${J(a)},${J({...b, immediateRender:false})},${r2(t)});`);
  const to = (sel, b, t) => code.push(`tl.to(${J(sel)},${J(b)},${r2(t)});`);
  const ease = 'power3.out';
  const rise = (id, t, d = .5, y = 28) => from('#' + id, {opacity:0, y}, {opacity:1, y:0, duration:d, ease}, t);
  const wipe = (id, t, d = .6) => from('#' + id, {opacity:0, y:12, clipPath:'inset(-25% 100% -25% 0%)'}, {opacity:1, y:0, clipPath:'inset(-25% 0% -25% 0%)', duration:d, ease}, t);
  const pop = (id, t, d = .5) => from('#' + id, {opacity:0, scale:.88}, {opacity:1, scale:1, duration:d, ease}, t);
  const draw = (id, t, d = .55) => from('#' + id, {strokeDashoffset:1}, {strokeDashoffset:0, duration:d, ease:'power2.out'}, t);
  const mark = (id, t, d = .4) => from('#' + id, {'--mark':0, color:F}, {'--mark':1, color:A, duration:d, ease:'power2.out'}, t);
  const eyebrow = (id, e, t) => { if (!e) return ''; rise(id, t, .4, 14); return `<p id="${id}" class="eyebrow rv">${E(e)}</p>`; };
  const marksAt = (idBase, marks, label) => (marks ?? []).forEach((m, k) => { const at = N(m.at, `${label}.marks.at`); mark(`${idBase}-m${k}`, at); ev(at, 'mark', m.text); });

  // ---------- Renderizadores de cena ----------
  const R = {
    hook(s, id) {
      const lines = (s.lines ?? []).map((l, k) => {
        const at = N(l.at, 'hook.at'); wipe(`${id}-l${k}`, at, .55); ev(at, 'line', l.text);
        if (l.mark) { mark(`${id}-l${k}`, N(l.markAt ?? at + .3, 'markAt')); }
        return `<span id="${id}-l${k}" class="hl rv ${l.accent ? 'gold' : ''} ${l.mark ? 'mk' : ''}" style="font-size:${fitLine(l.text, s.size ?? 136)}px">${E(l.text)}</span>`;
      }).join('');
      return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}<h1 class="hook">${lines}</h1></div>`;
    },
    statement(s, id) {
      const at = N(s.at ?? s.start + .1, 'statement.at');
      wipe(`${id}-t`, at, .65); ev(at, 'text', s.text); marksAt(`${id}-t`, s.marks, 'statement');
      let note = '';
      if (s.note) { const nt = N(s.note.at, 'note.at'); rise(`${id}-n`, nt, .45, 16); ev(nt, 'note', s.note.text); note = `<p id="${id}-n" class="note rv">${withMarks(s.note.text, s.note.marks, id + '-n')}</p>`; marksAt(`${id}-n`, s.note.marks, 'note'); }
      return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}<h2 id="${id}-t" class="big rv" style="font-size:${fitBlock(s.text, s.size ?? 108)}px">${withMarks(s.text, s.marks, id + '-t')}</h2>${note}</div>`;
    },
    brand(s, id) {
      const at = N(s.at, 'brand.at');
      const letters = [...String(s.name)].map(ch => `<span class="ch">${E(ch)}</span>`).join('');
      from(`#${id}-name .ch`, {opacity:0, y:60}, {opacity:1, y:0, duration:.55, ease, stagger:.045}, at); ev(at, 'brand', s.name);
      let tag = '';
      if (s.tagline) { const tt = N(s.tagline.at, 'tagline.at'); wipe(`${id}-g`, tt, .6); ev(tt, 'text', s.tagline.text); marksAt(`${id}-g`, s.tagline.marks, 'tagline'); tag = `<p id="${id}-g" class="tagline rv">${withMarks(s.tagline.text, s.tagline.marks, id + '-g')}</p>`; }
      from(`#${id}-bar`, {scaleX:0}, {scaleX:1, duration:.7, ease:'power2.out'}, at + .25);
      return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}<div id="${id}-name" class="brand" style="font-size:${fitLine(s.name, 170, 90, .62)}px">${letters}</div><div id="${id}-bar" class="brand-bar" data-layout-ignore></div>${tag}</div>`;
    },
    list(s, id) {
      const items = s.items ?? [];
      if (items.length < 2 || items.length > 4) throw new Error('list precisa de 2 a 4 itens.');
      let title = '';
      if (s.title) { const tt = N(s.title.at, 'list.title.at'); wipe(`${id}-t`, tt); ev(tt, 'title', s.title.text); title = `<h2 id="${id}-t" class="title rv" style="font-size:${fitBlock(s.title.text, 84, 52)}px">${E(s.title.text)}</h2>`; }
      const rows = items.map((it, k) => {
        const at = N(it.at, 'list.item.at');
        from(`#${id}-i${k}`, {opacity:0, x:48}, {opacity:1, x:0, duration:.5, ease}, at);
        from(`#${id}-i${k}`, {borderColor:'rgba(165,195,179,.35)', backgroundColor:'rgba(165,195,179,.06)'}, {borderColor:A, backgroundColor:'rgba(238,198,109,.12)', duration:.35, ease:'power2.out'}, at + .1);
        if (k > 0 && s.dimPrevious !== false) to(`#${id}-i${k - 1}`, {opacity:.42, borderColor:'rgba(165,195,179,.25)', backgroundColor:'rgba(165,195,179,.04)', duration:.35, ease:'power2.out'}, at);
        ev(at, 'item', it.text); assertions.push({kind:'appearsBy', selector:`#${id}-i${k}`, bySec:r2(at + .55)});
        return `<div id="${id}-i${k}" class="row rv"><span class="num">${String(k + 1).padStart(2, '0')}</span><p style="font-size:${fitLine(it.text, 54, 34, .58) > 54 ? 54 : Math.min(54, Math.floor(780 / ([...it.text].length * .56)))}px">${E(it.text)}</p></div>`;
      }).join('');
      return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}${title}<div class="rows">${rows}</div></div>`;
    },
    swap(s, id) {
      const fa = N(s.from.at, 'swap.from.at'), ta = N(s.to.at, 'swap.to.at');
      if (ta <= fa) throw new Error('swap: to.at precisa vir depois de from.at.');
      wipe(`${id}-f`, fa, .6); ev(fa, 'text', s.from.text);
      let note = '';
      if (s.from.note) { const nt = N(s.from.note.at, 'from.note.at'); rise(`${id}-fn`, nt, .45, 16); ev(nt, 'note', s.from.note.text); note = `<p id="${id}-fn" class="note rv">${E(s.from.note.text)}</p>`; }
      from(`#${id}-fs`, {'--strike':0}, {'--strike':1, duration:.4, ease:'power2.inOut'}, ta);
      to(`#${id}-fb`, {opacity:0, y:-60, duration:.35, ease:'power2.in'}, ta + .38);
      from(`#${id}-tb`, {opacity:0, y:60}, {opacity:1, y:0, duration:.6, ease}, ta + .55);
      ev(ta, 'swap', s.to.text); marksAt(`${id}-t`, s.to.marks, 'swap.to');
      assertions.push({kind:'before', a:`#${id}-fb`, b:`#${id}-tb`});
      const fs1 = fitBlock(s.from.text, s.size ?? 104), fs2 = fitBlock(s.to.text, s.size ?? 104);
      const fromLabel = s.from.label ? `<p class="swap-label">${E(s.from.label)}</p>` : '';
      const toLabel = s.to.label ? `<p class="swap-label gold">${E(s.to.label)}</p>` : '';
      return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}<div class="slot"><div id="${id}-fb" class="swap-block">${fromLabel}<h2 id="${id}-f" class="big rv" style="font-size:${fs1}px"><span id="${id}-fs" class="strike">${E(s.from.text)}</span></h2>${note}</div><div id="${id}-tb" class="swap-block rv">${toLabel}<h2 id="${id}-t" class="big gold-soft" style="font-size:${fs2}px">${withMarks(s.to.text, s.to.marks, id + '-t')}</h2></div></div></div>`;
    },
    flow(s, id) {
      const nodes = s.nodes ?? [];
      if (nodes.length < 2 || nodes.length > 4) throw new Error('flow precisa de 2 a 4 nós.');
      let title = '';
      if (s.title) { const tt = N(s.title.at, 'flow.title.at'); wipe(`${id}-t`, tt); ev(tt, 'title', s.title.text); title = `<h2 id="${id}-t" class="title rv" style="font-size:${fitBlock(s.title.text, 84, 52)}px">${E(s.title.text)}</h2>`; }
      const parts = nodes.map((n, k) => {
        const at = N(n.at, 'flow.node.at');
        let conn = '';
        if (k > 0) { draw(`${id}-c${k}`, Math.max(s.start, at - .3), .35); conn = `<svg class="conn" viewBox="0 0 40 70" data-layout-ignore><path id="${id}-c${k}" d="M20 4 L20 52 M8 42 L20 56 L32 42" pathLength="1" class="route"/></svg>`; }
        pop(`${id}-n${k}`, at, .5); ev(at, 'node', n.text);
        assertions.push({kind:'appearsBy', selector:`#${id}-n${k}`, bySec:r2(at + .55)});
        return `${conn}<div id="${id}-n${k}" class="node rv ${n.accent ? 'is-accent' : ''}" style="font-size:${Math.min(52, Math.floor(820 / ([...n.text].length * .56)))}px">${E(n.text)}</div>`;
      }).join('');
      let note = '';
      if (s.note) { const nt = N(s.note.at, 'flow.note.at'); rise(`${id}-x`, nt, .45, 16); ev(nt, 'note', s.note.text); marksAt(`${id}-x`, s.note.marks, 'flow.note'); note = `<p id="${id}-x" class="note rv center">${withMarks(s.note.text, s.note.marks, id + '-x')}</p>`; }
      return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}${title}<div class="flow">${parts}</div>${note}</div>`;
    },
    paths(s, id) {
      const br = s.branches ?? [];
      if (br.length < 2 || br.length > 4) throw new Error('paths precisa de 2 a 4 ramos.');
      const titles = (s.title ?? []).map((l, k) => { const at = N(l.at, 'paths.title.at'); wipe(`${id}-t${k}`, at); ev(at, 'title', l.text); return `<span id="${id}-t${k}" class="hl rv ${l.accent ? 'gold' : ''}" style="font-size:${fitLine(l.text, 100, 56)}px">${E(l.text)}</span>`; }).join('');
      const oa = N(s.origin.at, 'paths.origin.at');
      pop(`${id}-o`, oa); ev(oa, 'node', s.origin.text);
      const H2 = 380, ox = 270, oy = H2 / 2, ex = 900;
      const ys = br.map((_, k) => Math.round(40 + k * (H2 - 80) / (br.length - 1)));
      const svg = br.map((b, k) => {
        const at = N(b.at, 'paths.branch.at'); draw(`${id}-p${k}`, at, .6); ev(at, 'branch', b.text || 'caminho');
        from(`#${id}-d${k}`, {opacity:0, scale:.3}, {opacity:1, scale:1, duration:.3, ease}, at + .45);
        return `<path id="${id}-p${k}" class="route" pathLength="1" d="M${ox} ${oy} C${ox + 260} ${oy} ${ex - 330} ${ys[k]} ${ex} ${ys[k]}"/><circle id="${id}-d${k}" class="dot" cx="${ex}" cy="${ys[k]}" r="13" style="transform-origin:${ex}px ${ys[k]}px"/>`;
      }).join('');
      const labels = br.map((b, k) => b.text ? `<span id="${id}-bl${k}" class="branch-label rv" style="top:${ys[k] - 62}px">${E(b.text)}</span>` : '').join('');
      br.forEach((b, k) => { if (b.text) rise(`${id}-bl${k}`, N(b.at, 'at') + .4, .4, 10); });
      const hk = br.findIndex(b => b.highlight);
      let hl = '';
      if (hk >= 0 && s.highlightAt != null) {
        const ha = N(s.highlightAt, 'paths.highlightAt');
        from(`#${id}-p${hk}`, {stroke:S, strokeWidth:5}, {stroke:A, strokeWidth:9, duration:.45, ease:'power2.out'}, ha);
        from(`#${id}-d${hk}`, {fill:S}, {fill:A, duration:.45, ease:'power2.out'}, ha);
        br.forEach((_, k) => { if (k !== hk) to(`#${id}-p${k}`, {opacity:.35, duration:.45, ease:'power2.out'}, ha); });
        ev(ha, 'highlight', 'caminho destacado');
        if (s.highlightLabel) { const la = N(s.highlightLabel.at, 'highlightLabel.at'); rise(`${id}-hl`, la, .45, 12); ev(la, 'note', s.highlightLabel.text); hl = `<span id="${id}-hl" class="hl-label rv" style="top:${ys[hk] + 26}px">${E(s.highlightLabel.text)}</span>`; }
      }
      return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}<h2 class="hook paths-title">${titles}</h2><div class="paths" style="height:${H2}px"><svg viewBox="0 0 ${WIDTH} ${H2}" data-layout-ignore>${svg}</svg><div id="${id}-o" class="origin rv" style="top:${oy - 52}px">${E(s.origin.text)}</div>${labels}${hl}</div></div>`;
    },
    cta(s, id) {
      const lines = (s.lines ?? []).map((l, k) => { const at = N(l.at, 'cta.at'); wipe(`${id}-l${k}`, at); ev(at, 'line', l.text); marksAt(`${id}-l${k}`, l.marks, 'cta'); return `<span id="${id}-l${k}" class="hl rv ${l.accent ? 'gold' : ''}" style="font-size:${fitLine(l.text, 112, 56)}px">${withMarks(l.text, l.marks, `${id}-l${k}`)}</span>`; }).join('');
      let btn = '';
      if (s.button) {
        const ba = N(s.button.at, 'cta.button.at'); pop(`${id}-b`, ba, .45); ev(ba, 'cta', s.button.text);
        const reps = Math.max(1, Math.min(8, Math.floor((s.end - ba - .6) / .9)));
        from(`#${id}-arrow`, {y:-6}, {y:14, duration:.45, ease:'sine.inOut', yoyo:true, repeat:reps * 2 - 1}, ba + .4);
        btn = `<div id="${id}-b" class="cta-btn rv"><span>${E(s.button.text)}</span><span id="${id}-arrow" class="arrow" aria-hidden="true">↓</span></div>`;
        assertions.push({kind:'appearsBy', selector:`#${id}-b`, bySec:r2(ba + .5)}, {kind:'staysInFrame', selector:`#${id}-b`});
      }
      return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}<h1 class="hook">${lines}</h1>${btn}</div>`;
    },
    chart(s, id) {
      const items = s.items ?? [];
      if (items.length < 2 || items.length > 6) throw new Error('chart precisa de 2 a 6 itens.');
      const unit = E(s.unit ?? '');
      const hasLine = Array.isArray(s.line) && s.line.length === items.length;
      const vals = items.map((it, k) => N(it.value, `chart.items[${k}].value`));
      const maxV = Math.max(1, ...vals.map(v => Math.abs(v)));
      const lVals = hasLine ? s.line.map((v, k) => N(v, `chart.line[${k}]`)) : [];
      const maxL = hasLine ? Math.max(1, ...lVals.map(v => Math.abs(v))) : 1;
      let title = '';
      if (s.title) { const tt = N(s.title.at ?? s.start + .08, 'chart.title.at'); wipe(`${id}-t`, tt); ev(tt, 'title', s.title.text); title = `<h2 id="${id}-t" class="title rv" style="font-size:${fitBlock(s.title.text, 78, 48)}px">${E(s.title.text)}</h2>`; }
      const svgW = WIDTH, svgH = 380, baseY = 320, topY = 48, plotH = baseY - topY;
      const slotW = (svgW - 60) / items.length;
      const barW = Math.min(110, Math.max(46, Math.round(slotW * .54)));
      const xAt = k => Math.round(30 + slotW * (k + .5));
      const gridYs = [topY, Math.round(topY + plotH * .5), baseY];
      const grids = gridYs.map((gy, g) => { from(`#${id}-g${g}`, {opacity:0}, {opacity:.5, duration:.35, ease:'power2.out'}, s.start + .1 + g * .08); return `<line id="${id}-g${g}" x1="16" y1="${gy}" x2="${svgW - 16}" y2="${gy}" stroke="#455346" stroke-width="1.5" opacity="0"/>`; }).join('');
      const bars = items.map((it, k) => {
        const v = vals[k], h = Math.max(10, Math.round((Math.max(0, v) / maxV) * plotH)), y = baseY - h, cx = xAt(k), bx = Math.round(cx - barW / 2);
        const at = N(it.at ?? (s.start + .28 + k * .26), 'chart.item.at');
        from(`#${id}-b${k}`, {attr:{y:baseY, height:0}}, {attr:{y, height:h}, duration:.55, ease:'power2.out'}, at);
        from(`#${id}-v${k}`, {opacity:0, y:10}, {opacity:1, y:0, duration:.28, ease:'power2.out'}, at + .32);
        ev(at, 'bar', it.label);
        assertions.push({kind:'appearsBy', selector:`#${id}-v${k}`, bySec:r2(Math.min(s.end, at + .65))});
        return `<rect id="${id}-b${k}" x="${bx}" y="${baseY}" width="${barW}" height="0" rx="10" fill="${it.highlight ? A : S}"/><text id="${id}-v${k}" class="ch-val" x="${cx}" y="${Math.max(28, y - 14)}" fill="${it.highlight ? A : F}" opacity="0">${E(v)}${unit}</text><text class="ch-lbl" x="${cx}" y="362">${E(it.label)}</text>`;
      }).join('');
      let trend = '';
      if (hasLine) {
        const pts = lVals.map((lv, k) => [xAt(k), Math.round(baseY - (Math.max(0, lv) / maxL) * (plotH * .88))]);
        const d = pts.map(([x, y], k) => `${k === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');
        const ls = N(s.lineAt ?? (s.start + .5 + items.length * .22), 'chart.lineAt');
        const ld = Math.min(1.3, Math.max(.5, (s.end - ls) * .55));
        draw(`${id}-ln`, ls, ld); ev(ls, 'highlight', 'tendência');
        pts.forEach(([x, y], k) => from(`#${id}-pt${k}`, {opacity:0, scale:.3}, {opacity:1, scale:1, duration:.24, ease}, ls + (k / Math.max(1, pts.length - 1)) * ld));
        trend = `<path id="${id}-ln" class="route" pathLength="1" d="${d}" style="stroke:${A};stroke-width:5"/>${pts.map(([x, y], k) => `<circle id="${id}-pt${k}" cx="${x}" cy="${y}" r="8" fill="${A}" stroke="${B}" stroke-width="3" opacity="0"/>`).join('')}`;
      }
      const src = s.source ? `<p class="chart-src">${E(s.source)}</p>` : '';
      return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}${title}<div class="chart-wrap"><svg class="chart-svg" viewBox="0 0 ${svgW} ${svgH}" data-layout-ignore>${grids}<line x1="16" y1="${baseY}" x2="${svgW - 16}" y2="${baseY}" stroke="${S}" stroke-width="2"/>${bars}${trend}</svg>${src}</div></div>`;
    },
    tree(s, id) {
      const br = s.branches ?? [];
      if (br.length < 2 || br.length > 3) throw new Error('tree precisa de 2 ou 3 ramos.');
      const ra = N(s.rootAt ?? s.start + .12, 'tree.rootAt');
      pop(`${id}-r`, ra, .45); ev(ra, 'node', s.root);
      const svgW = WIDTH, svgH = 110;
      const xs = br.length === 2 ? [238, 714] : [158, 476, 794];
      const paths = br.map((b, k) => {
        const at = N(b.at ?? (ra + .35 + k * .28), 'tree.branch.at');
        draw(`${id}-p${k}`, at, .48);
        rise(`${id}-c${k}`, at + .22, .45, 24);
        ev(at, 'branch', b.title);
        assertions.push({kind:'appearsBy', selector:`#${id}-c${k}`, bySec:r2(Math.min(s.end, at + .72))}, {kind:'staysInFrame', selector:`#${id}-c${k}`});
        return `<path id="${id}-p${k}" class="route" pathLength="1" d="M ${svgW / 2} 0 L ${svgW / 2} 52 L ${xs[k]} 52 L ${xs[k]} ${svgH}" style="stroke:${b.highlight ? A : S};stroke-width:${b.highlight ? 6 : 4}"/>`;
      }).join('');
      const cards = br.map((b, k) => `<article id="${id}-c${k}" class="t-card rv ${b.highlight ? 'is-hl' : ''}">${b.tag ? `<span class="t-tag">${E(b.tag)}</span>` : ''}<h3>${E(b.title)}</h3>${b.description ? `<p>${E(b.description)}</p>` : ''}</article>`).join('');
      return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}<div class="tree-wrap"><div id="${id}-r" class="tree-root rv">${E(s.root)}</div><svg class="tree-svg" viewBox="0 0 ${svgW} ${svgH}" data-layout-ignore>${paths}</svg><div class="tree-grid cols-${br.length}">${cards}</div></div></div>`;
    },
    stat(s, id) {
      const val = N(s.value, 'stat.value');
      const at = N(s.at ?? s.start + .15, 'stat.at');
      pop(`${id}-box`, at, .5); ev(at, 'highlight', `${val}${s.suffix ?? ''}`);
      code.push(`tl.to('#${id}-v',{innerText:${val},snap:{innerText:1},duration:1.1,ease:'power2.out'},${r2(at + .12)});`);
      let desc = '';
      if (s.description) { rise(`${id}-d`, at + .35, .45, 18); desc = `<p id="${id}-d" class="note rv">${E(s.description)}</p>`; }
      assertions.push({kind:'appearsBy', selector:`#${id}-box`, bySec:r2(Math.min(s.end, at + .6))});
      return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}<div id="${id}-box" class="stat-hero rv"><span id="${id}-v">0</span><span class="stat-suf">${E(s.suffix ?? '')}</span></div>${desc}</div>`;
    },
    codigo(s, id) {
      // Cena sob medida: canvas desenhado por draw(ctx, t, d, kit), validado antes de entrar na composição.
      const body = readCodeSceneFile(project, s.src);
      const dur = r2(s.end - s.start);
      const kitOpts = {w:CODE_W, h:CODE_H, d:dur, palette:themePalette(c), words:sceneWords(c, s.start, s.end)};
      const probe = probeCodeScene(body, kitOpts);
      const fail = probe.seals.filter(x => x.critical && !x.ok);
      if (fail.length) throw new Error(`Cena sob medida ${s.src}: ${fail.map(x => `${x.label}: ${x.detail}`).join(' | ')}`);
      probe.seals.filter(x => !x.ok).forEach(x => console.warn(`Aviso (${s.src}): ${x.label}. ${x.detail}`));
      codeScenes.push(codeSceneScript({canvasId:`${id}-cv`, body, kitOpts, start:r2(s.start), duration:dur}));
      // Mudanças internas declaradas (tempo local em s) entram no QA de ritmo como eventos visuais.
      (Array.isArray(s.batidas) ? s.batidas : []).forEach(b => { const bt = N(b, 'codigo.batidas'); if (bt > 0 && bt < dur) ev(s.start + bt, 'item', 'sob medida'); });
      assertions.push({kind:'appearsBy', selector:`#${id}-cv`, bySec:r2(Math.min(s.end, s.start + .5))});
      return `<canvas id="${id}-cv" class="code-cv" width="${CODE_W}" height="${CODE_H}" data-layout-ignore></canvas>`;
    },
    media(s, id) {
      const src = String(s.src ?? '');
      if (!src || path.isAbsolute(src) || src.split(/[\\/]/).includes('..') || !src.startsWith('assets/')) throw new Error('media.src deve estar dentro de assets/.');
      if (!fs.existsSync(path.join(project, src))) throw new Error(`Mídia ausente: ${src}`);
      const at = N(s.at ?? s.start + .1, 'media.at');
      pop(`${id}-frame`, at, .5);
      from(`#${id}-img`, {scale:1.0}, {scale:N(s.zoom ?? 1.07, 'media.zoom'), duration:Math.max(.6, s.end - at), ease:'none'}, at);
      ev(at, 'media', s.caption ?? src);
      let cap = '';
      if (s.caption) { rise(`${id}-cap`, at + .3, .45, 16); cap = `<p id="${id}-cap" class="note rv">${E(s.caption)}</p>`; }
      assertions.push({kind:'appearsBy', selector:`#${id}-frame`, bySec:r2(Math.min(s.end, at + .6))});
      // Prints de tela (opcional): altura do quadro, rolagem vertical e destaques em % da imagem.
      if (s.height != null || s.scroll || s.highlights?.length) {
        const fh = N(s.height ?? 500, 'media.height');
        if (s.scroll) {
          const sa = N(s.scroll.at, 'media.scroll.at');
          to(`#${id}-img`, {y:-N(s.scroll.by, 'media.scroll.by'), duration:N(s.scroll.duration ?? 1.2, 'media.scroll.duration'), ease:'power2.inOut'}, sa);
          ev(sa, 'media', 'rolagem');
        }
        const rings = (s.highlights ?? []).map((h, k) => {
          const ha = N(h.at, 'media.highlight.at');
          if (k > 0) to(`#${id}-h${k - 1}`, {opacity:0, duration:.25, ease:'power2.out'}, ha);
          from(`#${id}-h${k}`, {opacity:0, scale:1.08}, {opacity:1, scale:1, duration:.4, ease}, ha);
          ev(ha, 'highlight', h.label ?? 'destaque');
          const [x, y, w, hh] = ['x', 'y', 'w', 'h'].map(f => N(h[f], `media.highlight.${f}`));
          return `<span id="${id}-h${k}" class="media-ring rv" style="left:${x}%;top:${y}%;width:${w}%;height:${hh}%" data-layout-ignore></span>`;
        }).join('');
        return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}<div id="${id}-frame" class="media-frame rv" style="height:${fh}px"><div id="${id}-img" class="media-print" data-layout-allow-overflow><img src="${E(src)}" alt="${E(s.caption ?? '')}" data-layout-allow-overflow/>${rings}</div></div>${cap}</div>`;
      }
      return `<div class="col">${eyebrow(id + '-e', s.eyebrow, s.start + .05)}<div id="${id}-frame" class="media-frame rv"><img id="${id}-img" src="${E(src)}" alt="${E(s.caption ?? '')}" data-layout-allow-overflow/></div>${cap}</div>`;
    },
  };

  const FULL_MODES = new Set(['person-kinetic', 'broll-full', 'pip-demo', 'floating-overlay', 'stage-3d-full', 'cutout-layer', 'virtual-studio-3d', 'live-cursor', 'clone-row', 'orbit-ring', 'code-body']);
  const ADV_MODES = new Set(['stage-3d', 'stage-3d-full', 'cutout-layer', 'virtual-studio-3d', 'live-cursor', 'clone-row', 'orbit-ring', 'code-body']);
  const fullCode = [], brollVideos = [], advHosts = [];
  let fullHtml = '';
  const fFrom = (sel, a, b, t) => fullCode.push(`tl.fromTo(${J(sel)},${J(a)},${J({...b, immediateRender:false})},${r2(t)});`);
  const fTo = (sel, b, t) => fullCode.push(`tl.to(${J(sel)},${J(b)},${r2(t)});`);
  const safeAsset = (src, label) => {
    const p = String(src ?? '');
    if (!p || path.isAbsolute(p) || p.split(/[\\/]/).includes('..') || !p.startsWith('assets/')) throw new Error(`${label} deve estar dentro de assets/.`);
    if (!fs.existsSync(path.join(project, p))) throw new Error(`Mídia ausente: ${p}`);
    return p;
  };

  const F_RENDER = {
    'person-kinetic'(s, id) {
      const lines = (s.lines ?? []).map((l, k) => {
        const at = N(l.at, 'person-kinetic.line.at');
        const col = l.color ? `color:${E(l.color)};` : '';
        const glow = l.accent || l.color ? `text-shadow:0 8px 32px rgba(0,0,0,.85),0 0 28px ${l.color ? E(l.color) : A};` : 'text-shadow:0 8px 28px rgba(0,0,0,.92);';
        fFrom(`#${id}-kl${k}`, {opacity:0, scale:.84, y:26}, {opacity:1, scale:1, y:0, duration:.38, ease:'back.out(1.4)'}, at);
        ev(at, k === 0 ? 'line' : 'highlight', l.text);
        assertions.push({kind:'appearsBy', selector:`#${id}-kl${k}`, bySec:r2(Math.min(s.end, at + .45))});
        return `<span id="${id}-kl${k}" class="pk-line rv ${l.accent ? 'gold' : ''}" style="font-size:${fitLine(l.text, s.size ?? 124, 52, .62)}px;${col}${glow}">${E(l.text)}</span>`;
      }).join('');
      let eb = '';
      if (s.eyebrow) { fFrom(`#${id}-e`, {opacity:0, y:12}, {opacity:1, y:0, duration:.35, ease}, s.start + .05); eb = `<p id="${id}-e" class="pk-eyebrow rv">${E(s.eyebrow)}</p>`; }
      return `<div class="pk-scrim" data-layout-ignore></div><div class="pk-wrap">${eb}<div class="pk-stack">${lines}</div></div>`;
    },
    'broll-full'(s, id) {
      const src = safeAsset(s.src, 'broll-full.src');
      const kind = s.kind ?? (/\.(mp4|webm|mov)$/i.test(src) ? 'video' : 'image');
      let mediaEl = '';
      if (kind === 'video') {
        brollVideos.push({id:`${id}-vid`, src, start:s.start, dur:s.end - s.start});
      } else if (isLiveCursor) {
        safeAsset(s.src, 'live-cursor.src');
        if (s.bgSrc) safeAsset(s.bgSrc, 'live-cursor.bgSrc');
        ev(start, 'scene', 'live-cursor');
        const compHtml = buildLiveCursorSubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else if (isCloneRow) {
        safeAsset(s.src, 'clone-row.src');
        if (s.bgSrc) safeAsset(s.bgSrc, 'clone-row.bgSrc');
        ev(start, 'scene', 'clone-row');
        const compHtml = buildCloneRowSubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else if (isOrbitRing) {
        safeAsset(s.src, 'orbit-ring.src');
        if (s.bgSrc) safeAsset(s.bgSrc, 'orbit-ring.bgSrc');
        ev(start, 'scene', 'orbit-ring');
        const compHtml = buildOrbitRingSubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else if (isCodeBody) {
        safeAsset(s.src, 'code-body.src');
        ev(start, 'scene', 'code-body');
        const compHtml = buildCodeBodySubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else {
        const zoom = N(s.zoom ?? 1.09, 'broll-full.zoom');
        fFrom(`#${id}-bg`, {scale:1.0}, {scale:zoom, duration:Math.max(.5, s.end - s.start), ease:'none'}, s.start);
        mediaEl = `<img id="${id}-bg" class="broll-img" src="${E(src)}" alt="${E(s.label ?? '')}" data-layout-allow-overflow/>`;
      }
      let badge = '';
      if (s.label) {
        fFrom(`#${id}-lbl`, {opacity:0, y:16}, {opacity:1, y:0, duration:.4, ease}, s.start + .15);
        badge = `<div id="${id}-lbl" class="broll-badge rv">${E(s.label)}</div>`;
      }
      return `${mediaEl}<div class="broll-vignette" data-layout-ignore></div>${badge}`;
    },
    'pip-demo'(s, id) {
      const src = safeAsset(s.src, 'pip-demo.src');
      const zoom = N(s.zoom ?? 1.12, 'pip-demo.zoom');
      const panX = N(s.panX ?? -16, 'pip-demo.panX');
      const panY = N(s.panY ?? -12, 'pip-demo.panY');
      fFrom(`#${id}-card`, {opacity:0, x:-32}, {opacity:1, x:0, duration:.45, ease}, s.start + .05);
      fFrom(`#${id}-img`, {scale:1.0, x:0, y:0}, {scale:zoom, x:panX, y:panY, duration:Math.max(.6, s.end - s.start - .2), ease:'power1.inOut'}, s.start + .2);
      let eb = '', cap = '';
      if (s.eyebrow) { fFrom(`#${id}-e`, {opacity:0, y:12}, {opacity:1, y:0, duration:.35, ease}, s.start + .08); eb = `<p id="${id}-e" class="demo-eyebrow rv">${E(s.eyebrow)}</p>`; }
      if (s.caption) { fFrom(`#${id}-c`, {opacity:0, y:14}, {opacity:1, y:0, duration:.4, ease}, s.start + .35); cap = `<p id="${id}-c" class="demo-caption rv">${E(s.caption)}</p>`; }
      assertions.push({kind:'appearsBy', selector:`#${id}-card`, bySec:r2(Math.min(s.end, s.start + .6))});
      return `${eb}<div id="${id}-card" class="demo-frame rv"><img id="${id}-img" src="${E(src)}" alt="${E(s.caption ?? '')}" data-layout-allow-overflow/></div><div class="pip-ring" data-layout-ignore></div>${cap}`;
    },
    'floating-overlay'(s, id) {
      fFrom(`#${id}-scrim`, {opacity:0}, {opacity:1, duration:.35, ease:'power2.out'}, s.start);
      fFrom(`#${id}-box`, {opacity:0, y:36, scale:.95}, {opacity:1, y:0, scale:1, duration:.48, ease}, s.start + .12);
      let body = '';
      if (Array.isArray(s.rows) && s.rows.length) {
        const heads = (s.headers ?? []).length ? `<div class="fo-row fo-head">${s.headers.map(h => `<span>${E(h)}</span>`).join('')}</div>` : '';
        const rowsHtml = s.rows.map((row, k) => {
          const rt = N(s.start + .28 + k * .18, 'row.at');
          fFrom(`#${id}-r${k}`, {opacity:0, x:-18}, {opacity:1, x:0, duration:.32, ease}, rt);
          ev(rt, 'item', String(row[0] ?? ''));
          return `<div id="${id}-r${k}" class="fo-row rv ${s.highlightRow === k ? 'is-hl' : ''}">${row.map((cell, ci) => `<span class="${ci === row.length - 1 ? 'fo-num' : ''}">${E(cell)}</span>`).join('')}</div>`;
        }).join('');
        body = `<div class="fo-table">${heads}${rowsHtml}</div>`;
      } else if (isLiveCursor) {
        safeAsset(s.src, 'live-cursor.src');
        if (s.bgSrc) safeAsset(s.bgSrc, 'live-cursor.bgSrc');
        ev(start, 'scene', 'live-cursor');
        const compHtml = buildLiveCursorSubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else if (isCloneRow) {
        safeAsset(s.src, 'clone-row.src');
        if (s.bgSrc) safeAsset(s.bgSrc, 'clone-row.bgSrc');
        ev(start, 'scene', 'clone-row');
        const compHtml = buildCloneRowSubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else if (isOrbitRing) {
        safeAsset(s.src, 'orbit-ring.src');
        if (s.bgSrc) safeAsset(s.bgSrc, 'orbit-ring.bgSrc');
        ev(start, 'scene', 'orbit-ring');
        const compHtml = buildOrbitRingSubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else if (isCodeBody) {
        safeAsset(s.src, 'code-body.src');
        ev(start, 'scene', 'code-body');
        const compHtml = buildCodeBodySubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else {
        body = `<p class="fo-text">${E(s.text ?? '')}</p>${s.note ? `<p class="fo-note">${E(s.note)}</p>` : ''}`;
      }
      const src = s.source ? `<p class="fo-src">${E(s.source)}</p>` : '';
      assertions.push({kind:'appearsBy', selector:`#${id}-box`, bySec:r2(Math.min(s.end, s.start + .65))});
      return `<div id="${id}-scrim" class="fo-scrim rv" data-layout-ignore></div><div id="${id}-box" class="fo-card rv">${s.eyebrow ? `<p class="eyebrow">${E(s.eyebrow)}</p>` : ''}${s.title ? `<h2 class="fo-title">${E(s.title)}</h2>` : ''}${body}${src}</div>`;
    },
  };

  // ---------- Cenas ----------
  fs.mkdirSync(path.join(project, 'compositions'), {recursive:true});
  let prevEnd = 0, html = '';
  const hasDynamicModes = scenes.some(s => FULL_MODES.has(s.type));
  if (LAND && hasDynamicModes) throw new Error(`Em 16:9 só entram cenas do painel; tela cheia (${scenes.filter(s => FULL_MODES.has(s.type)).map(s => s.type).join(', ')}) ainda é só vertical.`);
  if (LAND && c.layout?.mode === 'tela-cheia') throw new Error('O modo tela-cheia ainda é só vertical.');
  const hasThree = scenes.some(s => s.type === 'stage-3d' || s.type === 'stage-3d-full' || s.type === 'virtual-studio-3d');
  if (hasThree) ensureThreeVendor(project);
  const subFont = `@font-face{font-family:Manrope;src:url('assets/fonts/Manrope.ttf') format('truetype');font-weight:200 800;font-display:block}`;
  const glowSpots = [[-180, -120], [420, 80], [80, 360], [520, -60], [-60, 260], [360, 380]];
  const modeTimeline = [];
  scenes.forEach((s, i) => {
    const start = N(s.start, `cena ${i + 1}.start`), end = N(s.end, `cena ${i + 1}.end`);
    if (end <= start || start < prevEnd - .001 || end > D + .001) throw new Error(`Cena ${i + 1}: tempos inválidos ou sobrepostos.`);
    const isFull = FULL_MODES.has(s.type);
    const isAdv = ADV_MODES.has(s.type);
    if (!isFull && !isAdv && !R[s.type]) throw new Error(`Tipo de cena desconhecido: ${s.type}`);
    prevEnd = end;
    const id = `s${i + 1}`;
    const mode = isFull ? s.type : 'split';
    modeTimeline.push({start, end, mode});
    if (isAdv) {
      const dur = end - start;
      const isStage3d = s.type === 'stage-3d' || s.type === 'stage-3d-full';
      const isVirtualStudio = s.type === 'virtual-studio-3d';
      const isLiveCursor = s.type === 'live-cursor';
      const isCloneRow = s.type === 'clone-row';
      const isOrbitRing = s.type === 'orbit-ring';
      const isCodeBody = s.type === 'code-body';
      const compId = `${id}-${isStage3d ? '3d' : isVirtualStudio ? 'vstudio' : isLiveCursor ? 'cursor' : isCloneRow ? 'clonerow' : isOrbitRing ? 'orbit' : isCodeBody ? 'codebody' : 'cutout'}`;
      const compH = isFull ? 1920 : H;
      if (isStage3d) {
        (s.cards ?? []).forEach((card, k) => {
          safeAsset(card.src, `${s.type}.cards[${k}].src`);
          ev(start + (k * dur) / Math.max(1, (s.cards ?? []).length), k === 0 ? 'scene' : 'item', card.label || `card-${k + 1}`);
        });
        const compHtml = buildStage3DSubcomp({compId, scene: s, width: 1080, height: compH, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else if (isVirtualStudio) {
        safeAsset(s.src, 'virtual-studio-3d.src');
        if (s.rawBgSrc) safeAsset(s.rawBgSrc, 'virtual-studio-3d.rawBgSrc');
        ev(start, 'scene', 'virtual-studio-3d');
        (s.backLines ?? []).forEach((l) => ev(start + Number(l.at ?? 0), 'line', l.text));
        const compHtml = buildVirtualStudio3DSubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else if (isLiveCursor) {
        safeAsset(s.src, 'live-cursor.src');
        if (s.bgSrc) safeAsset(s.bgSrc, 'live-cursor.bgSrc');
        ev(start, 'scene', 'live-cursor');
        const compHtml = buildLiveCursorSubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else if (isCloneRow) {
        safeAsset(s.src, 'clone-row.src');
        if (s.bgSrc) safeAsset(s.bgSrc, 'clone-row.bgSrc');
        ev(start, 'scene', 'clone-row');
        const compHtml = buildCloneRowSubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else if (isOrbitRing) {
        safeAsset(s.src, 'orbit-ring.src');
        if (s.bgSrc) safeAsset(s.bgSrc, 'orbit-ring.bgSrc');
        ev(start, 'scene', 'orbit-ring');
        const compHtml = buildOrbitRingSubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else if (isCodeBody) {
        safeAsset(s.src, 'code-body.src');
        ev(start, 'scene', 'code-body');
        const compHtml = buildCodeBodySubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      } else {
        safeAsset(s.src, 'cutout-layer.src');
        if (s.bgSrc) safeAsset(s.bgSrc, 'cutout-layer.bgSrc');
        ev(start, 'scene', 'cutout-layer');
        (s.backLines ?? []).forEach((l) => ev(start + Number(l.at ?? 0), 'line', l.text));
        const compHtml = buildCutoutLayerSubcomp({compId, scene: s, width: 1080, height: 1920, duration: dur, theme: {background: B, foreground: F, accent: A, secondary: S}, fontCss: subFont});
        fs.writeFileSync(path.join(project, 'compositions', `${compId}.html`), compHtml);
      }
      advHosts.push(`<div id="${compId}" class="clip adv-host ${isFull ? 'adv-full' : 'adv-upper'}" data-composition-id="${compId}" data-composition-src="compositions/${compId}.html" data-start="${r2(start)}" data-duration="${r2(dur)}" data-track-index="6" data-track-kind="graphics" data-width="1080" data-height="${compH}"></div>`);
    } else if (isFull) {
      const inner = F_RENDER[s.type]({...s, start, end}, id);
      if (end < D - .05) fTo(`#${id}-in`, {opacity:0, duration:.22, ease:'power2.in'}, end - .24);
      ev(start, 'scene', s.type);
      fullHtml += `<section id="${id}" class="full-scene clip" data-start="${r2(start)}" data-duration="${r2(end - start)}" data-track-index="1"><div id="${id}-in" class="full-in">${inner}</div></section>`;
    } else {
      const inner = R[s.type]({...s, start, end}, id);
      if (end < D - .05) to(`#${id}-in`, {opacity:0, y:-28, duration:.3, ease:'power2.in'}, end - .32);
      const [gx, gy] = glowSpots[i % glowSpots.length];
      if (i === 0) from('#glow', {x:gx, y:gy, opacity:0}, {x:gx, y:gy, opacity:1, duration:1.2, ease:'power2.out'}, 0);
      else to('#glow', {x:gx, y:gy, duration:1.6, ease:'power2.inOut'}, start - .2);
      ev(start, 'scene', `${s.type}`);
      html += `<section id="${id}" class="scene clip" data-start="${r2(start)}" data-duration="${r2(end - start)}" data-track-index="1"><div id="${id}-in" class="scene-in">${inner}</div></section>`;
    }
  });

  // Trilha de capítulos (opcional): rótulos acendem quando o tema é falado.
  let rail = '';
  if (c.chapters?.length) {
    from('#rail-progress', {scaleX:0}, {scaleX:1, duration:D, ease:'none'}, 0);
    rail = `<div class="rail"><div class="rail-labels">${c.chapters.map((ch, k) => { const at = N(ch.at, 'chapter.at'); from(`#ch${k}`, {color:S}, {color:A, duration:.4, ease:'power2.out'}, at); ev(at, 'chapter', ch.label); return `<span id="ch${k}">${E(ch.label)}</span>`; }).join('')}</div><div class="rail-line" data-layout-ignore><div id="rail-progress" class="rail-progress"></div></div></div>`;
  }

  const font = `@font-face{font-family:Manrope;src:url('assets/fonts/Manrope.ttf') format('truetype');font-weight:200 800;font-display:block}`;
  const upperCss = `${font}*{box-sizing:border-box}#root{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;background:${B};color:${F};font-family:Manrope,sans-serif}
#glow{position:absolute;left:0;top:0;width:900px;height:900px;border-radius:50%;background:radial-gradient(circle,rgba(238,198,109,.16) 0%,rgba(165,195,179,.07) 38%,rgba(23,27,26,0) 70%);opacity:0;pointer-events:none}
.masthead{position:absolute;left:64px;right:64px;top:56px;display:flex;justify-content:space-between;font-size:23px;font-weight:650;letter-spacing:3px;color:${S};border-bottom:2px solid rgba(165,195,179,.3);padding-bottom:24px;z-index:2}.masthead .brand-name{color:${F};letter-spacing:2px}
${c.layout?.mode === 'tela-cheia' ? '#root{background:transparent}#glow{display:none}' : ''}
.scene{position:absolute;inset:0}.scene-in{position:absolute;left:64px;right:64px;top:150px;bottom:${c.chapters?.length ? 120 : 70}px}
.col{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:26px}
.rv{opacity:0}.gold{color:${A}}.gold-soft{color:${F}}
.eyebrow{margin:0;font-size:24px;font-weight:750;letter-spacing:3px;color:${S}}
.hook{margin:0;font-weight:800;line-height:1.04;letter-spacing:-.04em}.hl{display:block;width:fit-content;max-width:100%}
.paths-title{margin-bottom:6px}
.big{margin:0;font-weight:800;line-height:1.1;letter-spacing:-.035em}.title{margin:0;font-weight:800;line-height:1.1;letter-spacing:-.03em}
.mk{--mark:0;background-image:linear-gradient(${A},${A});background-repeat:no-repeat;background-size:calc(var(--mark)*100%) .09em;background-position:0 96%;padding-bottom:.06em;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.note{margin:0;font-size:36px;line-height:1.35;font-weight:600;color:${S};letter-spacing:-.01em}.note.center{text-align:center}
.brand{font-weight:800;letter-spacing:-.045em;line-height:1;color:${F};display:flex}.brand .ch{display:inline-block}.brand-bar{width:220px;height:8px;border-radius:4px;background:${A};transform-origin:left center}
.tagline{margin:0;font-size:56px;line-height:1.18;font-weight:750;letter-spacing:-.02em}
.rows{display:flex;flex-direction:column;gap:20px}.row{display:flex;align-items:center;gap:30px;height:128px;padding:0 34px;border:2px solid rgba(165,195,179,.35);border-radius:26px;background:rgba(165,195,179,.06)}.row .num{font-size:28px;font-weight:800;color:${A};font-variant-numeric:tabular-nums}.row p{margin:0;font-weight:750;letter-spacing:-.02em;line-height:1.1}
.slot{position:relative;height:600px}.swap-block{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:22px}.swap-label{margin:0;font-size:28px;font-weight:750;letter-spacing:2.5px;color:${S};text-transform:uppercase}.swap-label.gold{color:${A}}
.strike{--strike:0;background-image:linear-gradient(${S},${S});background-repeat:no-repeat;background-size:calc(var(--strike)*100%) .08em;background-position:0 58%;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.flow{display:flex;flex-direction:column;align-items:center;gap:0}.node{min-width:520px;max-width:100%;text-align:center;padding:28px 44px;border:2px solid rgba(165,195,179,.45);border-radius:28px;background:rgba(165,195,179,.07);font-weight:750;letter-spacing:-.02em;line-height:1.15}.node.is-accent{border-color:${A};color:${A};background:rgba(238,198,109,.1)}
.conn{width:40px;height:70px;display:block}.route{fill:none;stroke:${S};stroke-width:5;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1}
.paths{position:relative;width:100%}.paths svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.dot{fill:${S}}
.origin{position:absolute;left:0;width:270px;height:104px;display:grid;place-items:center;border:2px solid ${A};border-radius:24px;background:${B};font-size:34px;font-weight:800;color:${F}}
.branch-label{position:absolute;right:0;font-size:28px;font-weight:700;color:${S}}.hl-label{position:absolute;right:0;font-size:30px;font-weight:750;color:${A}}
.cta-btn{align-self:flex-start;display:flex;align-items:center;gap:26px;padding:26px 40px;border-radius:999px;background:${A};color:${B};font-size:50px;font-weight:800;letter-spacing:-.02em}.arrow{display:inline-block;font-size:56px;line-height:1}
.chart-wrap{display:flex;flex-direction:column;gap:14px}.chart-svg{width:100%;height:380px;overflow:visible}.ch-val{font-size:26px;font-weight:800;text-anchor:middle}.ch-lbl{font-size:24px;font-weight:700;fill:${S};text-anchor:middle}.chart-src{margin:0;font-size:20px;font-weight:600;color:${S};text-align:right}
.tree-wrap{display:flex;flex-direction:column;align-items:center;width:100%}.tree-root{padding:20px 38px;border:2px solid ${A};border-radius:22px;background:${B};font-size:34px;font-weight:800;color:${F};text-align:center}.tree-svg{width:100%;height:110px;display:block}.tree-grid{width:100%;display:grid;gap:22px}.cols-2{grid-template-columns:repeat(2,1fr)}.cols-3{grid-template-columns:repeat(3,1fr)}.t-card{padding:24px 26px;border-radius:24px;border:2px solid rgba(165,195,179,.4);background:rgba(165,195,179,.07);display:flex;flex-direction:column;gap:10px}.t-card.is-hl{border-color:${A};background:rgba(238,198,109,.12)}.t-tag{font-size:18px;font-weight:800;letter-spacing:2px;color:${A}}.t-card h3{margin:0;font-size:32px;font-weight:800;line-height:1.15;color:${F}}.t-card p{margin:0;font-size:23px;line-height:1.35;color:${S}}
.stat-hero{display:flex;align-items:baseline;gap:18px;font-size:172px;font-weight:800;line-height:1;letter-spacing:-.05em;color:${A}}.stat-suf{font-size:84px;letter-spacing:-.03em;color:${F}}
.code-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
.media-frame{width:100%;height:500px;border-radius:28px;border:2px solid rgba(165,195,179,.35);overflow:hidden;background:#1f2623}.media-frame img{width:100%;height:100%;object-fit:cover;display:block}.media-print{position:relative;width:100%}.media-frame .media-print img{height:auto}.media-ring{position:absolute;border:6px solid ${A};border-radius:18px;box-shadow:0 0 0 3px ${B},0 14px 34px rgba(0,0,0,.28)}
.rail{position:absolute;left:64px;right:64px;bottom:44px;height:60px;z-index:2}.rail-labels{display:flex;justify-content:space-between;font-size:22px;letter-spacing:1.5px;font-weight:700;color:${S}}.rail-line{height:3px;background:rgba(165,195,179,.22);margin-top:18px}.rail-progress{height:100%;width:100%;background:${A};transform-origin:left center}`;
  const upperBody = `<div id="glow" data-layout-ignore></div><div class="masthead"><span>${E(c.series ?? '')}</span><span class="brand-name">${E(c.badge ?? '')}</span></div>${html}${rail}`;
  const sub = (id, css, body, script, height, dur, width = 1080) => `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"></head><body><template><style>${css}</style><div id="root" data-composition-id="${id}" data-width="${width}" data-height="${height}" data-duration="${r2(dur)}">${body}</div><script>const tl=gsap.timeline({paused:true});\n${script}\nwindow.__timelines=window.__timelines||{};window.__timelines[${J(id)}]=tl;</script></template></body></html>`;
  fs.mkdirSync(path.join(project, 'compositions'), {recursive:true});
  fs.writeFileSync(path.join(project, 'compositions', 'upper.html'), sub('upper', upperCss, upperBody, (codeScenes.length ? [CODE_SCENE_RUNTIME, ...codeScenes] : []).concat(code).join('\n'), H, D));
  const fullPath = path.join(project, 'compositions', 'full.html');
  if (hasDynamicModes && fullHtml) {
    const fullCss = `${font}*{box-sizing:border-box}#root{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;background:transparent;color:${F};font-family:Manrope,sans-serif}
.full-scene,.full-in{position:absolute;inset:0}.rv{opacity:0}.gold{color:${A}}
.eyebrow{margin:0 0 10px;font-size:22px;font-weight:800;letter-spacing:3px;color:${A}}
.pk-scrim{position:absolute;left:0;right:0;bottom:0;height:960px;background:linear-gradient(to top,rgba(15,18,17,.88) 0%,rgba(15,18,17,.45) 55%,rgba(15,18,17,0) 100%);pointer-events:none}
.pk-wrap{position:absolute;left:56px;right:56px;top:1160px;display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center}
.pk-eyebrow{margin:0;font-size:24px;font-weight:800;letter-spacing:3.5px;color:${A};background:rgba(15,18,17,.75);padding:6px 18px;border-radius:999px}
.pk-stack{display:flex;flex-direction:column;align-items:center;gap:6px}.pk-line{display:block;font-weight:800;line-height:1.02;letter-spacing:-.04em;color:${F};text-transform:uppercase}
.broll-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.broll-vignette{position:absolute;inset:0;background:radial-gradient(circle at 50% 45%,rgba(15,18,17,0) 35%,rgba(15,18,17,.72) 100%);pointer-events:none}
.broll-badge{position:absolute;left:64px;top:84px;padding:12px 24px;border-radius:999px;background:rgba(23,27,26,.82);border:2px solid rgba(238,198,109,.55);font-size:22px;font-weight:800;letter-spacing:2.5px;color:${A}}
.demo-eyebrow{position:absolute;left:40px;top:448px;margin:0;font-size:22px;font-weight:800;letter-spacing:3px;color:${A}}
.demo-frame{position:absolute;left:36px;top:498px;width:658px;height:760px;border-radius:26px;border:2px solid rgba(165,195,179,.45);overflow:hidden;background:#121615;box-shadow:0 28px 70px rgba(0,0,0,.6)}
.demo-frame img{width:100%;height:100%;object-fit:cover;display:block}
.pip-ring{position:absolute;left:724px;top:580px;width:320px;height:540px;border-radius:28px;border:3px solid ${A};box-shadow:0 20px 50px rgba(0,0,0,.55);pointer-events:none}
.demo-caption{position:absolute;left:40px;top:1286px;width:650px;margin:0;font-size:30px;font-weight:700;line-height:1.3;color:${F}}
.fo-scrim{position:absolute;inset:0;background:rgba(15,18,17,.76);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);pointer-events:none}
.fo-card{position:absolute;left:56px;right:56px;top:380px;padding:38px 40px;border-radius:30px;background:rgba(28,34,31,.94);border:2px solid rgba(165,195,179,.4);box-shadow:0 36px 90px rgba(0,0,0,.65);display:flex;flex-direction:column;gap:20px}
.fo-title{margin:0;font-size:50px;font-weight:800;line-height:1.12;letter-spacing:-.03em;color:${F}}
.fo-table{display:flex;flex-direction:column;gap:12px}
.fo-row{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:16px;align-items:center;padding:18px 22px;border-radius:16px;background:rgba(165,195,179,.08);border:1px solid rgba(165,195,179,.22);font-size:26px;font-weight:700;color:${F}}
.fo-row.fo-head{background:transparent;border:none;padding:6px 22px;font-size:20px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:${S}}
.fo-row.is-hl{background:rgba(238,198,109,.16);border-color:${A}}.fo-num{text-align:right;color:${A};font-variant-numeric:tabular-nums}
.fo-text{margin:0;font-size:42px;font-weight:750;line-height:1.25;color:${F}}.fo-note{margin:0;font-size:28px;font-weight:600;color:${S}}
.fo-src{margin:4px 0 0;font-size:19px;font-weight:600;color:${S};text-align:right}`;
    fs.writeFileSync(fullPath, sub('full', fullCss, fullHtml, fullCode.join('\n'), 1920, D));
  } else {
    fs.rmSync(fullPath, {force: true});
  }

  // ---------- Legendas v2: boxed (padrão) ou clean (estilo cinema) ----------
  const cs = {maxWords:3, maxChars:22, fontSize:50, pause:.3, variant:'boxed', uppercase:false, ...c.captionStyle};
  const kw = new Set((cs.keywords ?? []).map(k => k.toLowerCase()));
  const norm = w => w.toLowerCase().replace(/[^\p{L}\p{N}-]/gu, '');
  const words = (c.captions ?? []).flatMap(g => g.words ?? []).map(w => ({word:String(w.word).trim(), start:N(w.start, 'word.start'), end:N(w.end, 'word.end')})).filter(w => w.word);
  if (words.length && c.timing?.firstWordStart != null && words[0].start < c.timing.firstWordStart) words[0].start = N(c.timing.firstWordStart, 'firstWordStart');
  const groups = []; let cur = [];
  words.forEach((w, k) => {
    const prev = words[k - 1];
    const chars = cur.reduce((n, x) => n + x.word.length + 1, 0) + w.word.length;
    if (cur.length && (cur.length >= cs.maxWords || chars > cs.maxChars || (prev && w.start - prev.end > cs.pause))) { groups.push(cur); cur = []; }
    cur.push(w);
    if (/[.!?,;:]$/.test(w.word)) { groups.push(cur); cur = []; }
  });
  if (cur.length) groups.push(cur);
  const isCleanCap = cs.variant === 'clean';
  const capBoxCss = isCleanCap
    ? `position:absolute;top:${hasDynamicModes ? 470 : 30}px;left:64px;right:64px;margin:0 auto;width:fit-content;max-width:952px;text-align:center;font-size:${cs.fontSize}px;font-weight:800;line-height:1.3;letter-spacing:-.01em;padding:8px 20px;border-radius:12px;background:rgba(15,18,17,.82);text-shadow:0 2px 10px rgba(0,0,0,.85);${cs.uppercase ? 'text-transform:uppercase;' : ''}`
    : `position:absolute;top:30px;left:${LAND ? 40 : 90}px;right:${LAND ? 40 : 90}px;margin:0;text-align:center;font-size:${cs.fontSize}px;font-weight:800;line-height:1.35;letter-spacing:-.02em;padding:12px 22px;border-radius:16px;background:${B};border:2px solid rgba(165,195,179,.4);${cs.uppercase ? 'text-transform:uppercase;' : ''}`;
  const capCss = `${font}*{box-sizing:border-box}#root{position:absolute;inset:0;width:100%;height:100%;font-family:Manrope,sans-serif;color:${F};pointer-events:none;background:transparent}.cap{${capBoxCss}}.w{--on:0;background-image:linear-gradient(${A},${A});background-repeat:no-repeat;background-size:calc(var(--on)*100%) 100%;border-radius:6px;padding:0 4px}.kw{color:${A}}`;
  let capHosts = '';
  const compDir = path.join(project, 'compositions');
  for (const f of fs.readdirSync(compDir)) if (/^captions(-\d+)?\.html$/.test(f)) fs.rmSync(path.join(compDir, f), {force: true});
  const CHUNK = 10;
  for (let ch = 0; ch < Math.ceil(groups.length / CHUNK); ch++) {
    const slice = groups.slice(ch * CHUNK, (ch + 1) * CHUNK);
    if (!slice.length) continue;
    const originT = slice[0][0].start;
    const lastIdx = Math.min(groups.length - 1, (ch + 1) * CHUNK - 1);
    const nextGroupStart = groups[lastIdx + 1]?.[0].start ?? D;
    const sliceEnd = Math.min(D, nextGroupStart, slice.at(-1).at(-1).end + .25);
    const sliceDur = sliceEnd - originT;
    if (sliceDur <= 0) continue;
    const capCode = []; let caps = '';
    slice.forEach((g, localIdx) => {
      const i = ch * CHUNK + localIdx;
      const st = g[0].start, next = groups[i + 1]?.[0].start ?? D;
      const en = Math.min(sliceEnd, next, g.at(-1).end + .25);
      if (en <= st) return;
      caps += `<p id="cap${i}" class="cap clip" data-start="${r2(st - originT)}" data-duration="${r2(en - st)}" data-track-index="1">${g.map((w, j) => `<span id="cw${i}-${j}" class="w ${kw.has(norm(w.word)) ? 'kw' : ''}">${E(w.word)}</span>`).join(' ')}</p>`;
      g.forEach((w, j) => {
        const a = Math.max(st, w.start), b = Math.min(en, Math.max(w.end, a + .08));
        capCode.push(`tl.set('#cw${i}-${j}',{'--on':1,color:${J(B)}},${r2(a - originT)});`);
        capCode.push(`tl.set('#cw${i}-${j}',{'--on':0,color:${J(kw.has(norm(w.word)) ? A : F)}},${r2(b - originT)});`);
      });
    });
    const capId = `captions-${ch}`;
    fs.writeFileSync(path.join(project, 'compositions', `${capId}.html`), sub(capId, capCss, caps, capCode.join('\n'), CAP_H, sliceDur, CAP_W));
    capHosts += `<div id="${capId}" class="caption-host clip" data-composition-id="${capId}" data-composition-src="compositions/${capId}.html" data-start="${r2(originT)}" data-duration="${r2(sliceDur)}" data-track-index="2" data-track-kind="captions" data-width="${CAP_W}" data-height="${CAP_H}"></div>`;
  }
  fs.rmSync(path.join(project, 'compositions', 'captions.html'), {force: true});

  // ---------- Modos de enquadramento dinâmicos + Punch-ins na gravação ----------
  const initMain = [];
  if (hasDynamicModes) {
    const capSplitY = isCleanCap ? -440 : 0;
    const modeSpec = {
      split: {upper:1, clip:'inset(1080px 0px 0px 0px round 0px)', x:0, y:0, scale:1, capY:capSplitY},
      'person-kinetic': {upper:0, clip:'inset(0px 0px 0px 0px round 0px)', x:0, y:-340, scale:1.06, capY:0},
      'floating-overlay': {upper:0, clip:'inset(0px 0px 0px 0px round 0px)', x:0, y:-340, scale:1.04, capY:0},
      'broll-full': {upper:0, clip:'inset(0px 0px 0px 0px round 0px)', x:0, y:-340, scale:1, capY:0},
      'stage-3d-full': {upper:0, clip:'inset(0px 0px 0px 0px round 0px)', x:0, y:-340, scale:1, capY:0},
      'cutout-layer': {upper:0, clip:'inset(0px 0px 0px 0px round 0px)', x:0, y:-340, scale:1, capY:0},
      'virtual-studio-3d': {upper:0, clip:'inset(0px 0px 0px 0px round 0px)', x:0, y:-340, scale:1, capY:0},
      'live-cursor': {upper:0, clip:'inset(0px 0px 0px 0px round 0px)', x:0, y:-340, scale:1, capY:0},
      'clone-row': {upper:0, clip:'inset(0px 0px 0px 0px round 0px)', x:0, y:-340, scale:1, capY:0},
      'orbit-ring': {upper:0, clip:'inset(0px 0px 0px 0px round 0px)', x:0, y:-340, scale:1, capY:0},
      'code-body': {upper:0, clip:'inset(0px 0px 0px 0px round 0px)', x:0, y:-340, scale:1, capY:0},
      'pip-demo': {upper:0, clip:'inset(580px 36px 800px 724px round 28px)', x:344, y:-580, scale:0.42, capY:0},
    };
    modeTimeline.forEach((m, idx) => {
      const sp = modeSpec[m.mode];
      if (idx === 0) {
        initMain.push(`gsap.set('#upper-shell',{opacity:${sp.upper}});`);
        initMain.push(`gsap.set('#divider',{opacity:${sp.upper}});`);
        initMain.push(`gsap.set('#rec-box',{clipPath:${J(sp.clip)}});`);
        initMain.push(`gsap.set('#rec-zoom',{x:${sp.x},y:${sp.y},scale:${sp.scale}});`);
        if (isCleanCap) initMain.push(`gsap.set('#cap-layer',{y:${sp.capY}});`);
      } else if (m.mode !== modeTimeline[idx - 1].mode) {
        main.push(`tl.to('#upper-shell',{opacity:${sp.upper},duration:.28,ease:'power2.inOut'},${r2(m.start)});`);
        main.push(`tl.to('#divider',{opacity:${sp.upper},duration:.28,ease:'power2.inOut'},${r2(m.start)});`);
        main.push(`tl.to('#rec-box',{clipPath:${J(sp.clip)},duration:.38,ease:'power2.inOut'},${r2(m.start)});`);
        main.push(`tl.to('#rec-zoom',{x:${sp.x},y:${sp.y},scale:${sp.scale},duration:.38,ease:'power2.inOut'},${r2(m.start)});`);
        if (isCleanCap) main.push(`tl.to('#cap-layer',{y:${sp.capY},duration:.28,ease:'power2.inOut'},${r2(m.start)});`);
      }
    });
  }
  const origin = c.punch?.origin ?? '42% 40%';
  const punchTarget = hasDynamicModes ? '#rec-punch' : '#rec-zoom';
  (c.punchIns ?? []).forEach((p) => {
    const at = N(p.at, 'punch.at'), scale = N(p.scale ?? c.punch?.scale ?? 1.08, 'punch.scale');
    const hold = p.hold == null ? null : N(p.hold, 'punch.hold');
    main.push(`tl.fromTo('${punchTarget}',{scale:1},{scale:${scale},duration:.55,ease:'power2.inOut',immediateRender:false},${r2(at)});`);
    if (hold != null && at + .55 + hold < D) main.push(`tl.to('${punchTarget}',{scale:1,duration:.7,ease:'power2.inOut'},${r2(at + .55 + hold)});`);
    ev(at, 'punch', `zoom ${scale}`);
  });
  // Trilha da pessoa: operações sem custo (cor e luz) entram na timeline; as pagas ficam pendentes.
  const personEntries = normalizePersonTrack({...c, duration:D});
  const personTl = personTrackTimeline(personEntries, D, '#recording');
  main.push(...personTl.lines);
  personTl.events.forEach(e => ev(e.t, e.kind, e.label));
  main.push(`tl.fromTo('#progress',{scaleX:0},{scaleX:1,duration:${r2(D)},ease:'none',immediateRender:false},0);`);

  const fit = c.layout?.fit ?? 'contain', pos = c.layout?.objectPosition ?? '50% 50%';
  const rec = c.recording;
  const hasMasterAudio = Boolean(c.audio && fs.existsSync(path.join(project, c.audio)));
  if (!rec || !fs.existsSync(path.join(project, rec))) throw new Error(`Gravação ausente: ${rec}`);
  const recVol = Number.isFinite(Number(c.recordingVolume)) ? Number(c.recordingVolume) : 1;
  const audioVol = Number.isFinite(Number(c.audioVolume)) ? Number(c.audioVolume) : 1;
  const audioTag = hasMasterAudio ? `<audio id="master-audio" src="${E(c.audio)}" data-start="0" data-duration="${r2(D)}" data-track-index="3" data-volume="${r2(audioVol)}"></audio>` : '';
  const brollVidTags = brollVideos.map(v => `<video id="${v.id}" class="clip broll-vid" src="${E(v.src)}" muted playsinline data-start="${r2(v.start)}" data-duration="${r2(v.dur)}" data-track-index="4"></video>`).join('');
  const fullHost = hasDynamicModes && fullHtml ? `<div id="stage-full" class="clip" data-composition-id="full" data-composition-src="compositions/full.html" data-start="0" data-duration="${r2(D)}" data-track-index="5" data-track-kind="graphics" data-width="1080" data-height="1920"></div>` : '';
  const advHostMarkup = advHosts.join('');
  const advCss = advHosts.length ? `.adv-upper{position:absolute;left:0;top:0;width:1080px;height:${H}px;z-index:2}.adv-full{position:absolute;inset:0;width:1080px;height:1920px;z-index:4}` : '';
  const recMarkup = hasDynamicModes
    ? `<div id="canvas-bg" data-layout-ignore></div><div id="rec-box"><div id="rec-zoom" data-layout-allow-overflow><div id="rec-punch" data-layout-allow-overflow><div id="rec-offset" data-layout-allow-overflow><video id="recording" class="clip" ${c.layout?.recordingFrame ? 'data-layout-allow-overflow' : ''} style="${recordingStyle(c.layout)}" src="${E(rec)}" playsinline ${hasMasterAudio ? 'muted' : `data-has-audio="true" data-volume="${r2(recVol)}"`} data-start="0" data-duration="${r2(D)}" data-track-index="0"></video></div></div></div></div>`
    : `<div id="rec-wrap"><div id="rec-zoom" data-layout-allow-overflow><video id="recording" class="clip" ${c.layout?.recordingFrame ? 'data-layout-allow-overflow' : ''} style="${recordingStyle(c.layout)}" src="${E(rec)}" playsinline ${hasMasterAudio ? 'muted' : `data-has-audio="true" data-volume="${r2(recVol)}"`} data-start="0" data-duration="${r2(D)}" data-track-index="0"></video></div></div>`;
  const envSafe = process.env.HF_SAFE_ZONES;
  const safeGuideMode = envSafe === 'off' ? null : (envSafe || c.safeZoneGuide || null);
  let safeZoneCss = '';
  let safeZoneHtml = '';
  if (!LAND && safeGuideMode && ['all', 'reels', 'tiktok', 'shorts'].includes(String(safeGuideMode).toLowerCase())) {
    const modeKey = String(safeGuideMode).toLowerCase();
    const spec = modeKey === 'all' ? universalSafeZone(1080, 1920) : PLATFORM_SAFE_ZONES[modeKey];
    const label = modeKey === 'all' ? 'ZONA SEGURA: REELS + TIKTOK + SHORTS' : `ZONA SEGURA: ${spec.name.toUpperCase()}`;
    const rTop = spec.rightBand?.top ?? 820;
    const rH = (spec.rightBand?.bottom ?? 1570) - rTop;
    safeZoneCss = `#safe-zone-guide{position:absolute;inset:0;pointer-events:none;z-index:99}#safe-zone-guide .sz-top{position:absolute;left:0;right:0;top:0;height:${spec.top}px;background:rgba(255,82,82,.16);border-bottom:2px dashed rgba(255,107,107,.8)}#safe-zone-guide .sz-bottom{position:absolute;left:0;right:0;bottom:0;height:${spec.bottom}px;background:rgba(255,82,82,.16);border-top:2px dashed rgba(255,107,107,.8)}#safe-zone-guide .sz-right{position:absolute;right:0;top:${rTop}px;width:${spec.right}px;height:${rH}px;background:rgba(255,193,7,.16);border-left:2px dashed rgba(255,193,7,.85)}#safe-zone-guide .sz-box{position:absolute;left:${spec.left}px;top:${spec.top}px;right:${spec.right}px;bottom:${spec.bottom}px;border:2px dashed rgba(105,240,174,.75);border-radius:12px}#safe-zone-guide .sz-tag{position:absolute;left:24px;top:24px;padding:8px 16px;border-radius:8px;background:rgba(15,18,17,.88);border:1px solid rgba(105,240,174,.7);color:#69f0ae;font-size:18px;font-weight:800;letter-spacing:1.5px}`;
    safeZoneHtml = `<div id="safe-zone-guide" data-safe-zone="${E(modeKey)}" data-layout-ignore><div class="sz-top"></div><div class="sz-right"></div><div class="sz-bottom"></div><div class="sz-box"></div><div class="sz-tag">${E(label)}</div></div>`;
  }
  const recCss = hasDynamicModes
    ? `#canvas-bg{position:absolute;inset:0;background:radial-gradient(circle at 30% 45%,rgba(238,198,109,.12),rgba(23,27,26,1) 68%);z-index:0}#rec-box{position:absolute;inset:0;overflow:hidden;z-index:1}#rec-zoom{position:absolute;inset:0;transform-origin:50% 72%}#rec-punch{position:absolute;inset:0;transform-origin:50% 72%}#rec-offset{position:absolute;left:0;top:${H}px;width:1080px;height:${LOW}px}#recording{position:absolute;left:0;top:0;width:1080px;height:${LOW}px;object-fit:${fit};object-position:${pos}}#upper-shell{position:absolute;left:0;top:0;width:1080px;height:${H}px;z-index:2}#upper{position:absolute;inset:0}.broll-vid{position:absolute;inset:0;width:1080px;height:1920px;object-fit:cover;z-index:3}#stage-full{position:absolute;inset:0;z-index:4}.caption-host{position:absolute;left:0;top:${H}px;width:1080px;height:${LOW}px;z-index:5}#divider{position:absolute;left:0;right:0;top:${H}px;height:2px;background:${A};z-index:6}#progress-track{position:absolute;left:0;right:0;bottom:0;height:5px;background:rgba(23,27,26,.6);z-index:7}#progress{height:100%;width:100%;background:${A};transform-origin:left center}${safeZoneCss}`
    : LAND
      ? `#rec-wrap{position:absolute;left:${H}px;top:0;width:${RW}px;height:${RH}px;overflow:hidden;background:#242d29}#rec-zoom{position:absolute;inset:0;transform-origin:${origin}}#recording{position:absolute;left:0;top:0;width:${RW}px;height:${RH}px;object-fit:${c.layout?.fit ?? 'cover'};object-position:${pos}}#upper-shell{position:absolute;left:0;top:0;width:${H}px;height:${H}px;z-index:1}#upper{position:absolute;inset:0}.caption-host{position:absolute;left:${H}px;top:${CH - CAP_H}px;width:${CAP_W}px;height:${CAP_H}px;z-index:3}#divider{position:absolute;top:0;bottom:0;left:${H}px;width:2px;background:${A};z-index:4}#progress-track{position:absolute;left:0;right:0;bottom:0;height:5px;background:rgba(23,27,26,.6);z-index:5}#progress{height:100%;width:100%;background:${A};transform-origin:left center}`
      : `#rec-wrap{position:absolute;left:0;top:${H}px;width:1080px;height:${LOW}px;overflow:hidden;background:#242d29}#rec-zoom{position:absolute;inset:0;transform-origin:${origin}}#recording{position:absolute;left:0;top:0;width:1080px;height:${LOW}px;object-fit:${fit};object-position:${pos}}#upper-shell{position:absolute;left:0;top:0;width:1080px;height:${H}px;z-index:1}#upper{position:absolute;inset:0}.caption-host{position:absolute;left:0;top:${H}px;width:1080px;height:${LOW}px;z-index:3}#divider{position:absolute;left:0;right:0;top:${H}px;height:2px;background:${A};z-index:4}#progress-track{position:absolute;left:0;right:0;bottom:0;height:5px;background:rgba(23,27,26,.6);z-index:5}#progress{height:100%;width:100%;background:${A};transform-origin:left center}${safeZoneCss}`;
  // Layout "tela cheia" (vídeo sem pessoa): sem a faixa da gravação; o painel de cenas fica no centro,
  // as legendas logo abaixo e o fundo da marca cobre a tela inteira. O áudio da gravação continua tocando.
  const telaCheia = c.layout?.mode === 'tela-cheia';
  const FULL_TOP = 300, FULL_CAP = 1395;
  const fullFrameCss = telaCheia
    ? `#rec-wrap,#rec-box{opacity:0}#canvas-bg{background:${B}}#root::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 50% 38%,${A}1f,transparent 62%);z-index:0}#upper-shell{top:${FULL_TOP}px}.adv-upper{top:${FULL_TOP}px}.caption-host{top:${FULL_CAP}px}#divider{display:none}`
    : '';
  const index = `<!doctype html><html lang="pt-BR" data-resolution="${LAND ? 'landscape' : 'portrait'}"><head><meta charset="UTF-8"><meta name="viewport" content="width=${CW},height=${CH}"><title>${E(c.name)}</title><script src="assets/vendor/gsap.min.js"></script><style>${font}*{box-sizing:border-box}html,body{margin:0;width:${CW}px;height:${CH}px;overflow:hidden;background:${B};color:${F};font-family:Manrope,sans-serif}#root{position:relative;width:100%;height:100%;overflow:hidden;background:${B}}#cap-layer{position:absolute;inset:0;pointer-events:none;z-index:5}${recCss}${advCss}${fullFrameCss}</style></head><body><div id="root" data-composition-id="main" data-duration="${r2(D)}" data-width="${CW}" data-height="${CH}">${recMarkup}${audioTag}<div id="upper-shell"><div id="upper" class="clip" data-composition-id="upper" data-composition-src="compositions/upper.html" data-start="0" data-duration="${r2(D)}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="${H}"></div></div>${brollVidTags}${fullHost}${advHostMarkup}<div id="cap-layer">${capHosts}</div><div id="divider" data-layout-ignore></div><div id="progress-track" data-layout-ignore><div id="progress"></div></div>${safeZoneHtml}</div><script>${initMain.join('\n')}\nconst tl=gsap.timeline({paused:true});\n${main.join('\n')}\nwindow.__timelines=window.__timelines||{};window.__timelines['main']=tl;</script></body></html>`;
  fs.writeFileSync(path.join(project, 'index.html'), index);
  fs.writeFileSync(path.join(project, 'index.motion.json'), JSON.stringify({duration:D, assertions}, null, 2) + '\n');
  events.sort((a, b) => a.t - b.t);
  fs.writeFileSync(path.join(project, 'ritmo.json'), JSON.stringify({duration:D, scenes:scenes.map((s, i) => ({id:`s${i + 1}`, type:s.type, start:s.start, end:s.end})), events}, null, 2) + '\n');
  // Gera cues sutis de SFX alinhados aos beats visuais (pronto para audio:master).
  const sfxMap = {scene:['whoosh', 0.14], swap:['impact', 0.22], highlight:['ding', 0.16], cta:['pop', 0.2], item:['pop', 0.12], node:['pop', 0.12]};
  const sfxCues = [];
  let lastSfx = -2;
  for (const e of events) {
    const spec = sfxMap[e.kind];
    if (!spec || e.t <= 0.05 || e.t - lastSfx < 0.85) continue;
    sfxCues.push({time_ms: Math.round(e.t * 1000), sfx: spec[0], volume: spec[1], reason: `${e.kind}:${e.label}`});
    lastSfx = e.t;
  }
  fs.writeFileSync(path.join(project, 'sfx-cues.json'), JSON.stringify(sfxCues, null, 2) + '\n');
  return {duration:D, scenes:scenes.length, dynamicModes:hasDynamicModes, captionGroups:groups.length, events:events.length, sfxCues:sfxCues.length, punchIns:(c.punchIns ?? []).length, personTrack:{aplicadas:personEntries.length - personTl.pending.length, pendentes:personTl.pending.map(e => `${e.op} ${e.start}-${e.end}s`)}, composition:'scenes', orientation:LAND ? 'landscape' : 'portrait'};
}
