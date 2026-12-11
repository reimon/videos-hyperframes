// Criação de projeto sem câmera a partir de roteiro, pauta do Radar, Gemini TTS ou Avatar HeyGen.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { applyBrandToProject } from './brands.mjs';
import { writeDirection } from './direction.mjs';
import { draftScenesForProject } from './draft_scenes.mjs';
import { build } from './layout.mjs';
import { recordBuildState } from './sync_studio.mjs';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const r3 = (n) => Math.round(n * 1000) / 1000;

export function listEditorialSources(root) {
  const scripts = [];
  const rotDir = path.join(root, 'editorial', 'roteiros');
  if (fs.existsSync(rotDir)) {
    for (const proj of fs.readdirSync(rotDir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
      const pDir = path.join(rotDir, proj.name);
      for (const ver of fs.readdirSync(pDir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
        const txtPath = path.join(pDir, ver.name, 'roteiro.txt');
        if (fs.existsSync(txtPath)) {
          const text = fs.readFileSync(txtPath, 'utf8').trim();
          scripts.push({
            id: `${proj.name}/${ver.name}`,
            title: `${proj.name} (${ver.name})`,
            preview: text.slice(0, 140) + (text.length > 140 ? '...' : ''),
            text,
          });
        }
      }
    }
  }

  const radarItems = [];
  const radDir = path.join(root, 'editorial', 'radars');
  if (fs.existsSync(radDir)) {
    const dirs = fs.readdirSync(radDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== 'references')
      .sort((a, b) => b.name.localeCompare(a.name));
    for (const d of dirs) {
      const candFile = path.join(radDir, d.name, 'candidatos.json');
      if (!fs.existsSync(candFile)) continue;
      try {
        const raw = JSON.parse(fs.readFileSync(candFile, 'utf8'));
        const list = Array.isArray(raw) ? raw : (raw.candidates ?? raw.candidatos ?? []);
        for (const c of list) {
          const title = c.title || c.titulo || c.hook || c.tema || c.id || 'Pauta';
          const summary = c.summary || c.resumo || c.gancho_sugerido || c.why || c.url || '';
          const suggestedScript = c.roteiro_sugerido || c.hook || `${title}.\n\n${summary}`.trim();
          radarItems.push({
            radar: d.name,
            id: c.id || title,
            title: String(title),
            category: c.category || c.categoria || c.pillar || '',
            url: c.url || '',
            script: String(suggestedScript),
          });
        }
      } catch {
        // ignora radar malformado
      }
    }
  }

  return { scripts, radarItems: radarItems.slice(0, 30) };
}

export function estimateCaptionsFromScript(scriptText, wpm = 145) {
  const sentences = String(scriptText ?? '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const secPerWord = 60 / wpm;
  let t = 0.35;
  const captions = [];
  for (const sent of sentences) {
    const rawWords = sent.split(/\s+/).filter(Boolean);
    if (!rawWords.length) continue;
    const words = [];
    for (const w of rawWords) {
      // Calibrado para soar como fala natural (~145 palavras por minuto contando as pausas).
      const dur = Math.max(0.18, Math.min(0.6, w.length * 0.035 + secPerWord * 0.45));
      words.push({ word: w, start: r3(t), end: r3(t + dur) });
      t += dur;
    }
    captions.push({ words, end: r3(t) });
    t += 0.25;
  }
  const duration = Math.max(6, r3(t + 0.6));
  return { captions, duration };
}

export function createProjectFromScript(root, { slug, scriptText, brand = 'kaiketsu', mode = 'storyboard', voice = 'Charon' }) {
  const cleanSlug = String(slug ?? '').trim();
  if (!SLUG_RE.test(cleanSlug)) {
    throw new Error('Slug inválido. Use apenas minúsculas, números e hífens.');
  }
  const cleanText = String(scriptText ?? '').trim();
  if (!cleanText) {
    throw new Error('O roteiro não pode estar vazio.');
  }

  const dest = path.join(root, 'videos', cleanSlug);
  if (fs.existsSync(dest)) {
    throw new Error(`O projeto "${cleanSlug}" já existe. Escolha outro nome.`);
  }

  if (mode === 'tts' || mode === 'kokoro') {
    const kokoro = mode === 'kokoro';
    const isKokoroVoice = /^p[fm]_[a-z]+$/.test(String(voice));
    const ttsVoice = kokoro ? (isKokoroVoice ? voice : 'pf_dora') : (isKokoroVoice ? 'Charon' : voice);
    fs.mkdirSync(dest, { recursive: true });
    const textPath = path.join(dest, 'roteiro-para-gravar.txt');
    fs.writeFileSync(textPath, cleanText + '\n');
    const ttsRes = spawnSync(
      process.execPath,
      [path.join(root, 'scripts', kokoro ? 'kokoro-tts.mjs' : 'gemini-tts.mjs'), '--project', cleanSlug, '--text', textPath, '--voice', ttsVoice, '--paragraphs', '20'],
      { cwd: root, encoding: 'utf8', timeout: kokoro ? 600000 : 120000 }
    );
    if (ttsRes.status !== 0) {
      fs.rmSync(dest, { recursive: true, force: true });
      throw new Error(ttsRes.stderr?.trim() || ttsRes.stdout?.trim() || (kokoro ? 'Falha no Kokoro. Rode npm run tts:kokoro:setup.' : 'Falha no Gemini TTS. Configure com npm run tts:configure.'));
    }
    const ttsOut = JSON.parse(ttsRes.stdout);
    const wavPath = ttsOut.voices[0].file;
    const dur = Number(ttsOut.voices[0].durationSeconds);
    const baseVid = path.join(root, 'work', `tts-base-${cleanSlug}-${Date.now()}.mp4`);
    fs.mkdirSync(path.dirname(baseVid), { recursive: true });
    const ff = spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', `color=c=0x171b1a:s=1080x840:r=30:d=${dur}`,
      '-i', wavPath,
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-g', '30',
      '-c:a', 'aac', '-b:a', '192k', '-shortest', baseVid,
    ], { encoding: 'utf8' });
    fs.rmSync(dest, { recursive: true, force: true });
    if (ff.status !== 0) {
      fs.rmSync(baseVid, { force: true });
      throw new Error('Falha ao empacotar áudio TTS em vídeo.');
    }
    // Importa via fluxo padrão para gerar transcrição real ou estimativa
    const newRes = spawnSync(process.execPath, [path.join(root, 'scripts', 'studio.mjs'), 'new', cleanSlug, baseVid, ...(brand ? ['--brand', brand] : [])], { cwd: root, encoding: 'utf8' });
    fs.rmSync(baseVid, { force: true });
    if (newRes.status !== 0) throw new Error(newRes.stderr || newRes.stdout || 'Falha ao criar projeto TTS.');
    fs.writeFileSync(path.join(dest, 'roteiro-para-gravar.txt'), cleanText + '\n');
    return { ok: true, slug: cleanSlug, mode: 'tts', duration: dur };
  }

  if (mode === 'avatar') {
    const tmpOut = path.join(root, 'work', `avatar-${cleanSlug}.mp4`);
    fs.mkdirSync(path.dirname(tmpOut), { recursive: true });
    const avRes = spawnSync('python3', [
      path.join(root, 'scripts', 'generate_avatar.py'),
      '--text', cleanText,
      '--output', tmpOut,
    ], { cwd: root, encoding: 'utf8', timeout: 300000 });
    if (avRes.status !== 0 || !fs.existsSync(tmpOut)) {
      throw new Error(avRes.stderr?.trim() || avRes.stdout?.trim() || 'Falha ao gerar avatar HeyGen. Verifique ~/.config/videos-hyperframes/heygen.env.');
    }
    const newRes = spawnSync(process.execPath, [path.join(root, 'scripts', 'studio.mjs'), 'new', cleanSlug, tmpOut, ...(brand ? ['--brand', brand] : [])], { cwd: root, encoding: 'utf8' });
    fs.rmSync(tmpOut, { force: true });
    if (newRes.status !== 0) throw new Error(newRes.stderr || newRes.stdout || 'Falha ao importar avatar.');
    fs.writeFileSync(path.join(dest, 'roteiro-para-gravar.txt'), cleanText + '\n');
    return { ok: true, slug: cleanSlug, mode: 'avatar' };
  }

  // Modo padrão: 'storyboard' instantâneo (sem câmera, pronto para editar cenas e pré-visualizar)
  fs.cpSync(path.join(root, 'template'), dest, {
    recursive: true,
    filter: (p) => !p.split(path.sep).some((x) => ['.hyperframes', 'work', 'exports'].includes(x)),
  });
  for (const d of ['work', 'exports', 'assets']) fs.mkdirSync(path.join(dest, d), { recursive: true });

  const { captions, duration } = estimateCaptionsFromScript(cleanText);
  const placeholderVid = path.join(dest, 'assets', 'gravacao.mp4');
  const gen = spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', `color=c=0x171b1a:s=1080x840:r=30:d=${duration}`,
    '-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo`,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-g', '30', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-shortest', placeholderVid,
  ], { encoding: 'utf8' });
  if (gen.status !== 0) {
    fs.rmSync(dest, { recursive: true, force: true });
    throw new Error(`Falha ao gerar vídeo base de storyboard: ${gen.stderr}`);
  }

  const videoJsonPath = path.join(dest, 'video.json');
  const c = JSON.parse(fs.readFileSync(videoJsonPath, 'utf8'));
  c.name = cleanSlug;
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
  fs.writeFileSync(path.join(dest, 'transcricao.txt'), cleanText + '\n');
  fs.writeFileSync(path.join(dest, 'roteiro-para-gravar.txt'), cleanText + '\n');
  fs.writeFileSync(path.join(dest, 'plano.json'), JSON.stringify({ status: 'rascunho', approved: false, duration, mode: 'storyboard' }, null, 2) + '\n');

  const metaPath = path.join(dest, 'meta.json');
  if (fs.existsSync(metaPath)) {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    meta.name = cleanSlug;
    meta.id = `video-${cleanSlug}`;
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n');
  }

  if (brand) applyBrandToProject(root, dest, brand);
  writeDirection(dest);
  const draft = draftScenesForProject(dest);
  build(dest);
  recordBuildState(dest);

  return {
    ok: true,
    slug: cleanSlug,
    mode: 'storyboard',
    duration,
    sceneCount: draft.sceneCount,
    uniqueTypes: draft.uniqueTypes,
  };
}
