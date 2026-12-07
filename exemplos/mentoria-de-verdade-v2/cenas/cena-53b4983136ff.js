const p = kit.palette, W = kit.w, H = kit.h, P = kit.progress, E = kit.ease;
ctx.save(); ctx.scale(W / 952, H / 860);
ctx.lineCap = 'round'; ctx.lineJoin = 'round';
const S = (a) => (t < a ? 0 : Math.max(0, kit.spring(t - a, 2.6, 0.5)));
function mao(pts, seed, amp) {
  const r = kit.rand(seed), out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], ay = pts[i][1], bx = pts[i + 1][0], by = pts[i + 1][1];
    for (let k = 0; k < 6; k++) { const f = k / 6; out.push([ax + (bx - ax) * f + (r() - 0.5) * amp, ay + (by - ay) * f + (r() - 0.5) * amp]); }
  }
  const l = pts[pts.length - 1]; out.push([l[0] + (r() - 0.5) * amp, l[1] + (r() - 0.5) * amp]);
  return out;
}
function poly(pts, pr) {
  if (pr <= 0) return;
  const seg = []; let tot = 0;
  for (let i = 0; i < pts.length - 1; i++) { const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(L); tot += L; }
  let alvo = tot * kit.clamp(pr);
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < seg.length; i++) {
    if (alvo >= seg[i]) { ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); alvo -= seg[i]; }
    else { const f = seg[i] ? alvo / seg[i] : 0; ctx.lineTo(kit.lerp(pts[i][0], pts[i + 1][0], f), kit.lerp(pts[i][1], pts[i + 1][1], f)); break; }
  }
  ctx.stroke();
}
ctx.lineWidth = 8; ctx.strokeStyle = kit.alpha(p.apoio, 0.5);
ctx.beginPath(); ctx.moveTo(60, 130); ctx.lineTo(350, 130); ctx.stroke();
ctx.strokeStyle = kit.alpha(p.apoio, 0.2); ctx.setLineDash([4, 16]);
ctx.beginPath(); ctx.moveTo(350, 130); ctx.lineTo(476, 130); ctx.lineTo(476, 292); ctx.stroke(); ctx.setLineDash([]);
ctx.strokeStyle = p.destaque; poly([[350, 130], [476, 130], [476, 292]], E.inOut(P(t, 0.3, 1.15)));
ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
[[110, '1'], [230, '2']].forEach((d) => {
  ctx.fillStyle = p.apoio; ctx.beginPath(); ctx.arc(d[0], 130, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.fundo; ctx.font = kit.font(24, 800); ctx.fillText(d[1], d[0], 131);
});
const s3 = S(0.15);
if (t > 0.15 && t < 0.9) { const q = P(t, 0.15, 0.9); ctx.strokeStyle = kit.alpha(p.destaque, 0.5 * (1 - q)); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(350, 130, 32 + q * 40, 0, Math.PI * 2); ctx.stroke(); }
ctx.fillStyle = p.destaque; ctx.beginPath(); ctx.arc(350, 130, 32 * s3, 0, Math.PI * 2); ctx.fill();
ctx.globalAlpha = kit.clamp(s3);
ctx.fillStyle = p.fundo; ctx.font = kit.font(30, 800); ctx.fillText('3', 350, 131);
ctx.fillStyle = p.texto; ctx.font = kit.font(44, 750); ctx.fillText('Terceiro', 350, 62);
ctx.globalAlpha = 1;
const cp = E.out(P(t, 0.8, 1.7));
ctx.strokeStyle = p.texto; ctx.lineWidth = 4;
poly(mao([[226, 300], [726, 300], [726, 780], [226, 780], [226, 302]], 11, 5), cp);
if (cp > 0) {
  ctx.globalAlpha = kit.clamp(cp * 2);
  [330, 620].forEach((x) => { ctx.fillStyle = p.fundo; ctx.beginPath(); ctx.arc(x, 300, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
  ctx.globalAlpha = 1;
}
const sp = S(1.1);
ctx.fillStyle = p.destaque; ctx.beginPath(); ctx.arc(476, 300, 13 * sp, 0, Math.PI * 2); ctx.fill();
const sh = S(1.55);
if (sh > 0) {
  ctx.save(); ctx.translate(476, 345); ctx.rotate(-0.025); ctx.scale(kit.clamp(sh, 0, 1.2), 1);
  ctx.globalAlpha = kit.clamp(sh * 1.5);
  ctx.font = kit.font(40, 800);
  const tw = ctx.measureText('PRÓXIMO PASSO').width + 48;
  ctx.fillStyle = p.texto; ctx.fillRect(-tw / 2, -30, tw, 60);
  ctx.fillStyle = p.fundo; ctx.fillText('PRÓXIMO PASSO', 0, 2);
  ctx.restore();
}
const sc = S(2.3);
ctx.globalAlpha = kit.clamp(sc);
ctx.fillStyle = p.destaque; ctx.font = kit.font(36, 750); ctx.fillText('combinado', 476, 408);
ctx.globalAlpha = 1;
ctx.strokeStyle = p.destaque; ctx.lineWidth = 5;
poly(mao([[384, 432], [568, 428]], 5, 3), E.out(P(t, 2.45, 2.85)));
const cw = 440 / 7, gp = P(t, 1.2, 2.3);
const ep = E.out(P(t, 5.2, 5.6)), cx = 256 + 4.5 * cw, cy = 485;
if (ep > 0) { ctx.fillStyle = kit.alpha(p.destaque, 0.16 * ep); ctx.fillRect(256 + 4 * cw, 455, cw, 60); }
ctx.strokeStyle = kit.alpha(p.texto, 0.55); ctx.lineWidth = 3;
let k = 0;
for (let i = 0; i < 3; i++) { poly(mao([[256, 455 + i * 60], [696, 455 + i * 60]], 20 + i, 3), kit.clamp(gp * 2 - k * 0.1)); k++; }
for (let j = 0; j < 8; j++) { poly(mao([[256 + j * cw, 455], [256 + j * cw, 575]], 30 + j, 3), kit.clamp(gp * 2 - k * 0.1)); k++; }
if (ep > 0) {
  const r = kit.rand(9), pts = [];
  for (let i = 0; i <= 18; i++) { const a = -2.2 + (i / 18) * Math.PI * 2 * 1.12, j = 1 + (r() - 0.5) * 0.1; pts.push([cx + Math.cos(a) * 46 * j, cy + Math.sin(a) * 38 * j]); }
  ctx.strokeStyle = p.destaque; ctx.lineWidth = 6; poly(pts, ep);
}
const se = S(4.75);
ctx.globalAlpha = kit.clamp(se);
ctx.fillStyle = kit.alpha(p.texto, 0.75); ctx.font = kit.font(30, 700); ctx.fillText('próximo encontro', 476, 606);
ctx.globalAlpha = 1;
[{ rot: 'VOCÊ', y: 632, a: 3.62, seed: 41 }, { rot: 'MENTOR', y: 708, a: 4.75, seed: 42 }].forEach((c, i) => {
  const x = 300, b0 = 2.6 + i * 0.25;
  ctx.strokeStyle = p.texto; ctx.lineWidth = 4;
  poly(mao([[x, c.y], [x + 52, c.y], [x + 52, c.y + 52], [x, c.y + 52], [x, c.y + 1]], c.seed + 10, 3), E.out(P(t, b0, b0 + 0.5)));
  const ck = E.out(P(t, c.a + 0.05, c.a + 0.4));
  ctx.globalAlpha = kit.clamp(S(b0) * 1.3);
  ctx.textAlign = 'left'; ctx.font = kit.font(46, 800);
  ctx.fillStyle = ck > 0.5 ? p.destaque : p.texto;
  ctx.fillText(c.rot, 382, c.y + 28);
  ctx.textAlign = 'center'; ctx.globalAlpha = 1;
  ctx.strokeStyle = p.destaque; ctx.lineWidth = 9;
  poly(mao([[x + 10, c.y + 26], [x + 24, c.y + 44], [x + 62, c.y - 8]], c.seed, 2.5), ck);
});
ctx.restore();
