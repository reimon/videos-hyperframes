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
