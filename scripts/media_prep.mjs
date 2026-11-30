// Preparação determinística de vídeos de apoio (b-roll, cards 3D e recortes)
// com GOP curto (-g 15) e taxa fixa, evitando quadros congelados no render headless.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const slugify = (name) =>
  String(name || 'media')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'media';

export function probeVideoMeta(videoPath) {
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
  if (!v) throw new Error(`Arquivo sem trilha de vídeo: ${videoPath}`);
  const [num, den] = String(v.r_frame_rate || '30/1').split('/').map(Number);
  const fps = den ? num / den : Number(num) || 30;
  return {
    codec: v.codec_name,
    width: Number(v.width),
    height: Number(v.height),
    fps: Math.round(fps * 100) / 100,
    duration: Number(data.format?.duration ?? v.duration ?? 0),
    hasAudio: (data.streams ?? []).some((s) => s.codec_type === 'audio'),
  };
}

export function measureMaxKeyframeGap(videoPath, maxReadSeconds = 12) {
  const res = spawnSync(
    'ffprobe',
    [
      '-v', 'error',
      '-read_intervals', `%+${maxReadSeconds}`,
      '-select_streams', 'v:0',
      '-skip_frame', 'nokey',
      '-show_entries', 'frame=pts_time',
      '-of', 'csv=p=0',
      videoPath,
    ],
    { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }
  );
  if (res.error || res.status !== 0) return null;
  const times = res.stdout
    .split(/\r?\n/)
    .map((line) => Number(line.trim().split(',')[0]))
    .filter(Number.isFinite);
  if (times.length < 2) return times.length === 1 ? maxReadSeconds : null;
  let maxGap = 0;
  for (let i = 1; i < times.length; i++) {
    const gap = times[i] - times[i - 1];
    if (gap > maxGap) maxGap = gap;
  }
  return Math.round(maxGap * 1000) / 1000;
}

export function normalizeVideoForRender(inputPath, outputPath, opts = {}) {
  const fps = Number(opts.fps ?? 30);
  const gop = Number(opts.gop ?? 15);
  const crf = Number(opts.crf ?? 19);
  const keepAudio = Boolean(opts.keepAudio);
  const maxWidth = opts.maxWidth ? Number(opts.maxWidth) : null;

  if (!fs.existsSync(inputPath)) {
    throw new Error(`Vídeo de entrada não encontrado: ${inputPath}`);
  }
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const vfParts = [`fps=${fps}`];
  if (maxWidth && Number.isFinite(maxWidth)) {
    vfParts.push(`scale='min(${maxWidth},iw)':-2`);
  }
  vfParts.push('format=yuv420p');

  const args = [
    '-y',
    '-hide_banner',
    '-loglevel', 'error',
    '-i', inputPath,
    '-map', '0:v:0',
    ...(keepAudio ? ['-map', '0:a?'] : ['-an']),
    '-vf', vfParts.join(','),
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', String(crf),
    '-g', String(gop),
    '-keyint_min', String(gop),
    '-sc_threshold', '0',
    '-pix_fmt', 'yuv420p',
    ...(keepAudio ? ['-c:a', 'aac', '-b:a', '192k'] : []),
    '-movflags', '+faststart',
    outputPath,
  ];

  const res = spawnSync('ffmpeg', args, { encoding: 'utf8' });
  if (res.error || res.status !== 0) {
    throw new Error(`Erro ao normalizar vídeo com FFmpeg: ${res.stderr?.trim() || 'falha desconhecida'}`);
  }

  const meta = probeVideoMeta(outputPath);
  const maxKeyframeGapSec = measureMaxKeyframeGap(outputPath);
  return {
    outputPath,
    fps: meta.fps,
    width: meta.width,
    height: meta.height,
    duration: Math.round(meta.duration * 100) / 100,
    gop,
    maxKeyframeGapSec,
  };
}

export function prepProjectMedia(projectDir, sourcePath, opts = {}) {
  const resolved = path.resolve(sourcePath);
  const baseName = slugify(opts.name || path.basename(resolved, path.extname(resolved)));
  const subDir = opts.subdir || 'broll';
  const relPath = path.posix.join('assets', subDir, `${baseName}.mp4`);
  const outPath = path.join(projectDir, relPath);
  const result = normalizeVideoForRender(resolved, outPath, {
    fps: opts.fps ?? 30,
    gop: opts.gop ?? 15,
    keepAudio: Boolean(opts.keepAudio),
    maxWidth: opts.maxWidth ?? 1920,
  });
  return { ...result, relativePath: relPath };
}
