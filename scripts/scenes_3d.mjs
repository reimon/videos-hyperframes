// Geradores de subcomposições avançadas (Three.js 3D e recorte em camadas)
// 100% seek-safe para HyperFrames headless render (hf-seek + getFrameSource + IDs únicos).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const E = (v) => String(v ?? '').replace(/[&<>"']/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
const J = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const r2 = (n) => Math.round(n * 1000) / 1000;

// Helper JS injetado nas subcomposições para ler tanto <video> (Studio) quanto
// <img class="__render_frame__"> injetado pelo renderizador headless do HyperFrames.
const GET_FRAME_SOURCE_JS = `
function getFrameSource(videoEl) {
  if (!videoEl) return null;
  var next = videoEl.nextElementSibling;
  if (next && next.tagName === 'IMG' && next.classList.contains('__render_frame__') && next.complete && next.naturalWidth > 0) {
    return next;
  }
  if (videoEl.id) {
    var byId = document.getElementById('__render_frame_' + videoEl.id);
    if (byId && byId.tagName === 'IMG' && byId.complete && byId.naturalWidth > 0) {
      return byId;
    }
    var imgs = videoEl.parentElement ? videoEl.parentElement.getElementsByTagName('img') : [];
    for (var i = 0; i < imgs.length; i++) {
      var m = imgs[i];
      if (m.classList.contains('__render_frame__') && m.id.indexOf(videoEl.id) !== -1 && m.complete && m.naturalWidth > 0) {
        return m;
      }
    }
  }
  if (videoEl.readyState >= 2) return videoEl;
  return null;
}
`;

export function ensureThreeVendor(projectDir) {
  const vendorDir = path.join(projectDir, 'assets', 'vendor');
  fs.mkdirSync(vendorDir, { recursive: true });
  const threeBuild = path.join(ROOT, 'node_modules', 'three', 'build');
  for (const file of ['three.module.js', 'three.core.js']) {
    const src = path.join(threeBuild, file);
    const dst = path.join(vendorDir, file);
    if (!fs.existsSync(src)) {
      throw new Error(`Three.js não encontrado em ${src}. Rode npm install na raiz.`);
    }
    if (!fs.existsSync(dst)) {
      fs.copyFileSync(src, dst);
    }
  }
}

export function buildStage3DSubcomp({ compId, scene, width, height, duration, theme, fontCss }) {
  const B = theme.background;
  const F = theme.foreground;
  const A = theme.accent;
  const S = theme.secondary;
  const cards = (scene.cards ?? []).map((card, k) => {
    const src = String(card.src ?? '');
    const isVideo = card.kind === 'video' || /\.(mp4|webm|mov)$/i.test(src);
    return {
      idx: k,
      src,
      isVideo,
      vidId: `${compId}-v${k}`,
      label: String(card.label ?? ''),
      aspect: Number(card.aspect ?? (isVideo ? 16 / 9 : 16 / 10)),
    };
  });

  if (!cards.length) {
    throw new Error(`Cena ${compId} (stage-3d) precisa de pelo menos 1 item em cards.`);
  }

  const videoTags = cards
    .filter((c) => c.isVideo)
    .map(
      (c) =>
        `<video id="${c.vidId}" class="clip hf-tex-vid" src="${E(c.src)}" muted playsinline loop data-start="0" data-duration="${r2(duration)}" data-track-index="1"></video>`
    )
    .join('');

  const cameraPath = String(scene.cameraPath ?? 'showcase');
  const eyebrow = scene.eyebrow ? `<p id="${compId}-eb" class="s3d-eyebrow">${E(scene.eyebrow)}</p>` : '';
  const title = scene.title ? `<h2 id="${compId}-tt" class="s3d-title">${E(scene.title)}</h2>` : '';

  const css = `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:transparent;font-family:Manrope,sans-serif}#root{position:relative;width:${width}px;height:${height}px;overflow:hidden;background:radial-gradient(ellipse at 50% 24%,rgba(238,198,109,.12),${B} 72%)}#stage3d{position:absolute;inset:0;width:100%;height:100%;display:block}.hf-tex-pool{position:absolute;width:2px;height:2px;overflow:hidden;opacity:0.001;pointer-events:none}.s3d-hud{position:absolute;left:56px;right:56px;top:${height > 1200 ? 240 : 48}px;z-index:3;pointer-events:none;display:flex;flex-direction:column;gap:12px}.s3d-eyebrow{margin:0;font-size:22px;font-weight:800;letter-spacing:3.2px;text-transform:uppercase;color:${A}}.s3d-title{margin:0;font-size:${height > 1200 ? 64 : 52}px;font-weight:800;line-height:1.08;letter-spacing:-.03em;color:${F};text-shadow:0 8px 28px rgba(0,0,0,.65)}.s3d-badge{position:absolute;left:56px;bottom:${height > 1200 ? 410 : 34}px;z-index:3;padding:10px 20px;border-radius:999px;background:rgba(15,18,17,.82);border:1px solid rgba(165,195,179,.35);font-size:20px;font-weight:700;letter-spacing:1.4px;color:${S};pointer-events:none}`;

  const script = `
import * as THREE from './assets/vendor/three.module.js';
${GET_FRAME_SOURCE_JS}

const W = ${width}, H = ${height}, DUR = ${r2(duration)};
const CARDS = ${J(cards)};
const ACCENT = ${J(A)};
const CAMERA_PATH = ${J(cameraPath)};

const canvas = document.getElementById('stage3d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, W / H, 0.1, 80);
const camState = { px: 0, py: 1.55, pz: 6.4, tx: 0, ty: 0.7, tz: 0 };

scene.add(new THREE.AmbientLight(0xffffff, 1.1));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
keyLight.position.set(2.5, 6, 5);
scene.add(keyLight);
const rimLight = new THREE.PointLight(new THREE.Color(ACCENT), 2.2, 22);
rimLight.position.set(-3.5, 3.2, 2.5);
scene.add(rimLight);

// Piso com grade de perspectiva editorial
const grid = new THREE.GridHelper(24, 24, new THREE.Color(ACCENT), 0x2c3633);
grid.position.y = -0.95;
grid.material.opacity = 0.28;
grid.material.transparent = true;
scene.add(grid);

const cardItems = [];
const count = CARDS.length;
const radius = count === 1 ? 0 : Math.min(4.2, 2.2 + count * 0.48);

CARDS.forEach((cfg, i) => {
  const c2d = document.createElement('canvas');
  c2d.width = 960;
  c2d.height = 600;
  const ctx = c2d.getContext('2d');
  ctx.fillStyle = '#151a18';
  ctx.fillRect(0, 0, c2d.width, c2d.height);

  const tex = new THREE.CanvasTexture(c2d);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;

  const cardH = count === 1 ? 2.6 : 2.05;
  const cardW = cardH * (cfg.aspect || 1.6);

  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1c2320, roughness: 0.35, metalness: 0.35 });
  const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(cardW + 0.16, cardH + 0.16, 0.08), frameMat);
  group.add(frameMesh);

  const screenMat = new THREE.MeshBasicMaterial({ map: tex });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardH), screenMat);
  screenMesh.position.z = 0.045;
  group.add(screenMesh);

  let angle = 0;
  if (count > 1) {
    const spread = Math.min(Math.PI * 0.62, (count - 1) * 0.56);
    angle = -spread / 2 + (i / (count - 1)) * spread;
  }
  const px = Math.sin(angle) * radius;
  const pz = count === 1 ? 0 : (Math.cos(angle) * radius - radius) * 0.72;
  group.position.set(px, 0.55, pz);
  group.rotation.y = -angle * 0.72;
  scene.add(group);

  const item = { cfg, c2d, ctx, tex, group, loadedImg: null, vidEl: cfg.isVideo ? document.getElementById(cfg.vidId) : null };
  if (!cfg.isVideo) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { item.loadedImg = img; renderStage(); };
    img.src = cfg.src;
  }
  cardItems.push(item);
});

function drawCardTexture(item) {
  const { ctx, c2d, tex, cfg } = item;
  const src = (item.vidEl && getFrameSource(item.vidEl)) || item.loadedImg;
  ctx.fillStyle = '#121716';
  ctx.fillRect(0, 0, c2d.width, c2d.height);
  if (src) {
    const sw = src.videoWidth || src.naturalWidth || src.width || 0;
    const sh = src.videoHeight || src.naturalHeight || src.height || 0;
    if (sw > 0 && sh > 0) {
      const scale = Math.max(c2d.width / sw, c2d.height / sh);
      const dw = sw * scale, dh = sh * scale;
      ctx.drawImage(src, (c2d.width - dw) / 2, (c2d.height - dh) / 2, dw, dh);
    }
  }
  if (cfg.label) {
    ctx.fillStyle = 'rgba(15,18,17,0.78)';
    ctx.fillRect(0, c2d.height - 64, c2d.width, 64);
    ctx.fillStyle = '#f4f0e6';
    ctx.font = '700 28px Manrope, sans-serif';
    ctx.fillText(cfg.label, 28, c2d.height - 22);
  }
  tex.needsUpdate = true;
}

function renderStage() {
  for (let i = 0; i < cardItems.length; i++) {
    drawCardTexture(cardItems[i]);
  }
  camera.position.set(camState.px, camState.py, camState.pz);
  camera.lookAt(camState.tx, camState.ty, camState.tz);
  renderer.render(scene, camera);
}

const tl = gsap.timeline({ paused: true, onUpdate: renderStage });
if (document.getElementById('${compId}-eb')) {
  tl.fromTo('#${compId}-eb', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out' }, 0.08);
}
if (document.getElementById('${compId}-tt')) {
  tl.fromTo('#${compId}-tt', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.48, ease: 'power3.out' }, 0.16);
}

if (CAMERA_PATH === 'orbit') {
  tl.to(camState, { px: 2.2, py: 1.75, pz: 5.5, duration: DUR * 0.5, ease: 'sine.inOut' }, 0);
  tl.to(camState, { px: -2.2, py: 1.45, pz: 5.7, duration: DUR * 0.5, ease: 'sine.inOut' }, DUR * 0.5);
} else if (CAMERA_PATH === 'dolly') {
  tl.fromTo(camState, { pz: 7.4, py: 2.0 }, { pz: 4.5, py: 1.15, duration: DUR, ease: 'power1.inOut' }, 0);
} else {
  // showcase: foca sequencialmente cada card no palco
  const seg = DUR / Math.max(1, cardItems.length);
  cardItems.forEach((item, idx) => {
    const pos = item.group.position;
    const tAt = idx * seg;
    tl.to(camState, {
      px: pos.x * 0.85,
      py: 1.15,
      pz: pos.z + 4.35,
      tx: pos.x,
      ty: 0.55,
      tz: pos.z,
      duration: Math.max(0.55, seg * 0.72),
      ease: 'power2.inOut'
    }, tAt);
  });
}

const pool = document.getElementById('texPool');
if (pool) {
  const observer = new MutationObserver(() => renderStage());
  observer.observe(pool, { childList: true, subtree: true, attributes: true });
}
window.addEventListener('hf-seek', () => renderStage());
renderStage();
window.__timelines = window.__timelines || {};
window.__timelines[${J(compId)}] = tl;
`;

  const badge = scene.badge ? `<div class="s3d-badge">${E(scene.badge)}</div>` : '';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"></head><body><template><style>${css}</style><div id="root" data-composition-id="${E(compId)}" data-duration="${r2(duration)}" data-width="${width}" data-height="${height}"><canvas id="stage3d" width="${width}" height="${height}"></canvas><div id="texPool" class="hf-tex-pool" data-layout-ignore>${videoTags}</div><div class="s3d-hud" data-layout-ignore>${eyebrow}${title}</div>${badge}</div><script type="module">${script}</script></template></body></html>`;
}

export function buildCutoutLayerSubcomp({ compId, scene, width, height, duration, theme, fontCss }) {
  const B = theme.background;
  const F = theme.foreground;
  const A = theme.accent;
  const S = theme.secondary;

  const src = String(scene.src ?? '');
  const alphaFormat = String(scene.alphaFormat ?? 'packed');
  const bgSrc = scene.bgSrc ? String(scene.bgSrc) : null;
  const bgIsVideo = Boolean(bgSrc && /\.(mp4|webm|mov)$/i.test(bgSrc));
  const rimLight = String(scene.rimLight ?? A);
  const cutoutVidId = `${compId}-cutout-vid`;
  const bgVidId = `${compId}-bg-vid`;

  const backLines = (scene.backLines ?? []).map((l, k) => ({
    id: `${compId}-bl${k}`,
    text: String(l.text ?? ''),
    at: Number(l.at ?? k * 0.45),
    accent: Boolean(l.accent),
  }));

  const backHtml = backLines
    .map(
      (l) =>
        `<span id="${l.id}" class="cl-back-line ${l.accent ? 'accent' : ''}">${E(l.text)}</span>`
    )
    .join('');

  const bgMediaTag = bgIsVideo
    ? `<video id="${bgVidId}" class="clip hf-tex-vid" src="${E(bgSrc)}" muted playsinline loop data-start="0" data-duration="${r2(duration)}" data-track-index="1"></video>`
    : '';
  const bgImgTag = bgSrc && !bgIsVideo ? `<img id="${compId}-bg-img" class="cl-bg-img" src="${E(bgSrc)}" alt=""/>` : '';
  const eyebrow = scene.eyebrow ? `<div id="${compId}-eb" class="cl-eyebrow">${E(scene.eyebrow)}</div>` : '';
  const frontLabel = scene.frontLabel ? `<div id="${compId}-fl" class="cl-front-label">${E(scene.frontLabel)}</div>` : '';

  const css = `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:transparent;font-family:Manrope,sans-serif}#root{position:relative;width:${width}px;height:${height}px;overflow:hidden;background:radial-gradient(circle at 50% 35%,rgba(238,198,109,.15),${B} 72%)}#bgCanvas,.cl-bg-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1}.cl-bg-dim{position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,18,17,.45),rgba(15,18,17,.65));z-index:1}.cl-back-layer{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:0 48px 340px;gap:12px;pointer-events:none}.cl-back-line{font-size:132px;font-weight:800;line-height:0.96;letter-spacing:-.04em;text-align:center;color:${F};opacity:0;text-transform:uppercase}.cl-back-line.accent{color:${A}}#cutoutCanvas{position:absolute;inset:0;width:100%;height:100%;z-index:3;filter:drop-shadow(0 0 22px ${E(rimLight)}55)}.hf-tex-pool{position:absolute;width:2px;height:2px;overflow:hidden;opacity:0.001;pointer-events:none}.cl-eyebrow{position:absolute;left:56px;top:240px;z-index:4;font-size:22px;font-weight:800;letter-spacing:3.2px;text-transform:uppercase;color:${A};opacity:0}.cl-front-label{position:absolute;left:56px;bottom:400px;z-index:4;padding:12px 24px;border-radius:999px;background:rgba(15,18,17,.84);border:1px solid ${A};font-size:24px;font-weight:800;color:${F};opacity:0}`;

  const lineTweens = backLines
    .map(
      (l) =>
        `tl.fromTo('#${l.id}', { opacity: 0, y: 42, scale: 0.92 }, { opacity: 0.94, y: 0, scale: 1, duration: 0.45, ease: 'power3.out' }, ${r2(Math.max(0, l.at))});`
    )
    .join('\n');

  const script = `
${GET_FRAME_SOURCE_JS}
const W = ${width}, H = ${height}, ALPHA_FMT = ${J(alphaFormat)};
const cutoutVid = document.getElementById(${J(cutoutVidId)});
const bgVid = ${bgIsVideo ? `document.getElementById(${J(bgVidId)})` : 'null'};
const bgCanvas = document.getElementById('bgCanvas');
const bgCtx = bgCanvas ? bgCanvas.getContext('2d') : null;
const cutoutCanvas = document.getElementById('cutoutCanvas');
const outCtx = cutoutCanvas.getContext('2d');
const offColor = document.createElement('canvas');
const offAlpha = document.createElement('canvas');
const cCtx = offColor.getContext('2d', { willReadFrequently: true });
const aCtx = offAlpha.getContext('2d', { willReadFrequently: true });

function renderCutout() {
  if (bgVid && bgCtx) {
    const bSrc = getFrameSource(bgVid);
    if (bSrc) {
      const bw = bSrc.videoWidth || bSrc.naturalWidth || 0;
      const bh = bSrc.videoHeight || bSrc.naturalHeight || 0;
      if (bw > 0 && bh > 0) {
        const sc = Math.max(W / bw, H / bh);
        const dw = bw * sc, dh = bh * sc;
        bgCtx.drawImage(bSrc, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }
    }
  }
  const src = getFrameSource(cutoutVid);
  if (!src) return;
  const sw = src.videoWidth || src.naturalWidth || 0;
  const sh = src.videoHeight || src.naturalHeight || 0;
  if (!sw || !sh) return;

  outCtx.clearRect(0, 0, W, H);
  if (ALPHA_FMT === 'packed') {
    const halfW = Math.floor(sw / 2);
    if (offColor.width !== halfW || offColor.height !== sh) {
      offColor.width = halfW; offColor.height = sh;
      offAlpha.width = halfW; offAlpha.height = sh;
    }
    cCtx.drawImage(src, 0, 0, halfW, sh, 0, 0, halfW, sh);
    aCtx.drawImage(src, halfW, 0, halfW, sh, 0, 0, halfW, sh);
    const colImg = cCtx.getImageData(0, 0, halfW, sh);
    const alpImg = aCtx.getImageData(0, 0, halfW, sh);
    const d = colImg.data, a = alpImg.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i + 3] = a[i];
    }
    cCtx.putImageData(colImg, 0, 0);
    const sc = Math.max(W / halfW, (H * 0.78) / sh);
    const dw = halfW * sc, dh = sh * sc;
    outCtx.drawImage(offColor, (W - dw) / 2, H - dh, dw, dh);
  } else {
    const sc = Math.max(W / sw, (H * 0.78) / sh);
    const dw = sw * sc, dh = sh * sc;
    outCtx.drawImage(src, (W - dw) / 2, H - dh, dw, dh);
  }
}

const tl = gsap.timeline({ paused: true, onUpdate: renderCutout });
if (document.getElementById('${compId}-eb')) {
  tl.fromTo('#${compId}-eb', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power3.out' }, 0.05);
}
${lineTweens}
if (document.getElementById('${compId}-fl')) {
  tl.fromTo('#${compId}-fl', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out' }, 0.35);
}

const pool = document.getElementById('texPool');
if (pool) {
  const observer = new MutationObserver(() => renderCutout());
  observer.observe(pool, { childList: true, subtree: true, attributes: true });
}
window.addEventListener('hf-seek', () => renderCutout());
renderCutout();
window.__timelines = window.__timelines || {};
window.__timelines[${J(compId)}] = tl;
`;

  return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"></head><body><template><style>${css}</style><div id="root" data-composition-id="${E(compId)}" data-duration="${r2(duration)}" data-width="${width}" data-height="${height}">${bgIsVideo ? `<canvas id="bgCanvas" width="${width}" height="${height}"></canvas>` : bgImgTag}<div class="cl-bg-dim" data-layout-ignore></div><div class="cl-back-layer" data-layout-ignore>${backHtml}</div><canvas id="cutoutCanvas" width="${width}" height="${height}"></canvas>${eyebrow}${frontLabel}<div id="texPool" class="hf-tex-pool" data-layout-ignore><video id="${cutoutVidId}" class="clip hf-tex-vid" src="${E(src)}" muted playsinline data-start="0" data-duration="${r2(duration)}" data-track-index="2"></video>${bgMediaTag}</div></div><script>${script}</script></template></body></html>`;
}

export function buildVirtualStudio3DSubcomp({ compId, scene, width, height, duration, theme, fontCss }) {
  const B = theme.background;
  const F = theme.foreground;
  const A = theme.accent;
  const S = theme.secondary;

  const src = String(scene.src ?? '');
  const rawBgSrc = scene.rawBgSrc ? String(scene.rawBgSrc) : null;
  const alphaFormat = String(scene.alphaFormat ?? 'packed');
  const dissolveAt = Math.max(0, Number(scene.dissolveAt ?? 0.35));
  const dissolveDur = Math.max(0.4, Number(scene.dissolveDuration ?? 1.45));
  const illuminateAt = Math.max(0, Number(scene.illuminateAt ?? dissolveAt + dissolveDur * 0.65));
  const studioColor = String(scene.studioColor ?? A);
  const cutoutVidId = `${compId}-cut-vid`;
  const rawBgVidId = `${compId}-raw-vid`;

  const backLines = (scene.backLines ?? []).map((l, k) => ({
    id: `${compId}-bl${k}`,
    text: String(l.text ?? ''),
    at: Number(l.at ?? illuminateAt + k * 0.35),
    accent: Boolean(l.accent),
  }));
  const backHtml = backLines
    .map((l) => `<span id="${l.id}" class="vs-back-line ${l.accent ? 'accent' : ''}">${E(l.text)}</span>`)
    .join('');

  const eyebrow = scene.eyebrow ? `<div id="${compId}-eb" class="vs-eyebrow">${E(scene.eyebrow)}</div>` : '';

  const css = `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:transparent;font-family:Manrope,sans-serif}#root{position:relative;width:${width}px;height:${height}px;overflow:hidden;background:#070a09}#studio3d{position:absolute;inset:0;width:100%;height:100%;z-index:1;display:block}#roomCanvas{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none}.vs-back-layer{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;justify-content:flex-start;align-items:center;padding:240px 44px 0;gap:10px;pointer-events:none}.vs-back-line{font-size:122px;font-weight:800;line-height:0.95;letter-spacing:-.04em;text-align:center;color:${F};opacity:0;text-transform:uppercase;text-shadow:0 10px 40px rgba(0,0,0,.75)}.vs-back-line.accent{color:${A}}#cutoutCanvas{position:absolute;inset:0;width:100%;height:100%;z-index:4;filter:drop-shadow(0 0 24px ${E(studioColor)}44);pointer-events:none}.hf-tex-pool{position:absolute;width:2px;height:2px;overflow:hidden;opacity:0.001;pointer-events:none}.vs-eyebrow{position:absolute;left:56px;top:170px;z-index:5;padding:8px 18px;border-radius:999px;background:rgba(12,16,15,.84);border:1px solid ${E(studioColor)};font-size:20px;font-weight:800;letter-spacing:2.4px;text-transform:uppercase;color:${E(studioColor)};opacity:0}`;

  const lineTweens = backLines
    .map((l) => `tl.fromTo('#${l.id}', { opacity: 0, y: 38, scale: 0.92 }, { opacity: 0.94, y: 0, scale: 1, duration: 0.45, ease: 'power3.out' }, ${r2(Math.max(0, l.at))});`)
    .join('\n');

  const script = `
import * as THREE from './assets/vendor/three.module.js';
${GET_FRAME_SOURCE_JS}

const W = ${width}, H = ${height}, DUR = ${r2(duration)};
const ALPHA_FMT = ${J(alphaFormat)};
const STUDIO_COLOR = ${J(studioColor)};

// 1. Palco Virtual 3D (Three.js)
const studioCanvas = document.getElementById('studio3d');
const renderer = new THREE.WebGLRenderer({ canvas: studioCanvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.setClearColor(0x060908, 1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x060908, 0.055);
const camera = new THREE.PerspectiveCamera(46, W / H, 0.1, 60);
const state = { camX: 0, camY: 1.45, camZ: 7.2, lightLevel: 0.18, dissolve: 0 };

const ambient = new THREE.AmbientLight(0xffffff, 0.25);
scene.add(ambient);
const keySpot = new THREE.SpotLight(0xffffff, 1.0, 30, Math.PI / 4, 0.7);
keySpot.position.set(0, 7.5, 4.5);
scene.add(keySpot);
const accentLightL = new THREE.PointLight(new THREE.Color(STUDIO_COLOR), 0.5, 18);
accentLightL.position.set(-4.2, 2.8, -1.5);
scene.add(accentLightL);
const accentLightR = new THREE.PointLight(new THREE.Color(${J(S)}), 0.5, 18);
accentLightR.position.set(4.2, 2.8, -1.5);
scene.add(accentLightR);

// Grade de piso + arcos de estúdio + anel luminoso
const grid = new THREE.GridHelper(28, 28, new THREE.Color(STUDIO_COLOR), 0x1b2422);
grid.position.y = -1.2;
grid.material.opacity = 0.35;
grid.material.transparent = true;
scene.add(grid);

const pillarMat = new THREE.MeshStandardMaterial({ color: 0x141b19, metalness: 0.65, roughness: 0.3 });
const neonMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(STUDIO_COLOR) });
for (let z = -8; z <= 0; z += 2.6) {
  const archL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.4, 0.16), pillarMat);
  archL.position.set(-3.4, 2.0, z);
  scene.add(archL);
  const archR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.4, 0.16), pillarMat);
  archR.position.set(3.4, 2.0, z);
  scene.add(archR);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.06, 0.06), neonMat);
  strip.position.set(0, 5.1, z);
  scene.add(strip);
}
const halo = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.045, 16, 64), neonMat);
halo.position.set(0, 1.75, -2.2);
scene.add(halo);

// 2. Canvas da sala original (para dissolução pixelada) e do recorte do apresentador
const cutoutVid = document.getElementById(${J(cutoutVidId)});
const rawBgVid = ${rawBgSrc ? `document.getElementById(${J(rawBgVidId)})` : 'null'};
const roomCanvas = document.getElementById('roomCanvas');
const roomCtx = roomCanvas.getContext('2d');
const cutoutCanvas = document.getElementById('cutoutCanvas');
const outCtx = cutoutCanvas.getContext('2d');
const offColor = document.createElement('canvas');
const offAlpha = document.createElement('canvas');
const cCtx = offColor.getContext('2d', { willReadFrequently: true });
const aCtx = offAlpha.getContext('2d', { willReadFrequently: true });

// Grade determinística de blocos para dissolução em portal radial
const BLOCK = 36;
const cols = Math.ceil(W / BLOCK), rows = Math.ceil(H / BLOCK);
const cellThresholds = [];
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    const nx = (c + 0.5) / cols - 0.5;
    const ny = (r + 0.5) / rows - 0.42;
    const dist = Math.sqrt(nx * nx + ny * ny) / 0.72;
    const jitter = (((c * 73856093) ^ (r * 19349663)) & 255) / 255 * 0.24;
    cellThresholds.push({ x: c * BLOCK, y: r * BLOCK, thr: Math.max(0, Math.min(1, dist + jitter - 0.12)) });
  }
}

function renderStage() {
  // Atualiza luzes e câmera 3D
  ambient.intensity = 0.2 + state.lightLevel * 0.45;
  keySpot.intensity = 0.8 + state.lightLevel * 2.8;
  accentLightL.intensity = 0.4 + state.lightLevel * 3.0;
  accentLightR.intensity = 0.3 + state.lightLevel * 2.5;
  halo.rotation.z = state.camZ * 0.12;
  camera.position.set(state.camX, state.camY, state.camZ);
  camera.lookAt(0, 1.3, -2.0);
  renderer.render(scene, camera);

  const cutSrc = getFrameSource(cutoutVid);
  const bgSrc = (rawBgVid && getFrameSource(rawBgVid)) || cutSrc;

  // Desenha fundo original e aplica dissolução pixelada em portal
  roomCtx.clearRect(0, 0, W, H);
  if (bgSrc && state.dissolve < 0.995) {
    const bsw = bgSrc.videoWidth || bgSrc.naturalWidth || 0;
    const bsh = bgSrc.videoHeight || bgSrc.naturalHeight || 0;
    if (bsw > 0 && bsh > 0) {
      const useHalf = !rawBgVid && ALPHA_FMT === 'packed';
      const srcW = useHalf ? Math.floor(bsw / 2) : bsw;
      const sc = Math.max(W / srcW, H / bsh);
      const dw = srcW * sc, dh = bsh * sc;
      roomCtx.drawImage(bgSrc, 0, 0, srcW, bsh, (W - dw) / 2, H - dh, dw, dh);
      if (state.dissolve > 0.005) {
        const p = state.dissolve;
        for (let i = 0; i < cellThresholds.length; i++) {
          const cell = cellThresholds[i];
          if (p >= cell.thr) {
            roomCtx.clearRect(cell.x, cell.y, BLOCK, BLOCK);
          } else if (p >= cell.thr - 0.07) {
            roomCtx.fillStyle = STUDIO_COLOR;
            roomCtx.fillRect(cell.x + 4, cell.y + 4, BLOCK - 8, BLOCK - 8);
          }
        }
      }
    }
  }

  // Desenha pessoa recortada na camada frontal
  outCtx.clearRect(0, 0, W, H);
  if (cutSrc) {
    const sw = cutSrc.videoWidth || cutSrc.naturalWidth || 0;
    const sh = cutSrc.videoHeight || cutSrc.naturalHeight || 0;
    if (sw > 0 && sh > 0) {
      if (ALPHA_FMT === 'packed') {
        const halfW = Math.floor(sw / 2);
        if (offColor.width !== halfW || offColor.height !== sh) {
          offColor.width = halfW; offColor.height = sh;
          offAlpha.width = halfW; offAlpha.height = sh;
        }
        cCtx.drawImage(cutSrc, 0, 0, halfW, sh, 0, 0, halfW, sh);
        aCtx.drawImage(cutSrc, halfW, 0, halfW, sh, 0, 0, halfW, sh);
        const colImg = cCtx.getImageData(0, 0, halfW, sh);
        const alpImg = aCtx.getImageData(0, 0, halfW, sh);
        const d = colImg.data, a = alpImg.data;
        for (let i = 0; i < d.length; i += 4) d[i + 3] = a[i];
        cCtx.putImageData(colImg, 0, 0);
        const sc = Math.max(W / halfW, (H * 0.82) / sh);
        const dw = halfW * sc, dh = sh * sc;
        outCtx.drawImage(offColor, (W - dw) / 2, H - dh, dw, dh);
      } else {
        const sc = Math.max(W / sw, (H * 0.82) / sh);
        const dw = sw * sc, dh = sh * sc;
        outCtx.drawImage(cutSrc, (W - dw) / 2, H - dh, dw, dh);
      }
    }
  }
}

const tl = gsap.timeline({ paused: true, onUpdate: renderStage });
tl.to(state, { dissolve: 1, duration: ${r2(dissolveDur)}, ease: 'power2.inOut' }, ${r2(dissolveAt)});
tl.to(state, { lightLevel: 1.35, duration: 0.9, ease: 'power2.out' }, ${r2(illuminateAt)});
tl.to(state, { camZ: 5.5, camY: 1.32, duration: DUR, ease: 'sine.inOut' }, 0);
if (document.getElementById('${compId}-eb')) {
  tl.fromTo('#${compId}-eb', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power3.out' }, 0.08);
}
${lineTweens}

const pool = document.getElementById('texPool');
if (pool) {
  const observer = new MutationObserver(() => renderStage());
  observer.observe(pool, { childList: true, subtree: true, attributes: true });
}
window.addEventListener('hf-seek', () => renderStage());
renderStage();
window.__timelines = window.__timelines || {};
window.__timelines[${J(compId)}] = tl;
`;

  const rawTag = rawBgSrc
    ? `<video id="${rawBgVidId}" class="clip hf-tex-vid" src="${E(rawBgSrc)}" muted playsinline data-start="0" data-duration="${r2(duration)}" data-track-index="1"></video>`
    : '';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"></head><body><template><style>${css}</style><div id="root" data-composition-id="${E(compId)}" data-duration="${r2(duration)}" data-width="${width}" data-height="${height}"><canvas id="studio3d" width="${width}" height="${height}"></canvas><canvas id="roomCanvas" width="${width}" height="${height}"></canvas><div class="vs-back-layer" data-layout-ignore>${backHtml}</div><canvas id="cutoutCanvas" width="${width}" height="${height}"></canvas>${eyebrow}<div id="texPool" class="hf-tex-pool" data-layout-ignore><video id="${cutoutVidId}" class="clip hf-tex-vid" src="${E(src)}" muted playsinline data-start="0" data-duration="${r2(duration)}" data-track-index="2"></video>${rawTag}</div></div><script type="module">${script}</script></template></body></html>`;
}

export function buildLiveCursorSubcomp({ compId, scene, width, height, duration, theme, fontCss }) {
  const B = theme.background;
  const F = theme.foreground;
  const A = theme.accent;

  const src = String(scene.src ?? '');
  const bgSrc = scene.bgSrc ? String(scene.bgSrc) : null;
  const alphaFormat = String(scene.alphaFormat ?? 'packed');
  const cursorLabel = String(scene.cursorLabel ?? 'Dublo');
  const cursorBg = String(scene.cursorColor ?? '#184b3e');
  const dragX = Number.isFinite(Number(scene.dragX)) ? Number(scene.dragX) : 250;
  const dragY = Number.isFinite(Number(scene.dragY)) ? Number(scene.dragY) : 0;
  const dragScale = Number.isFinite(Number(scene.dragScale)) ? Number(scene.dragScale) : 1.03;
  const returnToOrigin = scene.returnToOrigin !== false;
  const cutoutVidId = `${compId}-lc-vid`;
  const bgIsVideo = bgSrc ? /\.(mp4|mov|webm)(\?|$)/i.test(bgSrc) : false;
  const bgVidId = `${compId}-lc-bgvid`;

  const boxW = Math.round(width * 0.56);
  const boxH = Math.round(height * 0.44);
  const boxLeft = Math.round((width - boxW) / 2);
  const boxTop = Math.round(height * 0.36);

  const css = `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:transparent;font-family:Manrope,sans-serif}#root{position:relative;width:${width}px;height:${height}px;overflow:hidden;background:${B}}#bgCanvas,.lc-bg-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1}.lc-person-layer{position:absolute;inset:0;z-index:3;transform-origin:50% 62%;will-change:transform}#cutoutCanvas{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 14px 36px rgba(0,0,0,0.45))}.lc-bbox{position:absolute;left:${boxLeft}px;top:${boxTop}px;width:${boxW}px;height:${boxH}px;border:2.5px solid #e5c158;opacity:0;pointer-events:none;box-shadow:0 0 0 1px rgba(0,0,0,0.28)}.lc-dim{position:absolute;left:50%;top:-46px;transform:translateX(-50%);padding:6px 14px;border-radius:8px;background:#e5c158;color:#111315;font-size:21px;font-weight:800;letter-spacing:.02em;white-space:nowrap;font-variant-numeric:tabular-nums;box-shadow:0 6px 18px rgba(0,0,0,0.35)}.lc-h{position:absolute;width:16px;height:16px;background:#fff;border:2.5px solid #e5c158;box-shadow:0 2px 6px rgba(0,0,0,0.35)}.lc-h.tl{left:-9px;top:-9px}.lc-h.tm{left:50%;top:-9px;transform:translateX(-50%)}.lc-h.tr{right:-9px;top:-9px}.lc-h.ml{left:-9px;top:50%;transform:translateY(-50%)}.lc-h.mr{right:-9px;top:50%;transform:translateY(-50%)}.lc-h.bl{left:-9px;bottom:-9px}.lc-h.bm{left:50%;bottom:-9px;transform:translateX(-50%)}.lc-h.br{right:-9px;bottom:-9px}.lc-guide{position:absolute;top:0;bottom:0;left:50%;width:2px;background:#ef4444;transform:translateX(-1px);z-index:4;opacity:0;pointer-events:none;box-shadow:0 0 8px rgba(239,68,68,0.6)}.lc-cursor{position:absolute;left:${Math.round(boxLeft + boxW * 0.14)}px;top:${Math.round(boxTop + boxH * 0.72)}px;z-index:6;pointer-events:none;opacity:0;transform-origin:6px 6px;filter:drop-shadow(0 8px 18px rgba(0,0,0,0.45))}.lc-cursor-tag{display:inline-flex;align-items:center;margin:2px 0 0 28px;padding:7px 16px;border-radius:999px;background:${E(cursorBg)};border:2px solid #ffffff;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:-.01em;white-space:nowrap}.lc-eyebrow{position:absolute;left:56px;top:150px;z-index:5;padding:9px 18px;border-radius:999px;background:rgba(12,16,15,.82);border:1px solid ${A};font-size:21px;font-weight:800;letter-spacing:2.4px;text-transform:uppercase;color:${A};opacity:0}.lc-headline{position:absolute;left:56px;right:56px;top:214px;z-index:5;font-size:56px;font-weight:800;line-height:1.08;letter-spacing:-.03em;color:${F};text-shadow:0 6px 26px rgba(0,0,0,0.65);opacity:0}.hf-tex-pool{position:absolute;width:2px;height:2px;overflow:hidden;opacity:0.001;pointer-events:none}`;

  const bgMediaTag = bgIsVideo ? `<video id="${bgVidId}" class="clip hf-tex-vid" src="${E(bgSrc)}" muted playsinline data-start="0" data-duration="${r2(duration)}" data-track-index="1"></video>` : '';
  const bgImgTag = bgSrc && !bgIsVideo ? `<img class="lc-bg-img" src="${E(bgSrc)}" alt="" data-layout-ignore>` : '';
  const eyebrowHtml = scene.eyebrow ? `<div id="${compId}-eb" class="lc-eyebrow" data-layout-ignore>${E(scene.eyebrow)}</div>` : '';
  const headlineHtml = scene.headline ? `<div id="${compId}-hl" class="lc-headline" data-layout-ignore>${E(scene.headline)}</div>` : '';

  const d = Math.max(0.8, duration);
  const tEnter = r2(d * 0.14);
  const tClick = r2(d * 0.22);
  const tDragEnd = r2(d * (returnToOrigin ? 0.62 : 0.78));
  const tReturnEnd = r2(d * 0.88);
  const tExit = r2(d * 0.96);

  const script = `
const W = ${width}, H = ${height};
const ALPHA_FMT = ${J(alphaFormat)};
const BOX_W = ${boxW}, BOX_H = ${boxH};
const cutoutVid = document.getElementById(${J(cutoutVidId)});
const bgVid = ${bgIsVideo ? `document.getElementById(${J(bgVidId)})` : 'null'};
const bgCanvas = bgVid ? document.getElementById('bgCanvas') : null;
const bgCtx = bgCanvas ? bgCanvas.getContext('2d') : null;
const cutoutCanvas = document.getElementById('cutoutCanvas');
const outCtx = cutoutCanvas.getContext('2d');
const personLayer = document.getElementById('${compId}-person');
const dimEl = document.getElementById('${compId}-dim');

const offColor = document.createElement('canvas');
const offAlpha = document.createElement('canvas');
const cCtx = offColor.getContext('2d', { willReadFrequently: true });
const aCtx = offAlpha.getContext('2d', { willReadFrequently: true });

function getFrameSource(el) {
  if (!el) return null;
  if (typeof window.__hfGetFrame === 'function') {
    const f = window.__hfGetFrame(el);
    if (f) return f;
  }
  return el.readyState >= 2 ? el : null;
}

function updateDimBadge() {
  if (!dimEl || !personLayer) return;
  const sc = Number(gsap.getProperty(personLayer, 'scaleX')) || 1;
  dimEl.textContent = Math.round(BOX_W * sc) + ' × ' + Math.round(BOX_H * sc);
}

function renderLiveCursor() {
  updateDimBadge();
  if (bgVid && bgCtx) {
    const bSrc = getFrameSource(bgVid);
    if (bSrc) {
      const bw = bSrc.videoWidth || bSrc.naturalWidth || 0;
      const bh = bSrc.videoHeight || bSrc.naturalHeight || 0;
      if (bw > 0 && bh > 0) {
        const sc = Math.max(W / bw, H / bh);
        const dw = bw * sc, dh = bh * sc;
        bgCtx.drawImage(bSrc, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }
    }
  }
  const src = getFrameSource(cutoutVid);
  if (!src) return;
  const sw = src.videoWidth || src.naturalWidth || 0;
  const sh = src.videoHeight || src.naturalHeight || 0;
  if (!sw || !sh) return;

  outCtx.clearRect(0, 0, W, H);
  if (ALPHA_FMT === 'packed') {
    const halfW = Math.floor(sw / 2);
    if (offColor.width !== halfW || offColor.height !== sh) {
      offColor.width = halfW; offColor.height = sh;
      offAlpha.width = halfW; offAlpha.height = sh;
    }
    cCtx.drawImage(src, 0, 0, halfW, sh, 0, 0, halfW, sh);
    aCtx.drawImage(src, halfW, 0, halfW, sh, 0, 0, halfW, sh);
    const colImg = cCtx.getImageData(0, 0, halfW, sh);
    const alpImg = aCtx.getImageData(0, 0, halfW, sh);
    const d = colImg.data, a = alpImg.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i + 3] = a[i];
    }
    cCtx.putImageData(colImg, 0, 0);
    const sc = Math.max(W / halfW, H / sh);
    const dw = halfW * sc, dh = sh * sc;
    outCtx.drawImage(offColor, (W - dw) / 2, H - dh, dw, dh);
  } else {
    const sc = Math.max(W / sw, H / sh);
    const dw = sw * sc, dh = sh * sc;
    outCtx.drawImage(src, (W - dw) / 2, H - dh, dw, dh);
  }
}

const tl = gsap.timeline({ paused: true, onUpdate: renderLiveCursor });
if (document.getElementById('${compId}-eb')) {
  tl.fromTo('#${compId}-eb', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.25, ease: 'power3.out' }, 0.04);
}
if (document.getElementById('${compId}-hl')) {
  tl.fromTo('#${compId}-hl', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' }, 0.08);
}
tl.fromTo('#${compId}-cursor', { x: 260, y: -120, opacity: 0, scale: 1 }, { x: 0, y: 0, opacity: 1, duration: ${tEnter}, ease: 'power3.out' }, 0);
tl.to('#${compId}-cursor', { scale: 0.86, duration: 0.07, ease: 'power2.in' }, ${tEnter})
  .to('#${compId}-cursor', { scale: 1, duration: 0.09, ease: 'back.out(2)' }, ${r2(tEnter + 0.07)})
  .to('#${compId}-bbox', { opacity: 1, duration: 0.14, ease: 'power2.out' }, ${r2(tEnter + 0.04)})
  .to('#${compId}-person', { scale: ${dragScale}, duration: 0.16, ease: 'power2.out' }, ${r2(tEnter + 0.05)})
  .to('#${compId}-guide', { opacity: 0.85, duration: 0.12 }, ${tClick})
  .to(['#${compId}-person', '#${compId}-cursor'], { x: ${dragX}, y: ${dragY}, duration: ${r2(tDragEnd - tClick)}, ease: 'power2.inOut' }, ${tClick});

${returnToOrigin
  ? `tl.to(['#${compId}-person', '#${compId}-cursor'], { x: 0, y: 0, duration: ${r2(tReturnEnd - tDragEnd)}, ease: 'power3.inOut' }, ${tDragEnd})
     .to('#${compId}-person', { scale: 1, duration: 0.18, ease: 'power2.out' }, ${r2(tReturnEnd - 0.1)})
     .to('#${compId}-guide', { opacity: 0, duration: 0.14 }, ${tReturnEnd})
     .to('#${compId}-bbox', { opacity: 0, duration: 0.18 }, ${tReturnEnd})
     .to('#${compId}-cursor', { x: 220, y: 140, opacity: 0, duration: ${r2(tExit - tReturnEnd)}, ease: 'power2.in' }, ${tReturnEnd});`
  : `tl.to('#${compId}-guide', { opacity: 0, duration: 0.14 }, ${tDragEnd})
     .to('#${compId}-bbox', { opacity: 0, duration: 0.18 }, ${r2(d * 0.88)})
     .to('#${compId}-cursor', { x: ${dragX + 200}, y: ${dragY + 120}, opacity: 0, duration: ${r2(d * 0.12)}, ease: 'power2.in' }, ${r2(d * 0.88)});`}

const pool = document.getElementById('texPool');
if (pool) {
  const observer = new MutationObserver(() => renderLiveCursor());
  observer.observe(pool, { childList: true, subtree: true, attributes: true });
}
window.addEventListener('hf-seek', () => renderLiveCursor());
renderLiveCursor();
window.__timelines = window.__timelines || {};
window.__timelines[${J(compId)}] = tl;
`;

  const cursorSvg = `<svg width="44" height="48" viewBox="0 0 28 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 3L24 15.5L14.5 18L9.5 27.5L4 3Z" fill="#FFFFFF" stroke="#111315" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
  const handles = ['tl','tm','tr','ml','mr','bl','bm','br'].map((h) => `<span class="lc-h ${h}"></span>`).join('');

  return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"></head><body><template><style>${css}</style><div id="root" data-composition-id="${E(compId)}" data-duration="${r2(duration)}" data-width="${width}" data-height="${height}">${bgIsVideo ? `<canvas id="bgCanvas" width="${width}" height="${height}"></canvas>` : bgImgTag}<div id="${compId}-guide" class="lc-guide" data-layout-ignore></div><div id="${compId}-person" class="lc-person-layer" data-layout-ignore><canvas id="cutoutCanvas" width="${width}" height="${height}"></canvas><div id="${compId}-bbox" class="lc-bbox"><span id="${compId}-dim" class="lc-dim">${boxW} × ${boxH}</span>${handles}</div></div>${eyebrowHtml}${headlineHtml}<div id="${compId}-cursor" class="lc-cursor" data-layout-ignore>${cursorSvg}<div class="lc-cursor-tag">${E(cursorLabel)}</div></div><div id="texPool" class="hf-tex-pool" data-layout-ignore><video id="${cutoutVidId}" class="clip hf-tex-vid" src="${E(src)}" muted playsinline data-start="0" data-media-start="${r2(Number(scene.start) || 0)}" data-duration="${r2(duration)}" data-track-index="2"></video>${bgMediaTag}</div></div><script>${script}</script></template></body></html>`;
}

export function buildCloneRowSubcomp({ compId, scene, width, height, duration, theme, fontCss }) {
  const B = theme.background;
  const F = theme.foreground;
  const A = theme.accent;

  const src = String(scene.src ?? '');
  const bgSrc = scene.bgSrc ? String(scene.bgSrc) : null;
  const alphaFormat = String(scene.alphaFormat ?? 'packed');
  const pairs = Math.max(1, Math.min(4, Number(scene.pairs ?? 3)));
  const spreadX = Math.max(80, Number(scene.spreadX ?? 230));
  const stepScale = Math.max(0.5, Math.min(0.92, Number(scene.stepScale ?? 0.78)));
  const stagger = Math.max(0.05, Number(scene.stagger ?? 0.14));
  const collapseAtEnd = scene.collapseAtEnd !== false;
  const cutoutVidId = `${compId}-cr-vid`;
  const bgIsVideo = bgSrc ? /\.(mp4|mov|webm)(\?|$)/i.test(bgSrc) : false;
  const bgVidId = `${compId}-cr-bgvid`;

  const css = `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:transparent;font-family:Manrope,sans-serif}#root{position:relative;width:${width}px;height:${height}px;overflow:hidden;background:${B}}#bgCanvas,.cr-bg-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1}#cloneCanvas{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none}.cr-eyebrow{position:absolute;left:56px;top:150px;z-index:4;padding:9px 18px;border-radius:999px;background:rgba(12,16,15,.82);border:1px solid ${A};font-size:21px;font-weight:800;letter-spacing:2.4px;text-transform:uppercase;color:${A};opacity:0}.cr-headline{position:absolute;left:56px;right:56px;top:214px;z-index:4;font-size:56px;font-weight:800;line-height:1.08;letter-spacing:-.03em;color:${F};text-shadow:0 6px 26px rgba(0,0,0,0.65);opacity:0}.hf-tex-pool{position:absolute;width:2px;height:2px;overflow:hidden;opacity:0.001;pointer-events:none}`;

  const bgMediaTag = bgIsVideo ? `<video id="${bgVidId}" class="clip hf-tex-vid" src="${E(bgSrc)}" muted playsinline data-start="0" data-duration="${r2(duration)}" data-track-index="1"></video>` : '';
  const bgImgTag = bgSrc && !bgIsVideo ? `<img class="cr-bg-img" src="${E(bgSrc)}" alt="" data-layout-ignore>` : '';
  const eyebrowHtml = scene.eyebrow ? `<div id="${compId}-eb" class="cr-eyebrow" data-layout-ignore>${E(scene.eyebrow)}</div>` : '';
  const headlineHtml = scene.headline ? `<div id="${compId}-hl" class="cr-headline" data-layout-ignore>${E(scene.headline)}</div>` : '';

  const pairInit = Array.from({ length: pairs }, (_, k) => `p${k}: 0`).join(', ');
  const d = Math.max(0.8, duration);
  const fadeOutAt = r2(Math.max(0.45, d - 0.34));

  const pairTweens = Array.from({ length: pairs }, (_, k) => {
    const at = r2(0.08 + k * stagger);
    const outAt = r2(Math.max(at + 0.25, fadeOutAt - (pairs - 1 - k) * (stagger * 0.6)));
    return `tl.to(cloneState, { p${k}: 1, duration: 0.36, ease: 'back.out(1.35)' }, ${at});` +
      (collapseAtEnd ? `\ntl.to(cloneState, { p${k}: 0, duration: 0.26, ease: 'power2.in' }, ${outAt});` : '');
  }).join('\n');

  const script = `
const W = ${width}, H = ${height};
const ALPHA_FMT = ${J(alphaFormat)};
const PAIRS = ${pairs};
const SPREAD_X = ${spreadX};
const STEP_SCALE = ${stepScale};
const cutoutVid = document.getElementById(${J(cutoutVidId)});
const bgVid = ${bgIsVideo ? `document.getElementById(${J(bgVidId)})` : 'null'};
const bgCanvas = bgVid ? document.getElementById('bgCanvas') : null;
const bgCtx = bgCanvas ? bgCanvas.getContext('2d') : null;
const cloneCanvas = document.getElementById('cloneCanvas');
const outCtx = cloneCanvas.getContext('2d');

const offColor = document.createElement('canvas');
const offAlpha = document.createElement('canvas');
const cCtx = offColor.getContext('2d', { willReadFrequently: true });
const aCtx = offAlpha.getContext('2d', { willReadFrequently: true });

const cloneState = { ${pairInit} };

function getFrameSource(el) {
  if (!el) return null;
  if (typeof window.__hfGetFrame === 'function') {
    const f = window.__hfGetFrame(el);
    if (f) return f;
  }
  return el.readyState >= 2 ? el : null;
}

function renderCloneRow() {
  if (bgVid && bgCtx) {
    const bSrc = getFrameSource(bgVid);
    if (bSrc) {
      const bw = bSrc.videoWidth || bSrc.naturalWidth || 0;
      const bh = bSrc.videoHeight || bSrc.naturalHeight || 0;
      if (bw > 0 && bh > 0) {
        const sc = Math.max(W / bw, H / bh);
        const dw = bw * sc, dh = bh * sc;
        bgCtx.drawImage(bSrc, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }
    }
  }
  const src = getFrameSource(cutoutVid);
  if (!src) return;
  const sw = src.videoWidth || src.naturalWidth || 0;
  const sh = src.videoHeight || src.naturalHeight || 0;
  if (!sw || !sh) return;

  let drawSrc = src;
  let srcW = sw;
  if (ALPHA_FMT === 'packed') {
    const halfW = Math.floor(sw / 2);
    if (offColor.width !== halfW || offColor.height !== sh) {
      offColor.width = halfW; offColor.height = sh;
      offAlpha.width = halfW; offAlpha.height = sh;
    }
    cCtx.drawImage(src, 0, 0, halfW, sh, 0, 0, halfW, sh);
    aCtx.drawImage(src, halfW, 0, halfW, sh, 0, 0, halfW, sh);
    const colImg = cCtx.getImageData(0, 0, halfW, sh);
    const alpImg = aCtx.getImageData(0, 0, halfW, sh);
    const d = colImg.data, a = alpImg.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i + 3] = a[i];
    }
    cCtx.putImageData(colImg, 0, 0);
    drawSrc = offColor;
    srcW = halfW;
  }

  outCtx.clearRect(0, 0, W, H);
  const baseSc = Math.max(W / srcW, H / sh);
  const baseW = srcW * baseSc;
  const baseH = sh * baseSc;

  // Desenha os pares de trás para frente (do mais distante para o mais próximo)
  for (let k = PAIRS - 1; k >= 0; k--) {
    const p = cloneState['p' + k] || 0;
    if (p <= 0.01) continue;
    const lvl = k + 1;
    const sc = Math.pow(STEP_SCALE, lvl);
    const cw = baseW * sc;
    const ch = baseH * sc;
    const targetX = SPREAD_X * (1 + k * 0.68);
    const dx = targetX * p;
    const liftY = 58 * lvl * p;
    const y = H - ch - liftY;
    const alpha = Math.max(0.28, (0.94 - k * 0.16) * p);

    outCtx.save();
    outCtx.globalAlpha = alpha;
    outCtx.drawImage(drawSrc, (W - cw) / 2 - dx, y, cw, ch);
    outCtx.drawImage(drawSrc, (W - cw) / 2 + dx, y, cw, ch);
    outCtx.restore();
  }

  // Pessoa principal nítida em primeiro plano
  outCtx.save();
  outCtx.globalAlpha = 1;
  outCtx.shadowColor = 'rgba(0,0,0,0.42)';
  outCtx.shadowBlur = 28;
  outCtx.drawImage(drawSrc, (W - baseW) / 2, H - baseH, baseW, baseH);
  outCtx.restore();
}

const tl = gsap.timeline({ paused: true, onUpdate: renderCloneRow });
if (document.getElementById('${compId}-eb')) {
  tl.fromTo('#${compId}-eb', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.25, ease: 'power3.out' }, 0.04);
}
if (document.getElementById('${compId}-hl')) {
  tl.fromTo('#${compId}-hl', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' }, 0.08);
}
${pairTweens}

const pool = document.getElementById('texPool');
if (pool) {
  const observer = new MutationObserver(() => renderCloneRow());
  observer.observe(pool, { childList: true, subtree: true, attributes: true });
}
window.addEventListener('hf-seek', () => renderCloneRow());
renderCloneRow();
window.__timelines = window.__timelines || {};
window.__timelines[${J(compId)}] = tl;
`;

  return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"></head><body><template><style>${css}</style><div id="root" data-composition-id="${E(compId)}" data-duration="${r2(duration)}" data-width="${width}" data-height="${height}">${bgIsVideo ? `<canvas id="bgCanvas" width="${width}" height="${height}"></canvas>` : bgImgTag}<canvas id="cloneCanvas" width="${width}" height="${height}"></canvas>${eyebrowHtml}${headlineHtml}<div id="texPool" class="hf-tex-pool" data-layout-ignore><video id="${cutoutVidId}" class="clip hf-tex-vid" src="${E(src)}" muted playsinline data-start="0" data-media-start="${r2(Number(scene.start) || 0)}" data-duration="${r2(duration)}" data-track-index="2"></video>${bgMediaTag}</div></div><script>${script}</script></template></body></html>`;
}

export function buildOrbitRingSubcomp({ compId, scene, width, height, duration, theme, fontCss }) {
  const B = theme.background;
  const F = theme.foreground;
  const A = theme.accent;

  const src = String(scene.src ?? '');
  const bgSrc = scene.bgSrc ? String(scene.bgSrc) : null;
  const alphaFormat = String(scene.alphaFormat ?? 'packed');
  const ringText = String(scene.ringText ?? 'ORBIT RING • ORBIT RING • ');
  const ringColor = String(scene.ringColor ?? '#f3e5ab');
  const radiusX = Math.max(140, Number(scene.radiusX ?? 340));
  const radiusY = Math.max(40, Number(scene.radiusY ?? 95));
  const centerY = Math.max(200, Number(scene.centerY ?? Math.round(height * 0.48)));
  const tiltDeg = Number.isFinite(Number(scene.tiltDeg)) ? Number(scene.tiltDeg) : -8;
  const turns = Number.isFinite(Number(scene.turns)) ? Number(scene.turns) : 1.15;
  const cutoutVidId = `${compId}-or-vid`;
  const bgIsVideo = bgSrc ? /\.(mp4|mov|webm)(\?|$)/i.test(bgSrc) : false;
  const bgVidId = `${compId}-or-bgvid`;

  const css = `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:transparent;font-family:Manrope,sans-serif}#root{position:relative;width:${width}px;height:${height}px;overflow:hidden;background:${B}}#bgCanvas,.or-bg-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1}#orbitCanvas{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none}.or-eyebrow{position:absolute;left:56px;top:150px;z-index:4;padding:9px 18px;border-radius:999px;background:rgba(12,16,15,.82);border:1px solid ${A};font-size:21px;font-weight:800;letter-spacing:2.4px;text-transform:uppercase;color:${A};opacity:0}.or-headline{position:absolute;left:56px;right:56px;top:214px;z-index:4;font-size:56px;font-weight:800;line-height:1.08;letter-spacing:-.03em;color:${F};text-shadow:0 6px 26px rgba(0,0,0,0.65);opacity:0}.hf-tex-pool{position:absolute;width:2px;height:2px;overflow:hidden;opacity:0.001;pointer-events:none}`;

  const bgMediaTag = bgIsVideo ? `<video id="${bgVidId}" class="clip hf-tex-vid" src="${E(bgSrc)}" muted playsinline data-start="0" data-duration="${r2(duration)}" data-track-index="1"></video>` : '';
  const bgImgTag = bgSrc && !bgIsVideo ? `<img class="or-bg-img" src="${E(bgSrc)}" alt="" data-layout-ignore>` : '';
  const eyebrowHtml = scene.eyebrow ? `<div id="${compId}-eb" class="or-eyebrow" data-layout-ignore>${E(scene.eyebrow)}</div>` : '';
  const headlineHtml = scene.headline ? `<div id="${compId}-hl" class="or-headline" data-layout-ignore>${E(scene.headline)}</div>` : '';

  const d = Math.max(0.8, duration);
  const fadeOutAt = r2(Math.max(0.3, d - 0.25));

  const script = `
const W = ${width}, H = ${height};
const ALPHA_FMT = ${J(alphaFormat)};
const RING_TEXT = ${J(ringText)};
const RING_COLOR = ${J(ringColor)};
const RX = ${radiusX}, RY = ${radiusY}, CY = ${centerY};
const TILT = (${tiltDeg} * Math.PI) / 180;
const cutoutVid = document.getElementById(${J(cutoutVidId)});
const bgVid = ${bgIsVideo ? `document.getElementById(${J(bgVidId)})` : 'null'};
const bgCanvas = bgVid ? document.getElementById('bgCanvas') : null;
const bgCtx = bgCanvas ? bgCanvas.getContext('2d') : null;
const orbitCanvas = document.getElementById('orbitCanvas');
const outCtx = orbitCanvas.getContext('2d');

const offColor = document.createElement('canvas');
const offAlpha = document.createElement('canvas');
const cCtx = offColor.getContext('2d', { willReadFrequently: true });
const aCtx = offAlpha.getContext('2d', { willReadFrequently: true });

const orbState = { angle: 0, alpha: 0, scale: 0.9 };

function getFrameSource(el) {
  if (!el) return null;
  if (typeof window.__hfGetFrame === 'function') {
    const f = window.__hfGetFrame(el);
    if (f) return f;
  }
  return el.readyState >= 2 ? el : null;
}

function drawRingHalf(front) {
  if (orbState.alpha <= 0.01) return;
  const chars = [...RING_TEXT];
  if (!chars.length) return;
  const n = chars.length;
  const cosT = Math.cos(TILT), sinT = Math.sin(TILT);
  const items = [];
  for (let i = 0; i < n; i++) {
    const theta = orbState.angle + (i / n) * Math.PI * 2;
    const depth = Math.sin(theta); // < 0 atrás, >= 0 na frente
    if ((front && depth < 0) || (!front && depth >= 0)) continue;
    const lx = Math.cos(theta) * RX * orbState.scale;
    const ly = depth * RY * orbState.scale;
    const x = W / 2 + lx * cosT - ly * sinT;
    const y = CY + lx * sinT + ly * cosT;
    items.push({ ch: chars[i], x, y, depth, theta });
  }
  items.sort((a, b) => a.depth - b.depth);
  for (const it of items) {
    const t = (it.depth + 1) * 0.5; // 0 atrás .. 1 frente
    const fontSize = Math.round(40 + t * 34);
    const a = orbState.alpha * (0.35 + t * 0.65);
    outCtx.save();
    outCtx.translate(it.x, it.y);
    outCtx.rotate(TILT * 0.6 + Math.cos(it.theta) * 0.08);
    outCtx.globalAlpha = a;
    outCtx.font = '600 ' + fontSize + 'px Georgia, "Times New Roman", serif';
    outCtx.textAlign = 'center';
    outCtx.textBaseline = 'middle';
    outCtx.fillStyle = RING_COLOR;
    outCtx.shadowColor = 'rgba(0,0,0,0.55)';
    outCtx.shadowBlur = front ? 14 : 6;
    outCtx.fillText(it.ch, 0, 0);
    outCtx.restore();
  }
}

function renderOrbitRing() {
  if (bgVid && bgCtx) {
    const bSrc = getFrameSource(bgVid);
    if (bSrc) {
      const bw = bSrc.videoWidth || bSrc.naturalWidth || 0;
      const bh = bSrc.videoHeight || bSrc.naturalHeight || 0;
      if (bw > 0 && bh > 0) {
        const sc = Math.max(W / bw, H / bh);
        const dw = bw * sc, dh = bh * sc;
        bgCtx.drawImage(bSrc, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }
    }
  }
  const src = getFrameSource(cutoutVid);
  outCtx.clearRect(0, 0, W, H);
  // 1. Metade traseira do anel
  drawRingHalf(false);
  // 2. Pessoa recortada no meio
  if (src) {
    const sw = src.videoWidth || src.naturalWidth || 0;
    const sh = src.videoHeight || src.naturalHeight || 0;
    if (sw > 0 && sh > 0) {
      let drawSrc = src, srcW = sw;
      if (ALPHA_FMT === 'packed') {
        const halfW = Math.floor(sw / 2);
        if (offColor.width !== halfW || offColor.height !== sh) {
          offColor.width = halfW; offColor.height = sh;
          offAlpha.width = halfW; offAlpha.height = sh;
        }
        cCtx.drawImage(src, 0, 0, halfW, sh, 0, 0, halfW, sh);
        aCtx.drawImage(src, halfW, 0, halfW, sh, 0, 0, halfW, sh);
        const colImg = cCtx.getImageData(0, 0, halfW, sh);
        const alpImg = aCtx.getImageData(0, 0, halfW, sh);
        const d = colImg.data, a = alpImg.data;
        for (let i = 0; i < d.length; i += 4) d[i + 3] = a[i];
        cCtx.putImageData(colImg, 0, 0);
        drawSrc = offColor;
        srcW = halfW;
      }
      const sc = Math.max(W / srcW, H / sh);
      const dw = srcW * sc, dh = sh * sc;
      outCtx.drawImage(drawSrc, (W - dw) / 2, H - dh, dw, dh);
    }
  }
  // 3. Metade frontal do anel
  drawRingHalf(true);
}

const tl = gsap.timeline({ paused: true, onUpdate: renderOrbitRing });
if (document.getElementById('${compId}-eb')) {
  tl.fromTo('#${compId}-eb', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.25, ease: 'power3.out' }, 0.04);
}
if (document.getElementById('${compId}-hl')) {
  tl.fromTo('#${compId}-hl', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' }, 0.08);
}
tl.to(orbState, { alpha: 1, scale: 1, duration: 0.28, ease: 'power2.out' }, 0.04)
  .to(orbState, { angle: Math.PI * 2 * ${turns}, duration: ${r2(d - 0.08)}, ease: 'none' }, 0.04)
  .to(orbState, { alpha: 0, duration: 0.22, ease: 'power2.in' }, ${fadeOutAt});

const pool = document.getElementById('texPool');
if (pool) {
  const observer = new MutationObserver(() => renderOrbitRing());
  observer.observe(pool, { childList: true, subtree: true, attributes: true });
}
window.addEventListener('hf-seek', () => renderOrbitRing());
renderOrbitRing();
window.__timelines = window.__timelines || {};
window.__timelines[${J(compId)}] = tl;
`;

  return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"></head><body><template><style>${css}</style><div id="root" data-composition-id="${E(compId)}" data-duration="${r2(duration)}" data-width="${width}" data-height="${height}">${bgIsVideo ? `<canvas id="bgCanvas" width="${width}" height="${height}"></canvas>` : bgImgTag}<canvas id="orbitCanvas" width="${width}" height="${height}"></canvas>${eyebrowHtml}${headlineHtml}<div id="texPool" class="hf-tex-pool" data-layout-ignore><video id="${cutoutVidId}" class="clip hf-tex-vid" src="${E(src)}" muted playsinline data-start="0" data-media-start="${r2(Number(scene.start) || 0)}" data-duration="${r2(duration)}" data-track-index="2"></video>${bgMediaTag}</div></div><script>${script}</script></template></body></html>`;
}

export function buildCodeBodySubcomp({ compId, scene, width, height, duration, theme, fontCss }) {
  const B = theme.background;
  const F = theme.foreground;
  const A = theme.accent;

  const src = String(scene.src ?? '');
  const alphaFormat = String(scene.alphaFormat ?? 'packed');
  const codeText = String(scene.codeText ?? 'const tl = gsap.timeline({ paused: true }); import { buildScenes } from "./scenes.mjs"; export function renderFrame(t) { return composeLayers(personMask, cleanPlate, matrixGrid); } // HyperFrames deterministic render');
  const bgTint = String(scene.bgTint ?? '#34d399');
  const cols = Math.max(36, Math.min(96, Number(scene.cols ?? 68)));
  const rows = Math.max(48, Math.min(130, Number(scene.rows ?? 96)));
  const cutoutVidId = `${compId}-cb-vid`;

  const css = `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:transparent;font-family:Manrope,sans-serif}#root{position:relative;width:${width}px;height:${height}px;overflow:hidden;background:#050807}#codeCanvas{position:absolute;inset:0;width:100%;height:100%;z-index:1;display:block}.cb-eyebrow{position:absolute;left:56px;top:150px;z-index:4;padding:9px 18px;border-radius:999px;background:rgba(12,16,15,.88);border:1px solid ${A};font-size:21px;font-weight:800;letter-spacing:2.4px;text-transform:uppercase;color:${A};opacity:0}.cb-headline{position:absolute;left:56px;right:56px;top:214px;z-index:4;font-size:56px;font-weight:800;line-height:1.08;letter-spacing:-.03em;color:${F};text-shadow:0 6px 26px rgba(0,0,0,0.75);opacity:0}.hf-tex-pool{position:absolute;width:2px;height:2px;overflow:hidden;opacity:0.001;pointer-events:none}`;

  const eyebrowHtml = scene.eyebrow ? `<div id="${compId}-eb" class="cb-eyebrow" data-layout-ignore>${E(scene.eyebrow)}</div>` : '';
  const headlineHtml = scene.headline ? `<div id="${compId}-hl" class="cb-headline" data-layout-ignore>${E(scene.headline)}</div>` : '';
  const d = Math.max(0.8, duration);

  const script = `
const W = ${width}, H = ${height};
const ALPHA_FMT = ${J(alphaFormat)};
const COLS = ${cols}, ROWS = ${rows};
const BG_TINT = ${J(bgTint)};
const CODE_SRC = (${J(codeText)} + ' ').repeat(40);
const cutoutVid = document.getElementById(${J(cutoutVidId)});
const codeCanvas = document.getElementById('codeCanvas');
const outCtx = codeCanvas.getContext('2d');

const offColor = document.createElement('canvas');
const offAlpha = document.createElement('canvas');
const sampleCanvas = document.createElement('canvas');
sampleCanvas.width = COLS;
sampleCanvas.height = ROWS;
const cCtx = offColor.getContext('2d', { willReadFrequently: true });
const aCtx = offAlpha.getContext('2d', { willReadFrequently: true });
const sCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

const cbState = { intensity: 0, scroll: 0 };

function getFrameSource(el) {
  if (!el) return null;
  if (typeof window.__hfGetFrame === 'function') {
    const f = window.__hfGetFrame(el);
    if (f) return f;
  }
  return el.readyState >= 2 ? el : null;
}

function renderCodeBody() {
  outCtx.fillStyle = '#050807';
  outCtx.fillRect(0, 0, W, H);

  const src = getFrameSource(cutoutVid);
  let pix = null;
  if (src) {
    const sw = src.videoWidth || src.naturalWidth || 0;
    const sh = src.videoHeight || src.naturalHeight || 0;
    if (sw > 0 && sh > 0) {
      let drawSrc = src, srcW = sw;
      if (ALPHA_FMT === 'packed') {
        const halfW = Math.floor(sw / 2);
        if (offColor.width !== halfW || offColor.height !== sh) {
          offColor.width = halfW; offColor.height = sh;
          offAlpha.width = halfW; offAlpha.height = sh;
        }
        cCtx.drawImage(src, 0, 0, halfW, sh, 0, 0, halfW, sh);
        aCtx.drawImage(src, halfW, 0, halfW, sh, 0, 0, halfW, sh);
        const colImg = cCtx.getImageData(0, 0, halfW, sh);
        const alpImg = aCtx.getImageData(0, 0, halfW, sh);
        const d = colImg.data, a = alpImg.data;
        for (let i = 0; i < d.length; i += 4) d[i + 3] = a[i];
        cCtx.putImageData(colImg, 0, 0);
        drawSrc = offColor;
        srcW = halfW;
      }
      sCtx.clearRect(0, 0, COLS, ROWS);
      const sc = Math.max(COLS / srcW, ROWS / sh);
      const dw = srcW * sc, dh = sh * sc;
      sCtx.drawImage(drawSrc, (COLS - dw) / 2, ROWS - dh, dw, dh);
      pix = sCtx.getImageData(0, 0, COLS, ROWS).data;
    }
  }

  const cw = W / COLS;
  const ch = H / ROWS;
  const fontSize = Math.max(11, Math.floor(ch * 0.86));
  outCtx.font = '700 ' + fontSize + 'px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
  outCtx.textAlign = 'center';
  outCtx.textBaseline = 'middle';

  const shift = Math.floor(cbState.scroll);
  const len = CODE_SRC.length;

  for (let r = 0; r < ROWS; r++) {
    const y = r * ch + ch * 0.5;
    for (let c = 0; c < COLS; c++) {
      const charIdx = (r * COLS + c + shift) % len;
      const chTxt = CODE_SRC[charIdx];
      if (chTxt === ' ') continue;
      const idx = (r * COLS + c) * 4;
      const a = pix ? pix[idx + 3] : 0;
      const x = c * cw + cw * 0.5;
      if (a > 64) {
        const R = pix[idx], G = pix[idx + 1], BL = pix[idx + 2];
        const lum = (0.299 * R + 0.587 * G + 0.114 * BL) / 255;
        const boost = 0.8 + lum * 0.55;
        const cr = Math.min(255, Math.round(R * boost));
        const cg = Math.min(255, Math.round(G * boost));
        const cb = Math.min(255, Math.round(BL * boost));
        outCtx.globalAlpha = 0.55 + (a / 255) * 0.45 * cbState.intensity;
        outCtx.fillStyle = 'rgb(' + cr + ',' + cg + ',' + cb + ')';
      } else {
        outCtx.globalAlpha = 0.18 + 0.12 * cbState.intensity;
        outCtx.fillStyle = BG_TINT;
      }
      outCtx.fillText(chTxt, x, y);
    }
  }
  outCtx.globalAlpha = 1;
}

const tl = gsap.timeline({ paused: true, onUpdate: renderCodeBody });
if (document.getElementById('${compId}-eb')) {
  tl.fromTo('#${compId}-eb', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.25, ease: 'power3.out' }, 0.04);
}
if (document.getElementById('${compId}-hl')) {
  tl.fromTo('#${compId}-hl', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' }, 0.08);
}
tl.to(cbState, { intensity: 1, duration: 0.25, ease: 'power2.out' }, 0)
  .to(cbState, { scroll: 240, duration: ${r2(d)}, ease: 'none' }, 0);

const pool = document.getElementById('texPool');
if (pool) {
  const observer = new MutationObserver(() => renderCodeBody());
  observer.observe(pool, { childList: true, subtree: true, attributes: true });
}
window.addEventListener('hf-seek', () => renderCodeBody());
renderCodeBody();
window.__timelines = window.__timelines || {};
window.__timelines[${J(compId)}] = tl;
`;

  return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"></head><body><template><style>${css}</style><div id="root" data-composition-id="${E(compId)}" data-duration="${r2(duration)}" data-width="${width}" data-height="${height}"><canvas id="codeCanvas" width="${width}" height="${height}"></canvas>${eyebrowHtml}${headlineHtml}<div id="texPool" class="hf-tex-pool" data-layout-ignore><video id="${cutoutVidId}" class="clip hf-tex-vid" src="${E(src)}" muted playsinline data-start="0" data-media-start="${r2(Number(scene.start) || 0)}" data-duration="${r2(duration)}" data-track-index="2"></video></div></div><script>${script}</script></template></body></html>`;
}
