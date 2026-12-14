// Enquadramento automático por detecção de rosto e zonas seguras multiplataforma.
// Usa Apple Vision nativo (macOS) com fallback para MediaPipe/OpenCV ou centro editorial.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Margens de interface das plataformas em canvas 1080 x 1920 (em pixels).
export const PLATFORM_SAFE_ZONES = {
  reels: {
    name: 'Instagram Reels',
    top: 220,
    bottom: 350,
    left: 48,
    right: 168,
    rightBand: { top: 880, bottom: 1570 },
  },
  tiktok: {
    name: 'TikTok',
    top: 210,
    bottom: 390,
    left: 48,
    right: 176,
    rightBand: { top: 820, bottom: 1530 },
  },
  shorts: {
    name: 'YouTube Shorts',
    top: 200,
    bottom: 340,
    left: 48,
    right: 164,
    rightBand: { top: 860, bottom: 1580 },
  },
};

export function universalSafeZone(width = 1080, height = 1920) {
  const top = Math.max(...Object.values(PLATFORM_SAFE_ZONES).map((p) => p.top));
  const bottom = Math.max(...Object.values(PLATFORM_SAFE_ZONES).map((p) => p.bottom));
  const left = Math.max(...Object.values(PLATFORM_SAFE_ZONES).map((p) => p.left));
  const right = Math.max(...Object.values(PLATFORM_SAFE_ZONES).map((p) => p.right));
  return {
    top,
    bottom,
    left,
    right,
    safeBox: {
      x: left,
      y: top,
      width: width - left - right,
      height: height - top - bottom,
    },
  };
}

export function probeVideo(videoPath) {
  const res = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', videoPath],
    { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }
  );
  if (res.error || res.status !== 0) {
    throw new Error(`Não foi possível inspecionar o vídeo: ${res.stderr?.trim() || videoPath}`);
  }
  const info = JSON.parse(res.stdout);
  const v = (info.streams ?? []).find((s) => s.codec_type === 'video');
  if (!v) throw new Error('Arquivo sem trilha de vídeo.');
  let width = Number(v.width);
  let height = Number(v.height);
  const rotSide = (v.side_data_list ?? []).find((d) => Number.isFinite(Number(d.rotation)));
  const rot = Math.abs(Number(v.tags?.rotate ?? rotSide?.rotation ?? 0));
  if (rot === 90 || rot === 270) [width, height] = [height, width];
  const duration = Number(info.format?.duration ?? v.duration ?? 0);
  return { width, height, duration };
}

function detectFacesWithAppleVision(imagePaths) {
  if (process.platform !== 'darwin' || !imagePaths.length) return null;
  const jxa = `
ObjC.import("Vision");
ObjC.import("CoreImage");
ObjC.import("Foundation");
var paths = ${JSON.stringify(imagePaths)};
var out = [];
for (var p = 0; p < paths.length; p++) {
  try {
    var url = $.NSURL.fileURLWithPath(paths[p]);
    var ciImage = $.CIImage.imageWithContentsOfURL(url);
    if (!ciImage) continue;
    var req = $.VNDetectFaceRectanglesRequest.alloc.init;
    var handler = $.VNImageRequestHandler.alloc.initWithCIImageOptions(ciImage, $.NSDictionary.dictionary);
    handler.performRequestsError($([req]), null);
    var results = req.results;
    if (!results || results.count === 0) continue;
    var best = null;
    for (var i = 0; i < results.count; i++) {
      var b = results.objectAtIndex(i).boundingBox;
      var area = b.size.width * b.size.height;
      if (!best || area > best.area) {
        best = {
          area: area,
          x: b.origin.x,
          yTop: 1 - b.origin.y - b.size.height,
          w: b.size.width,
          h: b.size.height
        };
      }
    }
    if (best) out.push(best);
  } catch (e) {}
}
JSON.stringify(out);
`;
  const res = spawnSync('osascript', ['-l', 'JavaScript', '-e', jxa], {
    encoding: 'utf8',
    timeout: 15000,
  });
  if (res.error || res.status !== 0) return null;
  try {
    const parsed = JSON.parse((res.stdout || '').trim());
    if (Array.isArray(parsed) && parsed.length > 0) {
      return { method: 'apple-vision', samples: parsed };
    }
  } catch {
    return null;
  }
  return null;
}

function detectFacesWithPython(imagePaths) {
  const py = `
import json, sys
paths = json.loads(sys.argv[1])
out = []
method = None
try:
    import cv2
    cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
    method = 'opencv-haar'
    for p in paths:
        img = cv2.imread(p)
        if img is None:
            continue
        h, w = img.shape[:2]
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        faces = cascade.detectMultiScale(gray, 1.1, 4, minSize=(int(w*0.08), int(h*0.08)))
        if len(faces):
            fx, fy, fw, fh = max(faces, key=lambda r: r[2]*r[3])
            out.append({"x": fx/w, "yTop": fy/h, "w": fw/w, "h": fh/h})
except Exception:
    pass
print(json.dumps({"method": method, "samples": out}))
`;
  const res = spawnSync('python3', ['-c', py, JSON.stringify(imagePaths)], {
    encoding: 'utf8',
    timeout: 15000,
  });
  if (res.error || res.status !== 0) return null;
  try {
    const parsed = JSON.parse((res.stdout || '').trim());
    if (parsed.method && Array.isArray(parsed.samples) && parsed.samples.length > 0) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function detectFaceInVideo(videoPath, opts = {}) {
  const probe = probeVideo(videoPath);
  const sampleFractions = opts.sampleFractions ?? [0.1, 0.25, 0.45, 0.65, 0.8];
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-autoframe-'));
  const frames = [];
  try {
    for (let i = 0; i < sampleFractions.length; i++) {
      const t = Math.max(0.2, Math.min(Math.max(0.2, probe.duration - 0.2), probe.duration * sampleFractions[i]));
      const outImg = path.join(tmpDir, `frame_${i}.jpg`);
      const r = spawnSync(
        'ffmpeg',
        ['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(r2(t)), '-i', videoPath, '-vframes', '1', '-q:v', '3', outImg],
        { encoding: 'utf8' }
      );
      if (r.status === 0 && fs.existsSync(outImg)) frames.push(outImg);
    }

    const detected =
      detectFacesWithAppleVision(frames) ||
      detectFacesWithPython(frames);

    if (detected && detected.samples.length > 0) {
      const x = median(detected.samples.map((s) => s.x));
      const yTop = median(detected.samples.map((s) => s.yTop));
      const w = median(detected.samples.map((s) => s.w));
      const h = median(detected.samples.map((s) => s.h));
      return {
        probe,
        detected: true,
        method: detected.method,
        sampleCount: detected.samples.length,
        face: {
          x: r3(x),
          yTop: r3(yTop),
          width: r3(w),
          height: r3(h),
          cx: r3(x + w / 2),
          cy: r3(yTop + h / 2),
        },
      };
    }

    // Fallback determinístico quando nenhum rosto é detectado (ex.: ambiente headless/sandbox).
    const isLandscape = probe.width > probe.height;
    const fallbackCy = isLandscape ? 0.40 : 0.46;
    const fallbackH = isLandscape ? 0.34 : 0.26;
    const fallbackW = isLandscape ? 0.22 : 0.42;
    return {
      probe,
      detected: false,
      method: 'fallback-center',
      sampleCount: 0,
      face: {
        x: r3(0.5 - fallbackW / 2),
        yTop: r3(fallbackCy - fallbackH / 2),
        width: r3(fallbackW),
        height: r3(fallbackH),
        cx: 0.5,
        cy: fallbackCy,
      },
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

/**
 * Calcula `recordingFrame` e `punch.origin` para o painel inferior do split-screen (1080 x panelH).
 * Garante cobertura total do painel sem bordas vazias, rosto centralizado horizontalmente
 * e posicionado com respiro para legenda no topo do painel inferior.
 */
export function computeFraming({
  srcW,
  srcH,
  topHeight = 1080,
  canvasWidth = 1080,
  canvasHeight = 1920,
  face,
  targetFaceYRatio = 0.48,
  minFaceHeightRatio = 0.36,
  maxExtraZoom = 1.4,
}) {
  const panelW = canvasWidth;
  const panelH = canvasHeight - topHeight;
  const coverScale = Math.max(panelW / srcW, panelH / srcH);

  let scale = coverScale;
  const baseFacePxH = (face?.height ?? 0.28) * srcH * coverScale;
  const desiredFacePxH = panelH * minFaceHeightRatio;
  if (baseFacePxH > 0 && baseFacePxH < desiredFacePxH) {
    const needed = desiredFacePxH / baseFacePxH;
    scale = coverScale * clamp(needed, 1, maxExtraZoom);
  }

  const width = Math.round(srcW * scale);
  const height = Math.round(srcH * scale);

  const cx = face?.cx ?? 0.5;
  const cy = face?.cy ?? 0.46;

  // Posiciona o centro do rosto no centro horizontal e na altura editorial alvo do painel inferior.
  const rawX = panelW * 0.5 - cx * width;
  const rawY = panelH * targetFaceYRatio - cy * height;

  // Garante que o vídeo preencha 100% do painel inferior sem faixas vazias.
  const x = r2(clamp(rawX, panelW - width, 0));
  const y = r2(clamp(rawY, panelH - height, 0));

  // Posição real onde o rosto aterrisou no painel inferior (para punch.origin preciso).
  const landedCx = clamp((x + cx * width) / panelW, 0.15, 0.85);
  const landedCy = clamp((y + cy * height) / panelH, 0.15, 0.85);

  const faceInCanvas = {
    x: Math.round(x + (face?.x ?? 0.3) * width),
    y: Math.round(topHeight + y + (face?.yTop ?? 0.3) * height),
    width: Math.round((face?.width ?? 0.4) * width),
    height: Math.round((face?.height ?? 0.28) * height),
    cx: Math.round(x + cx * width),
    cy: Math.round(topHeight + y + cy * height),
  };

  return {
    recordingFrame: {
      width,
      height,
      x,
      y,
      units: `pixels in the ${canvasWidth}x${canvasHeight} canvas; relative to the lower panel`,
    },
    punchOrigin: `${Math.round(landedCx * 100)}% ${Math.round(landedCy * 100)}%`,
    zoomFactor: r2(scale / coverScale),
    faceInCanvas,
  };
}

export function autoFrameProject(projectDir, opts = {}) {
  const videoJsonPath = path.join(projectDir, 'video.json');
  if (!fs.existsSync(videoJsonPath)) {
    throw new Error(`video.json não encontrado em ${projectDir}`);
  }
  const c = JSON.parse(fs.readFileSync(videoJsonPath, 'utf8'));
  if (c.layout?.orientation === 'landscape') {
    throw new Error('Enquadramento automático é do painel vertical; em 16:9 a gravação ocupa a coluna da direita sem recorte.');
  }
  if (!c.recording) {
    throw new Error('Este projeto não possui gravação em video.json (campo recording ausente).');
  }
  const recPath = path.join(projectDir, c.recording);
  if (!fs.existsSync(recPath)) {
    throw new Error(`Gravação não encontrada: ${recPath}`);
  }

  const topHeight = Number(c.layout?.topHeight ?? 1080);
  const detection = detectFaceInVideo(recPath, opts);
  const framing = computeFraming({
    srcW: detection.probe.width,
    srcH: detection.probe.height,
    topHeight,
    face: detection.face,
  });

  const safeZonesReport = {
    project: c.name ?? path.basename(projectDir),
    generatedAt: new Date().toISOString(),
    sourceVideo: {
      path: c.recording,
      width: detection.probe.width,
      height: detection.probe.height,
      duration: r2(detection.probe.duration),
    },
    detection: {
      detected: detection.detected,
      method: detection.method,
      sampleCount: detection.sampleCount,
      faceNormalized: detection.face,
    },
    framing: {
      topHeight,
      recordingFrame: framing.recordingFrame,
      punchOrigin: framing.punchOrigin,
      zoomFactor: framing.zoomFactor,
      faceInCanvas: framing.faceInCanvas,
    },
    platforms: PLATFORM_SAFE_ZONES,
    universal: universalSafeZone(1080, 1920),
  };

  if (!opts.dryRun) {
    c.layout = {
      ...(c.layout ?? {}),
      topHeight,
      fit: 'contain',
      objectPosition: '50% 50%',
      recordingFrame: framing.recordingFrame,
    };
    c.punch = {
      scale: c.punch?.scale ?? 1.09,
      ...(c.punch ?? {}),
      origin: framing.punchOrigin,
    };
    c.framing = {
      auto: true,
      method: detection.method,
      detectedFace: detection.detected,
      sourceResolution: `${detection.probe.width}x${detection.probe.height}`,
      updatedAt: safeZonesReport.generatedAt,
    };
    fs.writeFileSync(videoJsonPath, JSON.stringify(c, null, 2) + '\n');
    fs.writeFileSync(
      path.join(projectDir, 'safe-zones.json'),
      JSON.stringify(safeZonesReport, null, 2) + '\n'
    );
  }

  return safeZonesReport;
}
