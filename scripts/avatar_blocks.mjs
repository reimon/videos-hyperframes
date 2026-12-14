// Gera o avatar bloco a bloco, com qualquer fornecedor, e monta um único MP4.
//
// Fornecedores:
//   heygen   -> scripts/generate_avatar.py (chave em ~/.config/videos-hyperframes/heygen.env)
//   comando  -> qualquer CLI: AVATAR_CMD='meu-cli --texto {texto} --saida {saida} --orientacao {orientacao}'
//               {texto} é o caminho de um .txt com a fala, nunca a fala crua (sem shell, sem injeção).
//   manual   -> você gera fora (site do fornecedor) e coloca <id>.mp4 na pasta indicada.
//
// Um bloco já gerado com o mesmo texto, fornecedor, avatar, voz e orientação vem do cache:
// refazer um bloco não cobra os outros de novo.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

export const FRAME = { portrait: { w: 1080, h: 1920 }, landscape: { w: 1920, h: 1080 } };

function sh(bin, args, opts = {}) {
  const r = spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, ...opts });
  if (r.error) throw r.error;
  return r;
}

export function probeMedia(file) {
  const r = sh('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file]);
  if (r.status !== 0) throw new Error(`Arquivo de vídeo inválido: ${file}\n${r.stderr.trim()}`);
  const j = JSON.parse(r.stdout);
  const v = j.streams.find(s => s.codec_type === 'video');
  const a = j.streams.find(s => s.codec_type === 'audio');
  return { duration: Number(j.format.duration), width: v?.width, height: v?.height, hasVideo: !!v, hasAudio: !!a };
}

export function cacheKey({ provider, avatarId = '', voiceId = '', orientation, falaVoz }) {
  return crypto.createHash('sha256').update([provider, avatarId, voiceId, orientation, falaVoz].join('\u0000')).digest('hex').slice(0, 24);
}

// Palavras por minuto fora de 90 a 220 indicam corte, fala acelerada ou silêncio sobrando.
export function checkClip(block, info) {
  const problems = [];
  if (!info.hasVideo) problems.push('sem vídeo');
  if (!info.hasAudio) problems.push('sem áudio');
  if (!(info.duration > 0.5)) problems.push(`duração inválida (${info.duration})`);
  const words = block.fala.split(/\s+/).filter(Boolean).length;
  const wpm = info.duration > 0 ? words / (info.duration / 60) : 0;
  if (info.duration > 0 && (wpm < 90 || wpm > 220)) problems.push(`ritmo fora do normal: ${Math.round(wpm)} palavras/min`);
  return { words, wpm: Math.round(wpm), problems };
}

function renderTemplate(template, vars) {
  return template.trim().split(/\s+/).map(tok => tok.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)));
}

function generateOne(root, block, cfg, outFile) {
  const { provider, orientation } = cfg;
  if (provider === 'heygen') {
    const args = [path.join(root, 'scripts', 'generate_avatar.py'), '--text', block.falaVoz, '--output', outFile,
      '--orientation', orientation, '--no-segment', '--max-wait', String(cfg.maxWait || 1800)];
    if (cfg.avatarId) args.push('--avatar-id', cfg.avatarId);
    if (cfg.voiceId) args.push('--voice-id', cfg.voiceId);
    const r = sh('python3', args, { cwd: root, timeout: ((cfg.maxWait || 1800) + 300) * 1000 });
    if (r.status !== 0 || !fs.existsSync(outFile)) throw new Error(`HeyGen falhou no bloco ${block.id}: ${(r.stderr || r.stdout).trim().split('\n').slice(-3).join(' ')}`);
    return;
  }
  if (provider === 'comando') {
    const template = cfg.command || process.env.AVATAR_CMD;
    if (!template) throw new Error('Fornecedor "comando" precisa de AVATAR_CMD (ex.: meu-cli --texto {texto} --saida {saida}).');
    if (!template.includes('{saida}') || !template.includes('{texto}')) throw new Error('AVATAR_CMD precisa ter {texto} e {saida}.');
    const textFile = outFile.replace(/\.mp4$/, '.txt');
    fs.writeFileSync(textFile, block.falaVoz + '\n');
    const [bin, ...args] = renderTemplate(template, {
      texto: textFile, saida: outFile, orientacao: orientation, id: block.id,
      avatar: cfg.avatarId || '', voz: cfg.voiceId || '',
    });
    const r = sh(bin, args, { cwd: root, timeout: (cfg.maxWait || 1800) * 1000 });
    if (r.status !== 0 || !fs.existsSync(outFile)) throw new Error(`O comando do avatar falhou no bloco ${block.id}: ${(r.stderr || r.stdout || '').trim().split('\n').slice(-3).join(' ')}`);
    return;
  }
  throw new Error(`Fornecedor desconhecido: ${provider}`);
}

// Pede ou recolhe um clipe por bloco. Devolve [{block, file, info, check}].
export function produceClips(root, blocks, cfg, workDir, log = console.log) {
  const cacheDir = path.join(root, 'work', 'avatar-cache');
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.mkdirSync(workDir, { recursive: true });
  const results = [];
  const faltando = [];
  for (const block of blocks) {
    const key = cacheKey({ ...cfg, falaVoz: block.falaVoz });
    const cached = path.join(cacheDir, `${key}.mp4`);
    if (!fs.existsSync(cached)) {
      if (cfg.provider === 'manual') {
        const dropped = path.join(workDir, 'manual', `${block.id}.mp4`);
        if (!fs.existsSync(dropped)) { faltando.push(block); continue; }
        fs.copyFileSync(dropped, cached);
      } else {
        log(`Gerando ${block.id} (${block.bloco || block.tempo})...`);
        const tmp = path.join(cacheDir, `${key}.tmp.mp4`);
        fs.rmSync(tmp, { force: true });
        generateOne(root, block, cfg, tmp);
        fs.renameSync(tmp, cached);
      }
    } else log(`${block.id}: do cache.`);
    const info = probeMedia(cached);
    results.push({ block, key, file: cached, info, check: checkClip(block, info) });
  }
  if (faltando.length) {
    const dir = path.join(workDir, 'manual');
    fs.mkdirSync(dir, { recursive: true });
    for (const b of faltando) fs.writeFileSync(path.join(dir, `${b.id}.txt`), b.falaVoz + '\n');
    const lista = faltando.map(b => `  ${b.id}.mp4  <- fala em ${b.id}.txt`).join('\n');
    const err = new Error(`Faltam ${faltando.length} clipe(s) do avatar. Gere no sistema escolhido e salve em ${dir}:\n${lista}`);
    err.code = 'AVATAR_MANUAL_PENDENTE';
    throw err;
  }
  return results;
}

// Padroniza tamanho, fps e áudio e junta os blocos, com uma pausa curta entre eles.
// Devolve a duração e o início/fim de cada bloco no vídeo final.
export function concatClips(clips, orientation, outFile, { gap = 0.2, fps = 30 } = {}) {
  const { w, h } = FRAME[orientation];
  const args = ['-y', '-hide_banner', '-loglevel', 'error'];
  clips.forEach(c => args.push('-i', c.file));
  const parts = [];
  clips.forEach((c, i) => {
    const pad = i < clips.length - 1 ? gap : 0;
    // Áudio e vídeo do bloco cortados na mesma duração: sem isso a diferença se acumula a cada bloco.
    const seg = (c.info.duration + pad).toFixed(3);
    parts.push(`[${i}:v]scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=${fps},format=yuv420p,tpad=stop_mode=clone:stop_duration=${(pad + 1).toFixed(3)},trim=duration=${seg},setpts=PTS-STARTPTS[v${i}]`);
    parts.push(`[${i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=pad_dur=${(pad + 1).toFixed(3)},atrim=duration=${seg},asetpts=PTS-STARTPTS[a${i}]`);
  });
  const ins = clips.map((_, i) => `[v${i}][a${i}]`).join('');
  parts.push(`${ins}concat=n=${clips.length}:v=1:a=1[v][a]`);
  args.push('-filter_complex', parts.join(';'), '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', outFile);
  const r = sh('ffmpeg', args);
  if (r.status !== 0) throw new Error(`Falha ao juntar os blocos: ${r.stderr.trim()}`);
  let t = 0;
  const tempos = clips.map((c, i) => {
    const start = t;
    const end = start + c.info.duration;
    t = end + (i < clips.length - 1 ? gap : 0);
    return { id: c.block.id, bloco: c.block.bloco, start: +start.toFixed(3), end: +end.toFixed(3), clipe: path.basename(c.file) };
  });
  return { duration: probeMedia(outFile).duration, tempos };
}
