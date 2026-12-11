// Recorte automático de pessoa sem tela verde: Apple Vision no macOS,
// MediaPipe ou rembg (scripts/segment_person.py) nos demais sistemas.
// Gera vídeo packed RGB+Alpha lado a lado (GOP 15, 30fps) pronto para cutout-layer e virtual-studio-3d.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const SEGMENT_PY = path.join(SCRIPTS_DIR, 'segment_person.py');
const INPAINT_PY = path.join(SCRIPTS_DIR, 'inpaint_bg.py');
const REPO_ROOT = path.resolve(SCRIPTS_DIR, '..');

function resolveInpaintPython() {
  const candidates = [
    path.join(REPO_ROOT, '.venv-inpaint', 'bin', 'python'),
    path.join(REPO_ROOT, '.venv-inpaint', 'Scripts', 'python.exe'),
    'python3',
  ];
  for (const py of candidates) {
    if (py === 'python3' || fs.existsSync(py)) return py;
  }
  return 'python3';
}

export function generateCleanPlate(framePath, maskPath, outputPath) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const py = resolveInpaintPython();
  const res = spawnSync(
    py,
    [INPAINT_PY, '--image', framePath, '--mask', maskPath, '--output', outputPath, '--dilate', '22'],
    { encoding: 'utf8', timeout: 120000 }
  );
  if (res.status === 0 && fs.existsSync(outputPath)) {
    const line = (res.stdout || '').trim().split('\n').pop() || '';
    const method = line.includes(':lama:') ? 'lama' : line.includes(':cv2:') ? 'cv2' : 'python';
    return { ok: true, outputPath, method };
  }
  // Fallback leve via FFmpeg se LaMa/OpenCV não estiver disponível
  const ff = spawnSync(
    'ffmpeg',
    [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-i', framePath,
      '-i', maskPath,
      '-filter_complex', '[0:v]boxblur=28:4[blur];[1:v][0:v]scale2ref[m][orig];[orig][blur][m]maskedmerge',
      '-frames:v', '1',
      outputPath,
    ],
    { encoding: 'utf8', timeout: 30000 }
  );
  if (ff.status === 0 && fs.existsSync(outputPath)) {
    return { ok: true, outputPath, method: 'ffmpeg-blur' };
  }
  return { ok: false, error: res.stderr?.trim() || ff.stderr?.trim() || 'Falha ao gerar clean plate.' };
}

function probeDimensions(videoPath) {
  const res = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', videoPath],
    { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }
  );
  if (res.error || res.status !== 0) {
    throw new Error(`Falha ao inspecionar vídeo: ${res.stderr?.trim() || videoPath}`);
  }
  const data = JSON.parse(res.stdout);
  const v = (data.streams ?? []).find((s) => s.codec_type === 'video');
  if (!v) throw new Error('Arquivo sem trilha de vídeo.');
  return {
    width: Number(v.width),
    height: Number(v.height),
    duration: Number(data.format?.duration ?? v.duration ?? 0),
  };
}

function segmentFramesWithAppleVision(rgbDir, maskDir, qualityLevel = 1) {
  if (process.platform !== 'darwin') {
    throw new Error('Segmentação automática via Apple Vision requer macOS.');
  }
  const files = fs.readdirSync(rgbDir).filter((f) => /^f_\d+\.jpg$/i.test(f)).sort();
  if (!files.length) throw new Error('Nenhum frame extraído para segmentação.');

  const jxaScript = `
ObjC.import("Vision");
ObjC.import("CoreImage");
ObjC.import("AppKit");
ObjC.import("Foundation");

var rgbDir = ${JSON.stringify(rgbDir)};
var maskDir = ${JSON.stringify(maskDir)};
var files = ${JSON.stringify(files)};
var req = $.VNGeneratePersonSegmentationRequest.alloc.init;
req.qualityLevel = ${Number(qualityLevel)};
req.outputPixelFormat = 1278226488; // OneComponent8

var okCount = 0;
for (var i = 0; i < files.length; i++) {
  var inPath = rgbDir + "/" + files[i];
  var outName = files[i].replace(/\\.jpg$/i, ".png");
  var outPath = maskDir + "/" + outName;
  var url = $.NSURL.fileURLWithPath(inPath);
  var ciImage = $.CIImage.imageWithContentsOfURL(url);
  if (!ciImage) continue;
  var handler = $.VNImageRequestHandler.alloc.initWithCIImageOptions(ciImage, $.NSDictionary.dictionary);
  var ok = handler.performRequestsError($([req]), null);
  var res = req.results;
  if (ok && res && res.count > 0) {
    var pb = res.objectAtIndex(0).pixelBuffer;
    var maskImg = $.CIImage.imageWithCVPixelBuffer(pb);
    var rep = $.NSBitmapImageRep.alloc.initWithCIImage(maskImg);
    var pngData = rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $.NSDictionary.dictionary);
    if (pngData && pngData.writeToFileAtomically(outPath, true)) {
      okCount++;
    }
  }
}
JSON.stringify({ total: files.length, segmented: okCount });
`;

  const scriptFile = path.join(os.tmpdir(), `hf-seg-${Date.now()}.js`);
  fs.writeFileSync(scriptFile, jxaScript);
  try {
    const res = spawnSync('osascript', ['-l', 'JavaScript', scriptFile], {
      encoding: 'utf8',
      timeout: 600000,
    });
    if (res.error || res.status !== 0) {
      throw new Error(`Erro na segmentação Apple Vision: ${res.stderr?.trim() || res.error?.message}`);
    }
    return { ...JSON.parse((res.stdout || '{}').trim()), method: 'apple-vision' };
  } finally {
    fs.rmSync(scriptFile, { force: true });
  }
}

function segmentFramesWithPython(rgbDir, maskDir, qualityLevel = 1) {
  const res = spawnSync('python3', [SEGMENT_PY, rgbDir, maskDir, '--quality', String(Number(qualityLevel))], {
    encoding: 'utf8',
    timeout: 1800000,
    maxBuffer: 8 * 1024 * 1024,
  });
  if (res.error || res.status !== 0) {
    throw new Error(`Erro na segmentação de pessoa: ${res.stderr?.trim() || res.error?.message}`);
  }
  const lines = (res.stdout || '').trim().split('\n');
  return JSON.parse(lines[lines.length - 1] || '{}');
}

function segmentFrames(rgbDir, maskDir, qualityLevel = 1) {
  if (process.platform === 'darwin') return segmentFramesWithAppleVision(rgbDir, maskDir, qualityLevel);
  return segmentFramesWithPython(rgbDir, maskDir, qualityLevel);
}

export function generatePersonCutout(inputVideo, outputPackedMp4, opts = {}) {
  if (!fs.existsSync(inputVideo)) {
    throw new Error(`Vídeo não encontrado: ${inputVideo}`);
  }
  const meta = probeDimensions(inputVideo);
  const fps = Number(opts.fps ?? 30);
  const targetWidth = Number(opts.width ?? 540);
  const quality = Number(opts.quality ?? 1); // 0=accurate, 1=balanced, 2=fast
  const start = opts.start != null ? Number(opts.start) : null;
  const duration = opts.duration != null ? Number(opts.duration) : null;

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-cutout-'));
  const rgbDir = path.join(tmpRoot, 'rgb');
  const maskDir = path.join(tmpRoot, 'mask');
  fs.mkdirSync(rgbDir, { recursive: true });
  fs.mkdirSync(maskDir, { recursive: true });

  try {
    // 1. Extrai frames RGB normalizados
    const ffIn = [];
    if (start != null && Number.isFinite(start)) ffIn.push('-ss', String(start));
    ffIn.push('-i', inputVideo);
    if (duration != null && Number.isFinite(duration)) ffIn.push('-t', String(duration));

    const ex = spawnSync(
      'ffmpeg',
      [
        '-y', '-hide_banner', '-loglevel', 'error',
        ...ffIn,
        '-vf', `fps=${fps},scale=${targetWidth}:-2:flags=lanczos`,
        '-q:v', '2',
        path.join(rgbDir, 'f_%05d.jpg'),
      ],
      { encoding: 'utf8' }
    );
    if (ex.error || ex.status !== 0) {
      throw new Error(`Falha ao extrair frames: ${ex.stderr?.trim()}`);
    }

    // 2. Gera máscaras de segmentação em lote
    const segStats = segmentFrames(rgbDir, maskDir, quality);
    if (!segStats.segmented) {
      throw new Error('Nenhuma pessoa detectada nos quadros para recorte automático.');
    }

    // 3. Empacota RGB (esquerda) + Alpha Mask (direita) em H.264 GOP 15
    fs.mkdirSync(path.dirname(outputPackedMp4), { recursive: true });
    const pack = spawnSync(
      'ffmpeg',
      [
        '-y', '-hide_banner', '-loglevel', 'error',
        '-framerate', String(fps), '-i', path.join(rgbDir, 'f_%05d.jpg'),
        '-framerate', String(fps), '-i', path.join(maskDir, 'f_%05d.png'),
        '-filter_complex', '[1:v][0:v]scale2ref[m][v];[v][m]hstack=inputs=2,format=yuv420p',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
        '-g', '15', '-keyint_min', '15', '-sc_threshold', '0',
        '-movflags', '+faststart',
        outputPackedMp4,
      ],
      { encoding: 'utf8' }
    );
    if (pack.error || pack.status !== 0) {
      throw new Error(`Falha ao empacotar vídeo packed RGB+Alpha: ${pack.stderr?.trim()}`);
    }

    const outMeta = probeDimensions(outputPackedMp4);
    let cleanBg = null;
    if (opts.cleanBgPath) {
      const rgbFiles = fs.readdirSync(rgbDir).filter((f) => /^f_\d+\.jpg$/i.test(f)).sort();
      const pick = rgbFiles[Math.min(4, Math.max(0, rgbFiles.length - 1))];
      if (pick) {
        const maskFile = pick.replace(/\.jpg$/i, '.png');
        const maskAbs = path.join(maskDir, maskFile);
        if (fs.existsSync(maskAbs)) {
          cleanBg = generateCleanPlate(path.join(rgbDir, pick), maskAbs, opts.cleanBgPath);
        }
      }
    }
    return {
      ok: true,
      outputPath: outputPackedMp4,
      cleanBg,
      frames: segStats.segmented,
      method: segStats.method,
      fps,
      width: outMeta.width,
      height: outMeta.height,
      duration: Math.round(outMeta.duration * 100) / 100,
      alphaFormat: 'packed',
      sourceDuration: meta.duration,
    };
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

export function cutoutProjectRecording(projectDir, opts = {}) {
  const videoJsonPath = path.join(projectDir, 'video.json');
  if (!fs.existsSync(videoJsonPath)) {
    throw new Error(`video.json não encontrado em ${projectDir}`);
  }
  const c = JSON.parse(fs.readFileSync(videoJsonPath, 'utf8'));
  if (!c.recording) throw new Error('Projeto sem gravação em video.json.');
  const recPath = path.join(projectDir, c.recording);
  const outRel = opts.outputRel || 'assets/cutout-packed.mp4';
  const outAbs = path.join(projectDir, outRel);
  const cleanBgRel = opts.cleanBgRel || 'assets/clean-bg.png';
  const cleanBgAbs = path.join(projectDir, cleanBgRel);

  const res = generatePersonCutout(recPath, outAbs, { ...opts, cleanBgPath: cleanBgAbs });
  c.cutout = outRel;
  if (res.cleanBg?.ok) c.cleanBg = cleanBgRel;
  fs.writeFileSync(videoJsonPath, JSON.stringify(c, null, 2) + '\n');
  return { ...res, relativePath: outRel, cleanBgRelativePath: res.cleanBg?.ok ? cleanBgRel : null };
}
