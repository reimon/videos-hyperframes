// Motor de clonagem de vídeo de referência e detecção de capacidades do estúdio.
// Permite analisar um vídeo (upload local ou URL via yt-dlp), extrair fala com Whisper,
// gerar miniatura e recriar o vídeo com Avatar HeyGen, Só Voz (HeyGen Voice Clone,
// Voice-to-Voice, Gemini TTS ou áudio gravado) ou Storyboard editável.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { applyBrandToProject } from './brands.mjs';
import { writeDirection } from './direction.mjs';
import { draftScenesForProject } from './draft_scenes.mjs';
import { build, groupWords } from './layout.mjs';
import { recordBuildState } from './sync_studio.mjs';
import { estimateCaptionsFromScript } from './create_from_script.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const REF_ID_RE = /^ref-[a-z0-9-]+$/;

const binCache = new Map();
function cmdExists(bin) {
  if (binCache.has(bin)) return binCache.get(bin);
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [bin], { encoding: 'utf8', timeout: 3000 });
  const ok = !r.error && r.status === 0 && Boolean((r.stdout || '').trim());
  binCache.set(bin, ok);
  return ok;
}

export function readConfigEnv(fileNames) {
  const values = {};
  const cfgDir = path.join(os.homedir(), '.config', 'videos-hyperframes');
  for (const name of fileNames) {
    const full = path.join(cfgDir, name);
    if (!fs.existsSync(full)) continue;
    try {
      const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
        const eq = trimmed.indexOf('=');
        const k = trimmed.slice(0, eq).trim();
        const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
        if (k && v && !values[k]) values[k] = v;
      }
    } catch {
      // ignora arquivo ilegível
    }
  }
  return values;
}

export function getStudioCapabilities() {
  const heygenEnv = readConfigEnv(['heygen.env']);
  const geminiEnv = readConfigEnv(['gemini-tts.env', 'gemini.env', 'tts.env']);
  const brollEnv = readConfigEnv(['broll.env', 'pexels.env']);

  const heygenKey = process.env.HEYGEN_API_KEY || heygenEnv.HEYGEN_API_KEY || '';
  const heygenAvatarId = process.env.HEYGEN_AVATAR_ID || heygenEnv.HEYGEN_AVATAR_ID || '';
  const heygenVoiceId = process.env.HEYGEN_VOICE_ID || heygenEnv.HEYGEN_VOICE_ID || '';
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || geminiEnv.GEMINI_API_KEY || geminiEnv.GOOGLE_API_KEY || '';
  const brollKey = process.env.PIXABAY_API_KEY || process.env.PEXELS_API_KEY || brollEnv.PIXABAY_API_KEY || brollEnv.PEXELS_API_KEY || '';

  return {
    heygenConfigured: Boolean(heygenKey),
    heygenAvatarId: heygenAvatarId || null,
    heygenVoiceId: heygenVoiceId || null,
    geminiTtsConfigured: Boolean(geminiKey),
    brollApiConfigured: Boolean(brollKey),
    whisperAvailable: cmdExists('whisper', ['--help']),
    ytDlpAvailable: cmdExists('yt-dlp', ['--version']),
    ffmpegAvailable: cmdExists('ffmpeg', ['-version']),
  };
}

export function slugifyTitle(text, fallback = 'video-clonado') {
  const clean = String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 38);
  return clean && SLUG_RE.test(clean) ? clean : fallback;
}

function makeUniqueSlug(root, baseSlug) {
  const base = slugifyTitle(baseSlug, 'video-clonado');
  let candidate = base;
  let i = 2;
  while (fs.existsSync(path.join(root, 'videos', candidate))) {
    candidate = `${base}-${i++}`;
  }
  return candidate;
}

function probeMedia(filePath) {
  const r = spawnSync('ffprobe', [
    '-v', 'error',
    '-show_format',
    '-show_streams',
    '-of', 'json',
    filePath,
  ], { encoding: 'utf8', timeout: 15000 });
  if (r.error || r.status !== 0) {
    throw new Error(r.stderr?.trim() || 'Não foi possível ler os dados do vídeo com ffprobe.');
  }
  const info = JSON.parse(r.stdout);
  const vStream = (info.streams || []).find((s) => s.codec_type === 'video');
  const aStream = (info.streams || []).find((s) => s.codec_type === 'audio');
  return {
    duration: Number(info.format?.duration || 0),
    width: Number(vStream?.width || 0),
    height: Number(vStream?.height || 0),
    hasVideo: Boolean(vStream),
    hasAudio: Boolean(aStream),
  };
}

function extractThumbnailDataUrl(videoPath, outJpg) {
  const r = spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-ss', '0.5',
    '-i', videoPath,
    '-frames:v', '1',
    '-vf', 'scale=360:-2',
    '-q:v', '5',
    outJpg,
  ], { encoding: 'utf8', timeout: 15000 });
  if (r.status === 0 && fs.existsSync(outJpg)) {
    const b64 = fs.readFileSync(outJpg).toString('base64');
    return `data:image/jpeg;base64,${b64}`;
  }
  return null;
}

function transcribeAudioWithWhisper(audioOrVideoPath, workDir, language = 'auto', model = 'small') {
  fs.mkdirSync(workDir, { recursive: true });
  const wav = path.join(workDir, 'ref-audio.wav');
  const ff = spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', audioOrVideoPath,
    '-vn', '-ac', '1', '-ar', '16000',
    wav,
  ], { encoding: 'utf8', timeout: 60000 });
  if (ff.status !== 0 || !fs.existsSync(wav)) {
    throw new Error('Falha ao extrair áudio do vídeo de referência.');
  }

  const whArgs = [
    wav,
    '--model', model,
    '--word_timestamps', 'True',
    '--output_format', 'json',
    '--output_dir', workDir,
    '--fp16', 'False',
  ];
  if (language && language !== 'auto') {
    whArgs.push('--language', language);
  }
  const wh = spawnSync('whisper', whArgs, { encoding: 'utf8', timeout: 240000 });
  const jsonFile = path.join(workDir, 'ref-audio.json');
  if (wh.status !== 0 || !fs.existsSync(jsonFile)) {
    throw new Error(wh.stderr?.trim() || 'Whisper não conseguiu transcrever o vídeo.');
  }
  const data = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
  return {
    text: String(data.text || '').trim(),
    language: data.language || language || 'pt',
    raw: data,
    wavPath: wav,
  };
}

export function analyzeReferenceVideo(root, { url = '', filePath = '', fileBuffer = null, fileName = 'referencia.mp4', language = 'auto', skipTranscribe = false }) {
  const inboxDir = path.join(root, 'work', 'clone-inbox');
  fs.mkdirSync(inboxDir, { recursive: true });

  const refId = `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const refDir = path.join(inboxDir, refId);
  fs.mkdirSync(refDir, { recursive: true });

  let sourceVideoPath = '';
  let sourceTitle = '';
  let sourceKind = 'upload';

  if (fileBuffer && fileBuffer.length > 0) {
    const ext = path.extname(fileName || '.mp4').toLowerCase() || '.mp4';
    sourceVideoPath = path.join(refDir, `source${ext}`);
    fs.writeFileSync(sourceVideoPath, fileBuffer);
    sourceTitle = path.basename(fileName, ext);
    sourceKind = 'upload';
  } else if (filePath && fs.existsSync(filePath)) {
    const ext = path.extname(filePath).toLowerCase() || '.mp4';
    sourceVideoPath = path.join(refDir, `source${ext}`);
    fs.copyFileSync(filePath, sourceVideoPath);
    sourceTitle = path.basename(filePath, ext);
    sourceKind = 'local';
  } else if (url && /^https?:\/\//i.test(url.trim())) {
    sourceKind = 'url';
    const dlScript = path.join(root, 'scripts', 'download_reference.py');
    const dl = spawnSync('python3', [dlScript, url.trim(), '--dir', refDir, '--slug', 'source'], {
      cwd: root,
      encoding: 'utf8',
      timeout: 180000,
    });
    if (dl.status !== 0) {
      throw new Error(dl.stderr?.trim() || dl.stdout?.trim() || 'Não foi possível baixar o vídeo deste link. Tente baixar o arquivo e enviar diretamente.');
    }
    const mp4 = fs.readdirSync(refDir).find((f) => /\.(mp4|mov|webm|mkv)$/i.test(f));
    if (!mp4) throw new Error('O download terminou sem gerar um arquivo de vídeo.');
    sourceVideoPath = path.join(refDir, mp4);
    const infoJson = fs.readdirSync(refDir).find((f) => f.endsWith('.info.json'));
    if (infoJson) {
      try {
        const meta = JSON.parse(fs.readFileSync(path.join(refDir, infoJson), 'utf8'));
        sourceTitle = meta.title || meta.fulltitle || '';
      } catch {}
    }
    if (!sourceTitle) sourceTitle = 'video-clonado';
  } else {
    throw new Error('Envie um arquivo de vídeo ou cole um link válido (Instagram, TikTok, YouTube).');
  }

  const probe = probeMedia(sourceVideoPath);
  if (!probe.hasVideo && !probe.hasAudio) {
    throw new Error('O arquivo enviado não contém vídeo nem áudio válido.');
  }

  const thumb = probe.hasVideo
    ? extractThumbnailDataUrl(sourceVideoPath, path.join(refDir, 'thumb.jpg'))
    : null;

  let transcript = '';
  let detectedLang = language;
  let whisperWarning = null;

  if (!skipTranscribe && probe.hasAudio) {
    try {
      const tr = transcribeAudioWithWhisper(sourceVideoPath, refDir, language);
      transcript = tr.text;
      detectedLang = tr.language;
    } catch (err) {
      whisperWarning = err.message;
    }
  }

  const words = transcript ? transcript.split(/\s+/).filter(Boolean) : [];
  const suggestedSlug = makeUniqueSlug(root, sourceTitle || words.slice(0, 4).join('-') || 'video-clonado');
  const estimatedScenes = Math.max(2, Math.min(12, Math.round(Math.max(6, probe.duration) / 5.5)));

  const meta = {
    refId,
    sourceKind,
    sourceUrl: url ? url.trim() : null,
    title: sourceTitle || suggestedSlug,
    suggestedSlug,
    duration: Number(probe.duration.toFixed(2)),
    width: probe.width,
    height: probe.height,
    hasAudio: probe.hasAudio,
    language: detectedLang,
    transcript,
    wordCount: words.length,
    estimatedScenes,
    videoPath: sourceVideoPath,
    analyzedAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(refDir, 'analysis.json'), JSON.stringify(meta, null, 2) + '\n');

  return {
    ok: true,
    ...meta,
    thumbnail: thumb,
    whisperWarning,
  };
}

async function generateHeyGenVoiceAudio({ text, voiceId, apiKey, outPath, speed = 1.0 }) {
  const payload = {
    model: 'heygen-voice-1',
    voice_id: voiceId,
    text,
    speed: Math.max(0.75, Math.min(1.25, Number(speed || 1.0))),
  };
  const res = await fetch('https://api.heygen.com/v3/models/audio/tts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Key': apiKey,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(180000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const msg = body?.error?.message || body?.message || `HeyGen Voice HTTP ${res.status}`;
    throw new Error(`Falha no HeyGen Voice TTS: ${msg}`);
  }
  const data = body.data || body;
  if (data.audio_url) {
    const dl = await fetch(data.audio_url, { signal: AbortSignal.timeout(60000) });
    if (!dl.ok) throw new Error('Falha ao baixar áudio gerado pelo HeyGen.');
    const arr = Buffer.from(await dl.arrayBuffer());
    fs.writeFileSync(outPath, arr);
    return outPath;
  }
  if (data.audio_base64 || data.audio) {
    const buf = Buffer.from(data.audio_base64 || data.audio, 'base64');
    fs.writeFileSync(outPath, buf);
    return outPath;
  }
  throw new Error('Resposta inesperada da API HeyGen Voice TTS.');
}

async function convertAudioToHeyGenVoice({ refAudioPath, voiceId, apiKey, outPath }) {
  const audioBuf = fs.readFileSync(refAudioPath);
  if (audioBuf.length > 16 * 1024 * 1024) {
    throw new Error('O áudio de referência excede 16 MB para conversão direta de voz.');
  }
  const payload = {
    voice_id: voiceId,
    model_id: 'heygen-voice-sts-0',
    remove_background_noise: true,
    audio: {
      type: 'base64',
      media_type: 'audio/wav',
      data: audioBuf.toString('base64'),
    },
  };
  const res = await fetch('https://api.heygen.com/v3/models/audio/sts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Key': apiKey,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(180000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const msg = body?.error?.message || body?.message || `HeyGen Voice Convert HTTP ${res.status}`;
    throw new Error(`Falha na conversão de voz HeyGen: ${msg}`);
  }
  const audioUrl = body?.data?.audio_url;
  if (!audioUrl) throw new Error('HeyGen não retornou audio_url na conversão de voz.');
  const dl = await fetch(audioUrl, { signal: AbortSignal.timeout(60000) });
  if (!dl.ok) throw new Error('Falha ao baixar áudio convertido pelo HeyGen.');
  fs.writeFileSync(outPath, Buffer.from(await dl.arrayBuffer()));
  return outPath;
}

function buildFacelessProjectFromAudio(root, { slug, audioPath, scriptText, brand, refMeta, visualStyle = 'faceless', log = console.log }) {
  const dest = path.join(root, 'videos', slug);
  if (fs.existsSync(dest)) {
    throw new Error(`O projeto "${slug}" já existe. Escolha outro nome.`);
  }
  const probe = probeMedia(audioPath);
  const duration = Math.max(4, Number(probe.duration || 10));

  fs.cpSync(path.join(root, 'template'), dest, {
    recursive: true,
    filter: (p) => !p.split(path.sep).some((x) => ['.hyperframes', 'work', 'exports'].includes(x)),
  });
  for (const d of ['work', 'exports', 'assets']) fs.mkdirSync(path.join(dest, d), { recursive: true });

  // Cria vídeo base neutro com o áudio real da voz (sem câmera / faceless)
  const bgColor = brand === '7mova' ? '0x111520' : brand === 'reconecta50' ? '0x1a1714' : '0x171b1a';
  const baseVideo = path.join(dest, 'assets', 'gravacao.mp4');
  log('Empacotando áudio da narração na base visual (45%)...');
  const ff = spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', `color=c=${bgColor}:s=1080x1920:r=30:d=${duration}`,
    '-i', audioPath,
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-g', '30', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-shortest',
    baseVideo,
  ], { encoding: 'utf8', timeout: 120000 });
  if (ff.status !== 0) {
    fs.rmSync(dest, { recursive: true, force: true });
    throw new Error(`Falha ao montar vídeo base sem rosto: ${ff.stderr}`);
  }

  // Gera legendas sincronizadas via Whisper no áudio gerado (ou fallback estimado)
  let captions = [];
  log('Sincronizando legendas com a voz (65%)...');
  try {
    const tr = transcribeAudioWithWhisper(audioPath, path.join(dest, 'work'), 'Portuguese', 'small');
    fs.writeFileSync(path.join(dest, 'transcricao-original.json'), JSON.stringify(tr.raw, null, 2) + '\n');
    captions = groupWords(tr.raw, duration);
  } catch {
    captions = estimateCaptionsFromScript(scriptText).captions;
  }

  const videoJsonPath = path.join(dest, 'video.json');
  const c = JSON.parse(fs.readFileSync(videoJsonPath, 'utf8'));
  c.name = slug;
  c.duration = Number(duration.toFixed(3));
  c.recording = 'assets/gravacao.mp4';
  c.audio = null;
  c.composition = 'scenes';
  c.demo = false;
  c.faceless = true;
  c.blocks = [];
  c.captions = captions;
  c.layout = { topHeight: 1080, fit: 'contain', objectPosition: '50% 50%' };
  c.captionStyle = { variant: 'clean', maxWords: 3, maxChars: 24, fontSize: 52, pause: 0.3, keywords: [] };
  fs.writeFileSync(videoJsonPath, JSON.stringify(c, null, 2) + '\n');

  fs.writeFileSync(path.join(dest, 'legendas.json'), JSON.stringify({ reviewed: false, language: 'pt-BR', captions }, null, 2) + '\n');
  fs.writeFileSync(path.join(dest, 'transcricao.txt'), scriptText + '\n');
  fs.writeFileSync(path.join(dest, 'roteiro-para-gravar.txt'), scriptText + '\n');
  fs.writeFileSync(path.join(dest, 'plano.json'), JSON.stringify({
    status: 'rascunho',
    approved: false,
    duration: c.duration,
    mode: 'clone-voice',
    visualStyle,
  }, null, 2) + '\n');
  if (refMeta) {
    fs.writeFileSync(path.join(dest, 'referencia.json'), JSON.stringify(refMeta, null, 2) + '\n');
  }

  const metaPath = path.join(dest, 'meta.json');
  if (fs.existsSync(metaPath)) {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    meta.name = slug;
    meta.id = `video-${slug}`;
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n');
  }

  if (brand) applyBrandToProject(root, dest, brand);
  log('Gerando cenas animadas e direção visual (82%)...');
  writeDirection(dest);
  const draft = draftScenesForProject(dest);

  // Para modo sem aparecer, substitui cenas que pressupõem câmera cheia por statement/hook
  const updated = JSON.parse(fs.readFileSync(videoJsonPath, 'utf8'));
  updated.scenes = (updated.scenes || []).map((sc) => {
    if (sc.type === 'person-kinetic') {
      return {
        type: 'statement',
        start: sc.start,
        end: sc.end,
        eyebrow: sc.eyebrow || 'DESTAQUE',
        text: (sc.lines || []).map((l) => l.text).join(' ').trim() || 'Ideia principal.',
        at: sc.lines?.[0]?.at ?? Number((sc.start + 0.25).toFixed(2)),
      };
    }
    return sc;
  });
  fs.writeFileSync(videoJsonPath, JSON.stringify(updated, null, 2) + '\n');

  build(dest);
  recordBuildState(dest);
  log('Projeto clonado pronto no estúdio (100%)');

  return {
    ok: true,
    slug,
    mode: 'voice',
    duration: c.duration,
    sceneCount: draft.sceneCount,
  };
}

export async function createClonedProject(root, opts = {}, log = console.log) {
  const {
    slug: rawSlug,
    refId = '',
    scriptText: rawScript = '',
    mode = 'storyboard', // 'avatar' | 'voice-heygen' | 'voice-convert' | 'voice-gemini' | 'voice-upload' | 'storyboard'
    brand = 'kaiketsu',
    visualStyle = 'split', // 'split' | 'studio3d' | 'full' | 'faceless'
    voice = 'Charon',
    avatarId = '',
    voiceId = '',
    speed = 1.0,
    uploadedAudioPath = '',
  } = opts;

  const slug = makeUniqueSlug(root, rawSlug || 'video-clonado');
  const scriptText = String(rawScript || '').trim();
  if (!scriptText && mode !== 'voice-convert' && mode !== 'voice-upload') {
    throw new Error('O roteiro não pode estar vazio.');
  }

  let refMeta = null;
  if (refId && REF_ID_RE.test(refId)) {
    const analysisPath = path.join(root, 'work', 'clone-inbox', refId, 'analysis.json');
    if (fs.existsSync(analysisPath)) {
      refMeta = JSON.parse(fs.readFileSync(analysisPath, 'utf8'));
    }
  }

  const heygenEnv = readConfigEnv(['heygen.env']);
  const heygenKey = process.env.HEYGEN_API_KEY || heygenEnv.HEYGEN_API_KEY || '';
  const resolvedAvatarId = avatarId || process.env.HEYGEN_AVATAR_ID || heygenEnv.HEYGEN_AVATAR_ID || '';
  const resolvedVoiceId = voiceId || process.env.HEYGEN_VOICE_ID || heygenEnv.HEYGEN_VOICE_ID || '';

  const workTmp = path.join(root, 'work', 'clone-jobs', `${slug}-${Date.now()}`);
  fs.mkdirSync(workTmp, { recursive: true });

  try {
    if (mode === 'avatar') {
      if (!heygenKey) {
        throw new Error('Chave do HeyGen não configurada em ~/.config/videos-hyperframes/heygen.env.');
      }
      log('Enviando roteiro para gerar seu avatar no HeyGen (15%)...');
      const outMp4 = path.join(workTmp, `avatar-${slug}.mp4`);
      const pyArgs = [
        path.join(root, 'scripts', 'generate_avatar.py'),
        '--text', scriptText,
        '--output', outMp4,
        '--orientation', 'portrait',
        '--no-segment',
      ];
      if (resolvedAvatarId) pyArgs.push('--avatar-id', resolvedAvatarId);
      const av = spawnSync('python3', pyArgs, { cwd: root, encoding: 'utf8', timeout: 600000 });
      if (av.status !== 0 || !fs.existsSync(outMp4)) {
        throw new Error(av.stderr?.trim() || av.stdout?.trim() || 'Falha ao gerar vídeo do avatar no HeyGen.');
      }

      log('Importando vídeo do avatar e calibrando enquadramento (55%)...');
      const newRes = spawnSync(
        process.execPath,
        [path.join(root, 'scripts', 'studio.mjs'), 'new', slug, outMp4, ...(brand ? ['--brand', brand] : [])],
        { cwd: root, encoding: 'utf8', timeout: 180000 }
      );
      if (newRes.status !== 0) {
        throw new Error(newRes.stderr?.trim() || newRes.stdout?.trim() || 'Falha ao importar vídeo do avatar.');
      }
      const dest = path.join(root, 'videos', slug);
      fs.writeFileSync(path.join(dest, 'roteiro-para-gravar.txt'), scriptText + '\n');
      if (refMeta) fs.writeFileSync(path.join(dest, 'referencia.json'), JSON.stringify(refMeta, null, 2) + '\n');

      log('Transcrevendo fala do avatar para sincronizar legendas (75%)...');
      const trRes = spawnSync(process.execPath, [path.join(root, 'scripts', 'studio.mjs'), 'transcribe', slug], {
        cwd: root,
        encoding: 'utf8',
        timeout: 240000,
      });
      if (trRes.status === 0) {
        log('Montando cenas animadas a partir do roteiro (88%)...');
        spawnSync(process.execPath, [path.join(root, 'scripts', 'studio.mjs'), 'draft-scenes', slug], {
          cwd: root,
          encoding: 'utf8',
          timeout: 60000,
        });
        if (visualStyle === 'full') {
          const vj = path.join(dest, 'video.json');
          const c = JSON.parse(fs.readFileSync(vj, 'utf8'));
          c.scenes = (c.scenes || []).map((sc, idx) => (idx === 0 ? {
            type: 'person-kinetic',
            start: sc.start,
            end: sc.end,
            eyebrow: sc.eyebrow || 'ABERTURA',
            lines: sc.lines || [{ text: sc.text || 'Destaque', at: Number((sc.start + 0.25).toFixed(2)), accent: true }],
          } : sc));
          fs.writeFileSync(vj, JSON.stringify(c, null, 2) + '\n');
        }
        build(dest);
        recordBuildState(dest);
      }
      log('Vídeo com seu avatar concluído (100%)');
      return { ok: true, slug, mode: 'avatar' };
    }

    if (mode === 'voice-heygen') {
      if (!heygenKey || !resolvedVoiceId) {
        throw new Error('Configure HEYGEN_API_KEY e HEYGEN_VOICE_ID em ~/.config/videos-hyperframes/heygen.env.');
      }
      log('Gerando narração com sua voz clonada no HeyGen (20%)...');
      const voiceFile = path.join(workTmp, 'heygen-voice.wav');
      await generateHeyGenVoiceAudio({
        text: scriptText,
        voiceId: resolvedVoiceId,
        apiKey: heygenKey,
        outPath: voiceFile,
        speed,
      });
      return buildFacelessProjectFromAudio(root, { slug, audioPath: voiceFile, scriptText, brand, refMeta, visualStyle: 'faceless', log });
    }

    if (mode === 'voice-convert') {
      if (!heygenKey || !resolvedVoiceId) {
        throw new Error('Configure HEYGEN_API_KEY e HEYGEN_VOICE_ID em ~/.config/videos-hyperframes/heygen.env.');
      }
      const refAudio = refMeta?.videoPath ? path.join(path.dirname(refMeta.videoPath), 'ref-audio.wav') : '';
      if (!refAudio || !fs.existsSync(refAudio)) {
        throw new Error('Áudio do vídeo de referência não encontrado. Analise o vídeo novamente antes de converter a voz.');
      }
      log('Convertendo o áudio original para a sua voz no HeyGen (25%)...');
      const converted = path.join(workTmp, 'converted-voice.wav');
      await convertAudioToHeyGenVoice({
        refAudioPath: refAudio,
        voiceId: resolvedVoiceId,
        apiKey: heygenKey,
        outPath: converted,
      });
      return buildFacelessProjectFromAudio(root, {
        slug,
        audioPath: converted,
        scriptText: scriptText || refMeta.transcript || 'Narração convertida.',
        brand,
        refMeta,
        visualStyle: 'faceless',
        log,
      });
    }

    if (mode === 'voice-gemini') {
      log(`Gerando narração em português com voz ${voice} (Gemini TTS) (20%)...`);
      const textFile = path.join(workTmp, 'script.txt');
      fs.writeFileSync(textFile, scriptText + '\n');
      const outDir = path.join(workTmp, 'gemini-out');
      const tts = spawnSync(process.execPath, [
        path.join(root, 'scripts', 'gemini-tts.mjs'),
        '--project', slug,
        '--text', textFile,
        '--voice', voice,
        '--out', outDir,
        '--paragraphs', '30',
      ], { cwd: root, encoding: 'utf8', timeout: 180000 });
      if (tts.status !== 0) {
        throw new Error(tts.stderr?.trim() || tts.stdout?.trim() || 'Falha no Gemini TTS. Verifique ~/.config/videos-hyperframes/gemini-tts.env.');
      }
      const ttsJson = JSON.parse(tts.stdout);
      const wavFile = ttsJson?.voices?.[0]?.file;
      if (!wavFile || !fs.existsSync(wavFile)) {
        throw new Error('Gemini TTS não retornou arquivo de áudio válido.');
      }
      return buildFacelessProjectFromAudio(root, { slug, audioPath: wavFile, scriptText, brand, refMeta, visualStyle: 'faceless', log });
    }

    if (mode === 'voice-upload') {
      if (!uploadedAudioPath || !fs.existsSync(uploadedAudioPath)) {
        throw new Error('Envie ou grave seu áudio de voz antes de criar o vídeo.');
      }
      log('Processando sua gravação de voz (25%)...');
      return buildFacelessProjectFromAudio(root, {
        slug,
        audioPath: uploadedAudioPath,
        scriptText: scriptText || 'Narração própria.',
        brand,
        refMeta,
        visualStyle: 'faceless',
        log,
      });
    }

    // Modo padrão: storyboard instantâneo (sem gastar créditos)
    log('Montando storyboard editável com cenas e legendas do vídeo de referência (30%)...');
    const dest = path.join(root, 'videos', slug);
    fs.cpSync(path.join(root, 'template'), dest, {
      recursive: true,
      filter: (p) => !p.split(path.sep).some((x) => ['.hyperframes', 'work', 'exports'].includes(x)),
    });
    for (const d of ['work', 'exports', 'assets']) fs.mkdirSync(path.join(dest, d), { recursive: true });

    const { captions, duration } = estimateCaptionsFromScript(scriptText);
    const placeholderVid = path.join(dest, 'assets', 'gravacao.mp4');
    const gen = spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', `color=c=0x171b1a:s=1080x840:r=30:d=${duration}`,
      '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-g', '30', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k', '-shortest', placeholderVid,
    ], { encoding: 'utf8' });
    if (gen.status !== 0) {
      fs.rmSync(dest, { recursive: true, force: true });
      throw new Error(`Falha ao gerar base de storyboard: ${gen.stderr}`);
    }

    const videoJsonPath = path.join(dest, 'video.json');
    const c = JSON.parse(fs.readFileSync(videoJsonPath, 'utf8'));
    c.name = slug;
    c.duration = duration;
    c.recording = 'assets/gravacao.mp4';
    c.audio = null;
    c.composition = 'scenes';
    c.demo = false;
    c.blocks = [];
    c.captions = captions;
    c.layout = { topHeight: 1080, fit: 'contain', objectPosition: '50% 50%' };
    fs.writeFileSync(videoJsonPath, JSON.stringify(c, null, 2) + '\n');

    fs.writeFileSync(path.join(dest, 'legendas.json'), JSON.stringify({ reviewed: false, language: 'pt-BR', captions }, null, 2) + '\n');
    fs.writeFileSync(path.join(dest, 'transcricao.txt'), scriptText + '\n');
    fs.writeFileSync(path.join(dest, 'roteiro-para-gravar.txt'), scriptText + '\n');
    fs.writeFileSync(path.join(dest, 'plano.json'), JSON.stringify({ status: 'rascunho', approved: false, duration, mode: 'clone-storyboard' }, null, 2) + '\n');
    if (refMeta) fs.writeFileSync(path.join(dest, 'referencia.json'), JSON.stringify(refMeta, null, 2) + '\n');

    const metaPath = path.join(dest, 'meta.json');
    if (fs.existsSync(metaPath)) {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      meta.name = slug;
      meta.id = `video-${slug}`;
      fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n');
    }

    if (brand) applyBrandToProject(root, dest, brand);
    log('Gerando direção e cenas variadas (75%)...');
    writeDirection(dest);
    const draft = draftScenesForProject(dest);
    build(dest);
    recordBuildState(dest);
    log('Storyboard clonado pronto no estúdio (100%)');

    return { ok: true, slug, mode: 'storyboard', duration, sceneCount: draft.sceneCount };
  } finally {
    fs.rmSync(workTmp, { recursive: true, force: true });
  }
}

// Modo CLI para execução assíncrona via job_runner (SSE)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2];
  if (cmd === 'run-config') {
    const cfgPath = process.argv[3];
    if (!cfgPath || !fs.existsSync(cfgPath)) {
      console.error('Arquivo de configuração do clone não encontrado.');
      process.exit(1);
    }
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    createClonedProject(ROOT, cfg, (msg) => console.log(msg))
      .then((res) => {
        console.log('CLONE_RESULT=' + JSON.stringify(res));
        fs.rmSync(cfgPath, { force: true });
        if (cfg.uploadedAudioPath && cfg.uploadedAudioPath.includes('clone-inbox')) {
          fs.rmSync(cfg.uploadedAudioPath, { force: true });
        }
      })
      .catch((err) => {
        console.error(err.message || String(err));
        fs.rmSync(cfgPath, { force: true });
        process.exit(1);
      });
  }
}
