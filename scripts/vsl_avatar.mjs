// Roteiro .md -> avatar por bloco -> projeto do estúdio com legendas do roteiro.
// Comandos: vsl-avatar, captions-script e qa-premium (ver studio.mjs e README).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readVslFile, loadPronunciation } from './vsl_md.mjs';
import { produceClips, concatClips } from './avatar_blocks.mjs';
import { scriptWords, detectSilences } from './script_captions.mjs';
import { groupWords } from './layout.mjs';
import { writeDirection } from './direction.mjs';
import { runQa } from './qa_premium.mjs';

function flag(args, name) {
  const i = args.indexOf(name);
  if (i !== -1) return args[i + 1];
  const eq = args.find(a => a.startsWith(`${name}=`));
  return eq ? eq.slice(name.length + 1) : undefined;
}

export function parseVslAvatarArgs(args) {
  const [nome, roteiro] = args;
  if (!nome || !roteiro) throw new Error('Uso: vsl-avatar <nome> <roteiro.md> [--provedor heygen|comando|manual] [--abertura A] [--nome "Nome"] [--resolver resolucoes.json] [--avatar-id ID] [--voice-id ID] [--marca ID] [--pausa 0.2]');
  const resolverFile = flag(args, '--resolver');
  return {
    nome, roteiro: path.resolve(roteiro),
    provider: flag(args, '--provedor') || 'heygen',
    abertura: flag(args, '--abertura') || null,
    apresentador: flag(args, '--nome') || null,
    resolucoes: resolverFile ? JSON.parse(fs.readFileSync(path.resolve(resolverFile), 'utf8')) : {},
    avatarId: flag(args, '--avatar-id') || process.env.AVATAR_ID || '',
    voiceId: flag(args, '--voice-id') || process.env.AVATAR_VOICE_ID || '',
    marca: flag(args, '--marca') || null,
    pausa: Number(flag(args, '--pausa') ?? 0.2),
    orientacao: flag(args, '--orientacao') || null,
  };
}

// Projeto no formato da transcrição do Whisper, para o resto do estúdio funcionar igual.
function toTranscript(words, blocos, tempos) {
  return {
    text: ' ' + blocos.map(b => b.fala).join(' '),
    language: 'pt',
    fonte: 'roteiro',
    segments: blocos.map((b, i) => {
      const t = tempos[i];
      const ws = words.filter(w => w.start >= t.start - 0.001 && w.end <= t.end + 0.001);
      return { id: i, start: t.start, end: t.end, text: ' ' + b.fala, words: ws.map(w => ({ word: ' ' + w.word, start: w.start, end: w.end })) };
    }),
  };
}

export function writeScriptCaptions(dir, { heard = null } = {}) {
  const vslFile = path.join(dir, 'vsl-blocos.json');
  if (!fs.existsSync(vslFile)) throw new Error('Este projeto não veio de um roteiro (falta vsl-blocos.json).');
  const vsl = JSON.parse(fs.readFileSync(vslFile, 'utf8'));
  const silences = {};
  for (const t of vsl.tempos) {
    const clip = path.join(path.dirname(path.dirname(dir)), 'work', 'avatar-cache', t.clipe);
    if (fs.existsSync(clip)) silences[t.id] = detectSilences(clip);
  }
  const { words, report } = scriptWords(vsl.blocos, vsl.tempos, silences, heard);
  const vj = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
  const transcript = toTranscript(words, vsl.blocos, vsl.tempos);
  fs.writeFileSync(path.join(dir, 'transcricao-original.json'), JSON.stringify(transcript, null, 2) + '\n');
  const captions = groupWords(transcript, Number(vj.duration));
  vj.captions = captions;
  fs.writeFileSync(path.join(dir, 'video.json'), JSON.stringify(vj, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'legendas.json'), JSON.stringify({
    reviewed: false, language: 'pt-BR',
    source: 'Texto exato do roteiro; tempos por bloco do avatar, ajustados pelos silêncios do áudio' + (heard ? ' e pela transcrição do Whisper' : '') + '. Revise antes de marcar reviewed.',
    captions,
  }, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'transcricao.txt'), vsl.blocos.map(b => b.fala).join('\n\n') + '\n');
  writeDirection(dir);
  return report;
}

export function whisperWords(dir, model = 'small') {
  const vj = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
  const work = path.join(dir, 'work');
  fs.mkdirSync(work, { recursive: true });
  const wav = path.join(work, 'audio.wav');
  const a = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', path.join(dir, vj.recording), '-vn', '-ac', '1', '-ar', '16000', wav], { stdio: 'inherit' });
  if (a.status !== 0) throw new Error('Falha ao extrair o áudio.');
  const w = spawnSync('whisper', [wav, '--model', model, '--language', 'Portuguese', '--word_timestamps', 'True', '--output_format', 'json', '--output_dir', work, '--fp16', 'False'], { stdio: 'inherit' });
  if (w.error || w.status !== 0) throw new Error('Whisper não rodou. Instale com: pipx install openai-whisper (ou rode sem --whisper).');
  const t = JSON.parse(fs.readFileSync(path.join(work, 'audio.json'), 'utf8'));
  return (t.segments || []).flatMap(s => s.words || []).map(x => ({ word: x.word.trim(), start: x.start, end: x.end }));
}

export function runVslAvatar(root, opts, log = console.log) {
  const dest = path.join(root, 'videos', opts.nome);
  if (fs.existsSync(dest)) throw new Error('Esse projeto já existe. Escolha outro nome para preservar os arquivos.');
  const pronuncia = loadPronunciation(root);
  const vsl = readVslFile(opts.roteiro, { abertura: opts.abertura, nome: opts.apresentador, resolucoes: opts.resolucoes, pronuncia });
  if (vsl.pendentes.length) {
    throw new Error('O roteiro ainda tem pendências. Resolva no .md ou passe --nome e --resolver:\n' +
      vsl.pendentes.map(p => `  - ${p.bloco}: ${p.pendencia}`).join('\n'));
  }
  const orientation = opts.orientacao || vsl.orientation;
  if (orientation === 'landscape') {
    throw new Error(`${vsl.video || 'Este vídeo'} é horizontal (16:9) e o layout do estúdio ainda só monta 1080×1920. Para um rascunho vertical, use --orientacao portrait.`);
  }
  log(`${vsl.title}: ${vsl.blocos.length} blocos, ${orientation}, fornecedor ${opts.provider}${vsl.abertura ? `, abertura ${vsl.abertura}` : ''}.`);
  const workDir = path.join(root, 'work', 'vsl-avatar', opts.nome);
  const cfg = { provider: opts.provider, orientation, avatarId: opts.avatarId, voiceId: opts.voiceId };
  const clips = produceClips(root, vsl.blocos, cfg, workDir, log);
  const alertas = clips.filter(c => c.check.problems.length).map(c => `${c.block.id}: ${c.check.problems.join('; ')}`);
  const avatarMp4 = path.join(workDir, 'avatar.mp4');
  const { duration, tempos } = concatClips(clips, orientation, avatarMp4, { gap: opts.pausa });
  log(`Avatar montado: ${duration.toFixed(2)} s (alvo ${vsl.duracaoAlvo ?? '?'} s).`);

  const newArgs = [path.join(root, 'scripts', 'studio.mjs'), 'new', opts.nome, avatarMp4];
  if (opts.marca) newArgs.push('--brand', opts.marca);
  const r = spawnSync(process.execPath, newArgs, { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) throw new Error('Falha ao criar o projeto a partir do avatar.');

  fs.writeFileSync(path.join(dest, 'vsl-blocos.json'), JSON.stringify({
    video: vsl.video, titulo: vsl.title, origem: vsl.origem, abertura: vsl.abertura,
    orientation, duracaoAlvo: vsl.duracaoAlvo, fornecedor: opts.provider,
    avatarId: opts.avatarId || null, voiceId: opts.voiceId || null,
    blocos: vsl.blocos, tempos,
    clipes: clips.map(c => ({ id: c.block.id, arquivo: path.basename(c.file), duracao: c.info.duration, palavrasPorMinuto: c.check.wpm, problemas: c.check.problems })),
  }, null, 2) + '\n');
  fs.writeFileSync(path.join(dest, 'roteiro-para-gravar.txt'), vsl.blocos.map(b => b.fala).join('\n\n') + '\n');
  const report = writeScriptCaptions(dest);
  return { dest, duration, alertas, report, vsl };
}

export function runQaPremium(root, dir, videoFile) {
  let file = videoFile ? path.resolve(videoFile) : null;
  if (!file) {
    const exp = path.join(dir, 'exports');
    const mp4s = fs.existsSync(exp) ? fs.readdirSync(exp).filter(f => f.endsWith('.mp4')).map(f => path.join(exp, f)) : [];
    file = mp4s.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] || null;
  }
  return runQa({ projectDir: dir, videoFile: file });
}
