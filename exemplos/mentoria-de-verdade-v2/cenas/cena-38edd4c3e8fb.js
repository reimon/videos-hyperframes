const p = kit.palette, W = kit.w, H = kit.h;
const tracar = (pts, pr) => {
  if (pr <= 0 || pts.length < 2) return;
  let tot = 0; const seg = [];
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); tot += l; }
  let alvo = tot * kit.clamp(pr);
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length && alvo > 0; i++) {
    const l = seg[i - 1], f = l > 0 ? Math.min(1, alvo / l) : 1;
    ctx.lineTo(kit.lerp(pts[i - 1][0], pts[i][0], f), kit.lerp(pts[i - 1][1], pts[i][1], f));
    alvo -= l;
  }
  ctx.stroke();
};
ctx.lineCap = 'round'; ctx.lineJoin = 'round';
ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
const ly = 170, x0 = 70, xa = 150, xb = W / 2, xEnd = W - 90;
ctx.lineWidth = 6; ctx.strokeStyle = kit.alpha(p.apoio, 0.22);
ctx.beginPath(); ctx.moveTo(x0, ly); ctx.lineTo(xEnd, ly); ctx.stroke();
const pr1 = kit.ease.out(kit.progress(t, 0, 0.5));
const pr2 = kit.ease.inOut(kit.progress(t, 1.85, 2.5));
const lx = pr2 > 0 ? kit.lerp(xa, xb, pr2) : kit.lerp(x0, xa, pr1);
ctx.lineWidth = 8; ctx.strokeStyle = p.destaque;
ctx.beginPath(); ctx.moveTo(x0, ly); ctx.lineTo(lx, ly); ctx.stroke();
const etapas = [{ x: xa, t: 0.25, lab: 'Decidir', n: '1', dy: -66 }, { x: xb, t: 2.45, lab: 'Algo concreto', n: '2', dy: 68 }];
etapas.forEach((e, i) => {
  if (t < e.t) return;
  const s = kit.spring(t - e.t, 2.6, 0.5);
  const ativo = i === 0 ? t < 2.45 : true;
  ctx.fillStyle = ativo ? p.destaque : p.apoio;
  ctx.beginPath(); ctx.arc(e.x, ly, Math.max(0, 26 * s), 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = kit.clamp(s);
  ctx.fillStyle = p.fundo; ctx.font = kit.font(26, 800);
  ctx.fillText(e.n, e.x, ly + 1);
  ctx.fillStyle = ativo ? p.texto : kit.alpha(p.texto, 0.55);
  ctx.font = kit.font(ativo ? 42 : 32, 750);
  ctx.fillText(e.lab, e.x, ly + e.dy);
  ctx.globalAlpha = 1;
});
const fw = 230, fh = 290, gap = (W - 3 * fw) / 4, cyF = 500, ramo = 300;
const cxs = [0, 1, 2].map((i) => gap + fw / 2 + i * (fw + gap));
ctx.strokeStyle = kit.alpha(p.apoio, 0.7); ctx.lineWidth = 4;
tracar([[xb, ly + 100], [xb, ramo]], kit.progress(t, 2.55, 2.8));
const prH = kit.ease.out(kit.progress(t, 2.7, 2.95));
tracar([[xb, ramo], [cxs[0], ramo]], prH);
tracar([[xb, ramo], [cxs[2], ramo]], prH);
const folhas = [{ nome: 'Rascunho', t: 2.92, m: 4.04, rot: -0.035 }, { nome: 'Plano', t: 3.25, m: 4.59, rot: 0.022 }, { nome: 'Proposta', t: 3.57, m: 4.98, rot: -0.016 }];
folhas.forEach((f, i) => {
  const cx = cxs[i];
  ctx.strokeStyle = kit.alpha(p.apoio, 0.7); ctx.lineWidth = 4;
  tracar([[cx, ramo], [cx, cyF - fh / 2 - 26]], kit.progress(t, f.t - 0.15, f.t + 0.05));
  if (t < f.t) return;
  const s = kit.spring(t - f.t, 2.4, 0.55);
  const dr = kit.ease.out(kit.progress(t, f.t, f.t + 0.5));
  const r = kit.rand(11 + i * 7), j = () => (r() - 0.5) * 7;
  const a = fw / 2, b = fh / 2;
  const borda = [[-a + j(), -b + j()], [a + j(), -b + j()], [a + j(), b + j()], [-a + j(), b + j()], [-a + j(), -b + 3]];
  ctx.save();
  ctx.translate(cx, cyF + (1 - kit.clamp(s)) * 40);
  ctx.rotate(f.rot * kit.clamp(s));
  ctx.fillStyle = kit.alpha(p.fundo, 0.92 * kit.clamp(dr * 1.4));
  ctx.fillRect(-a, -b, fw, fh);
  ctx.strokeStyle = p.texto; ctx.lineWidth = 4;
  tracar(borda, dr);
  const lens = [0.9, 0.7, 0.85, 0.6, 0.75];
  for (let k = 0; k < 5; k++) {
    const yk = -b + 72 + k * 42;
    const cp = kit.ease.out(kit.progress(t, f.t + 0.25 + k * 0.06, f.t + 0.55 + k * 0.06));
    if (cp <= 0) continue;
    const xi = -a + 28, xf = xi + (fw - 56) * lens[k];
    ctx.strokeStyle = kit.alpha(p.apoio, 0.75); ctx.lineWidth = 3;
    if (i === 0) {
      const zz = [];
      for (let x = xi, z = 0; x <= xf; x += 16, z++) zz.push([x, yk + (z % 2 ? 5 : -5)]);
      tracar(zz, cp);
    } else if (i === 1) {
      ctx.globalAlpha = kit.clamp(cp * 2);
      ctx.strokeRect(xi, yk - 8, 16, 16);
      ctx.globalAlpha = 1;
      tracar([[xi + 30, yk], [xf, yk]], cp);
    } else {
      if (k === 0) { ctx.strokeStyle = p.texto; ctx.lineWidth = 8; }
      tracar([[xi, yk], [k === 0 ? xi + (xf - xi) * 0.7 : xf, yk]], cp);
    }
  }
  const fita = kit.clamp(kit.progress(t, f.t + 0.1, f.t + 0.35));
  if (fita > 0) {
    ctx.globalAlpha = fita;
    ctx.font = kit.font(28, 800);
    const tw = ctx.measureText(f.nome).width + 34;
    ctx.save(); ctx.translate(0, -b); ctx.rotate(-f.rot * 1.5);
    ctx.fillStyle = p.apoio; ctx.fillRect(-tw / 2, -22, tw, 44);
    ctx.fillStyle = p.fundo; ctx.fillText(f.nome, 0, 1);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  const mp = kit.ease.inOut(kit.progress(t, f.m, f.m + 0.35));
  if (mp > 0) {
    const yc = -b + 114, giro = [];
    for (let q = 0; q <= 30; q++) {
      const u = q / 30, ang = -2.4 + u * Math.PI * 2 * 1.12;
      giro.push([Math.cos(ang) * (a - 8) * (1 + 0.05 * u), yc + Math.sin(ang) * 32 * (1 + 0.1 * u)]);
    }
    ctx.strokeStyle = p.destaque; ctx.lineWidth = 5;
    tracar(giro, mp);
    ctx.lineWidth = 7;
    tracar([[a - 82, b - 62], [a - 60, b - 38], [a - 22, b - 90]], kit.ease.out(kit.progress(t, f.m + 0.2, f.m + 0.42)));
  }
  ctx.restore();
});
const cap = kit.spring(t - 4.4, 2.2, 0.6);
if (t >= 4.4) {
  ctx.globalAlpha = kit.clamp(cap);
  ctx.fillStyle = p.texto; ctx.font = kit.font(42, 750);
  ctx.fillText('Para o mentor reagir', W / 2, 745 + (1 - kit.clamp(cap)) * 24);
  ctx.strokeStyle = p.destaque; ctx.lineWidth = 5;
  const uw = 200 * kit.ease.out(kit.progress(t, 4.6, 5.1));
  ctx.beginPath(); ctx.moveTo(W / 2 - uw, 785); ctx.lineTo(W / 2 + uw, 785); ctx.stroke();
  ctx.globalAlpha = 1;
}
