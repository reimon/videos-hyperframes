const p = kit.palette, W = kit.w, H = kit.h;
const ws = kit.words || [];
const tw = (re, fb) => { let b = fb, bd = 0.6; for (const w of ws) { const d0 = Math.abs(w.t - fb); if (re.test(String(w.word).toLowerCase()) && d0 < bd) { bd = d0; b = w.t; } } return b; };
const T0 = tw(/mentoria/, 0.246), Ta = tw(/aula/, 1.224), Tt = tw(/te[oó]rica/, 1.551), Tn = tw(/^nem/, 1.982), Tr = tw(/terapia/, 2.273), Te = tw(/^é/, 2.989), Tc = tw(/conversa/, 3.211), Td = tw(/decidir/, 4.003), Tg = tw(/agir/, 4.655);
const sp = (x, f, z) => x <= 0 ? 0 : kit.spring(x, f, z);
const cl = (x) => kit.clamp(x, 0, 1);
const board = [[-260,-170],[-87,-172],[87,-168],[260,-170],[262,-57],[258,57],[260,170],[87,172],[-87,168],[-260,170],[-262,57],[-258,-57]];
const diva = [[-280,-140],[-205,-165],[-160,-60],[0,-40],[160,-42],[280,-52],[282,60],[262,100],[100,100],[-100,100],[-262,100],[-282,40]];
const arrow = [[-280,-55],[-100,-55],[60,-55],[60,-150],[180,-75],[290,0],[180,75],[60,150],[60,55],[-100,55],[-280,55],[-282,0]];
const shapes = [board, diva, arrow];
const st = t < Tn ? 0 : t < Te ? 1 : 2;
const start = [0, Tn, Te][st];
const prev = Math.max(st - 1, 0);
const s = st === 0 ? 1 : sp(t - start, 2.4, 0.5);
const r = kit.rand(11 + Math.floor(t * 8) % 3);
const push = (t >= Td ? 16 * sp(t - Td, 3, 0.45) : 0) + (t >= Tg ? 44 * sp(t - Tg, 2.6, 0.45) : 0);
const pts = shapes[st].map((b, i) => { const a = shapes[prev][i]; return [kit.lerp(a[0], b[0], s) + (r() - 0.5) * 5, kit.lerp(a[1], b[1], s) + (r() - 0.5) * 5]; });
const drawPart = (q0, frac, closed) => {
  if (frac <= 0.001) return;
  const q = closed ? q0.concat([q0[0]]) : q0;
  const ls = []; let L = 0;
  for (let i = 1; i < q.length; i++) { const l = Math.hypot(q[i][0] - q[i-1][0], q[i][1] - q[i-1][1]); ls.push(l); L += l; }
  let rem = L * Math.min(frac, 1);
  ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]);
  for (let i = 1; i < q.length; i++) { const l = ls[i-1]; if (rem >= l) { ctx.lineTo(q[i][0], q[i][1]); rem -= l; } else { const f = l > 0 ? rem / l : 0; ctx.lineTo(kit.lerp(q[i-1][0], q[i][0], f), kit.lerp(q[i-1][1], q[i][1], f)); break; } }
  if (closed && frac >= 1) ctx.closePath();
  ctx.stroke();
};
const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); };
ctx.save();
ctx.translate(W / 2 + push, H / 2 - 20);
ctx.lineCap = 'round'; ctx.lineJoin = 'round';
const draw0 = st === 0 ? kit.ease.out(kit.progress(t, 0, 0.9)) : 1;
const fills = [kit.alpha(p.apoio, 0.92), kit.alpha(p.apoio, 0.2), p.destaque];
ctx.save();
if (st === 0) { ctx.beginPath(); ctx.rect(-320, -260, 640 * kit.ease.inOut(kit.progress(t, 0.15, 1.0)), 520); ctx.clip(); }
if (st > 0 && s < 1) { ctx.globalAlpha = cl(1 - s); path(); ctx.fillStyle = fills[prev]; ctx.fill(); }
ctx.globalAlpha = cl(s); path(); ctx.fillStyle = fills[st]; ctx.fill();
ctx.restore();
const labels = [[T0, 'Mentoria'], [Ta, 'aula'], [Tt, 'aula teórica'], [Tr, 'terapia'], [Te, ''], [Tc, 'conversa'], [Td, 'decidir'], [Tg, 'agir']];
let lab = null;
for (const L of labels) if (L[0] <= t) lab = L;
if (lab && lab[1]) {
  const cs = [[0, -15], [70, 30], [-100, 2]];
  const cx = kit.lerp(cs[prev][0], cs[st][0], s), cy = kit.lerp(cs[prev][1], cs[st][1], s);
  const maxW = [420, 330, 300][st];
  let size = [76, 64, 62][st];
  ctx.font = kit.font(size, 800);
  while (ctx.measureText(lab[1]).width > maxW && size > 26) { size -= 4; ctx.font = kit.font(size, 800); }
  const ts = sp(t - lab[0], 3, 0.5);
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(-0.025); ctx.scale(0.5 + 0.5 * ts, 0.5 + 0.5 * ts);
  ctx.fillStyle = [p.fundo, p.texto, p.fundo][st];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(lab[1], 0, 0);
  ctx.restore();
}
ctx.strokeStyle = p.texto;
const detail = st === 0 ? 1 : st === 1 ? 1 - cl(s) : 0;
if (detail > 0.01) {
  ctx.lineWidth = 6;
  const fl = cl(draw0 * 1.3 - 0.3);
  drawPart([[-170, 175], [-170 - 45 * detail, 175 + 90 * detail]], fl, false);
  drawPart([[170, 175], [170 + 45 * detail, 175 + 90 * detail]], fl, false);
  drawPart([[-230 * detail, 200], [230 * detail, 202]], fl, false);
}
ctx.lineWidth = 6;
drawPart(pts, draw0, true);
ctx.save(); ctx.translate(3, -2); ctx.globalAlpha = 0.35; ctx.lineWidth = 2.5; drawPart(pts, draw0, true); ctx.restore();
let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
for (const q of pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
const mp = (list) => list.map(q => [kit.lerp(x0, x1, q[0]), kit.lerp(y0, y1, q[1])]);
ctx.strokeStyle = p.destaque; ctx.lineWidth = 10;
const f1 = t < Tt ? 0 : t < Tn ? kit.ease.out(kit.progress(t, Tt, Tt + 0.38)) : 1 - cl(sp(t - Tn, 2.6, 0.6));
drawPart(mp([[0.08, 0.2], [0.92, 0.3], [0.1, 0.45], [0.9, 0.55], [0.12, 0.72], [0.88, 0.82]]), f1, false);
const f2 = t < Tr ? 0 : t < Te ? kit.ease.out(kit.progress(t, Tr, Tr + 0.4)) : 1 - cl(sp(t - Te, 2.6, 0.6));
drawPart(mp([[0.1, 0.08], [0.9, 0.92]]), cl(f2 * 2), false);
drawPart(mp([[0.9, 0.08], [0.1, 0.92]]), cl(f2 * 2 - 1), false);
ctx.restore();
