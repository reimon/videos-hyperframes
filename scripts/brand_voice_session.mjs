// Sessão conversacional por voz para cadastro da empresa (Brand Kit) e recomendação do primeiro vídeo.
// Processamento local no Mac: STT via whisper.cpp/whisper (sem salvar áudio do microfone),
// TTS via macOS `say`, extração de PDF/imagem/vídeo/link e integração com Brand Kits do Dublo.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { saveBrand, validateBrand } from './brands.mjs';
import { generateBrandFromUrl } from './brand_from_url.mjs';
import { analyzeReferenceVideo, slugifyTitle } from './clone_video.mjs';
import { runAiJsonPrompt, listUserAiProviders, findCliBinary } from './ai_command.mjs';

const execFileAsync = promisify(execFile);

function sessionsRoot(root) {
  return path.join(root, 'work', 'brand-sessions');
}

function sessionDir(root, sessionId) {
  const clean = String(sessionId || '').replace(/[^a-z0-9_-]/gi, '');
  if (!clean) throw new Error('ID de sessão inválido.');
  return path.join(sessionsRoot(root), clean);
}

function defaultBrandDraft() {
  return {
    id: '',
    name: '',
    description: '',
    badge: '',
    series: '',
    audioPreset: 'editorial',
    theme: {
      background: '#0d1117',
      foreground: '#eef3f8',
      accent: '#38bdf8',
      secondary: '#64748b',
    },
    captionStyle: { variant: 'clean', maxWords: 3, maxChars: 22, fontSize: 50, uppercase: false },
    siteUrl: '',
    logoFile: '',
    logoUrl: '',
    businessSummary: '',
    audience: '',
    tone: '',
    keywords: [],
  };
}

export function createNewSession(root) {
  const id = `sessao-${Date.now()}`;
  const dir = sessionDir(root, id);
  fs.mkdirSync(path.join(dir, 'attachments'), { recursive: true });
  const session = {
    id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: [
      {
        role: 'assistant',
        text: 'Olá! Me conte com suas palavras o que a sua empresa faz, para quem você vende e qual é o seu objetivo com os vídeos. Se quiser, cole o link do seu site ou envie um vídeo de referência.',
        at: new Date().toISOString(),
      },
    ],
    brandDraft: defaultBrandDraft(),
    attachments: [],
    recommendation: null,
  };
  saveSession(root, session);
  return session;
}

export function saveSession(root, session) {
  const dir = sessionDir(root, session.id);
  fs.mkdirSync(path.join(dir, 'attachments'), { recursive: true });
  session.updatedAt = new Date().toISOString();
  fs.writeFileSync(path.join(dir, 'session.json'), JSON.stringify(session, null, 2) + '\n');
  fs.mkdirSync(sessionsRoot(root), { recursive: true });
  fs.writeFileSync(path.join(sessionsRoot(root), 'latest.json'), JSON.stringify({ latestId: session.id }, null, 2) + '\n');
  return session;
}

export function loadOrCreateSession(root, requestedId = '') {
  const sRoot = sessionsRoot(root);
  let targetId = String(requestedId || '').trim();
  if (!targetId) {
    const latestFile = path.join(sRoot, 'latest.json');
    if (fs.existsSync(latestFile)) {
      try {
        targetId = JSON.parse(fs.readFileSync(latestFile, 'utf8')).latestId || '';
      } catch {}
    }
  }
  if (targetId) {
    const file = path.join(sessionDir(root, targetId), 'session.json');
    if (fs.existsSync(file)) {
      try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
      } catch {}
    }
  }
  return createNewSession(root);
}

export function getVoiceCapabilities() {
  const whisperCppBin = findCliBinary('whisper-cli');
  const whisperPyBin = findCliBinary('whisper');
  const sayBin = fs.existsSync('/usr/bin/say') ? '/usr/bin/say' : findCliBinary('say');
  const pdftotextBin = findCliBinary('pdftotext');
  const ollamaBin = findCliBinary('ollama');
  const ffmpegBin = findCliBinary('ffmpeg');
  return {
    sttAvailable: Boolean(ffmpegBin && (whisperCppBin || whisperPyBin)),
    whisperCpp: Boolean(whisperCppBin),
    whisperPy: Boolean(whisperPyBin),
    ttsAvailable: Boolean(sayBin),
    pdftotextAvailable: Boolean(pdftotextBin),
    ollamaAvailable: Boolean(ollamaBin),
    aiProviders: listUserAiProviders().map(({ id, label }) => ({ id, label })),
  };
}

function findWhisperCppModel() {
  if (process.env.WHISPER_CPP_MODEL && fs.existsSync(process.env.WHISPER_CPP_MODEL)) {
    return process.env.WHISPER_CPP_MODEL;
  }
  const candidates = [
    path.join(os.homedir(), '.cache', 'whisper-cpp', 'ggml-small.bin'),
    path.join(os.homedir(), '.cache', 'whisper-cpp', 'ggml-base.bin'),
    path.join(os.homedir(), '.cache', 'whisper', 'ggml-small.bin'),
    path.join(os.homedir(), '.cache', 'whisper', 'ggml-base.bin'),
    '/opt/homebrew/share/whisper.cpp/ggml-small.bin',
    '/opt/homebrew/share/whisper.cpp/ggml-base.bin',
  ];
  return candidates.find((p) => fs.existsSync(p)) || '';
}

// Transcreve áudio do microfone e apaga arquivos temporários imediatamente (sem guardar gravação).
export function transcribeMicAudioBuffer(audioBuffer, ext = '.webm') {
  const t0 = Date.now();
  if (!audioBuffer || !audioBuffer.length) {
    throw new Error('Áudio do microfone vazio.');
  }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dublo-mic-'));
  const rawPath = path.join(tmpDir, `turn${ext || '.webm'}`);
  const wavPath = path.join(tmpDir, 'turn-16k.wav');
  try {
    fs.writeFileSync(rawPath, audioBuffer);
    const ff = spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-i', rawPath,
      '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le',
      wavPath,
    ], { encoding: 'utf8', timeout: 15000 });
    if (ff.status !== 0 || !fs.existsSync(wavPath)) {
      throw new Error('Falha ao decodificar áudio do microfone.');
    }

    const cppBin = findCliBinary('whisper-cli');
    const cppModel = findWhisperCppModel();
    if (cppBin && cppModel) {
      const r = spawnSync(cppBin, ['-m', cppModel, '-l', 'pt', '-nt', '-np', '-f', wavPath], {
        encoding: 'utf8',
        timeout: 30000,
      });
      if (r.status === 0 && r.stdout.trim()) {
        return { ok: true, text: r.stdout.trim(), engine: 'whisper.cpp', durationMs: Date.now() - t0 };
      }
    }

    const pyBin = findCliBinary('whisper');
    if (pyBin) {
      const r = spawnSync(pyBin, [
        wavPath,
        '--model', 'base',
        '--language', 'Portuguese',
        '--output_format', 'txt',
        '--output_dir', tmpDir,
        '--fp16', 'False',
      ], { encoding: 'utf8', timeout: 45000 });
      const txtPath = path.join(tmpDir, 'turn-16k.txt');
      if (r.status === 0 && fs.existsSync(txtPath)) {
        const text = fs.readFileSync(txtPath, 'utf8').replace(/\s+/g, ' ').trim();
        return { ok: true, text, engine: 'whisper', durationMs: Date.now() - t0 };
      }
    }

    throw new Error('Nenhum motor Whisper local disponível para transcrição.');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// Síntese de fala local em pt-BR via macOS `say`, retornando Buffer WAV sem manter arquivo temporário.
export function synthesizeVoicePtBr(text, voice = 'Luciana') {
  const cleanText = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 1200);
  if (!cleanText) throw new Error('Texto vazio para fala.');
  const sayBin = fs.existsSync('/usr/bin/say') ? '/usr/bin/say' : findCliBinary('say');
  if (!sayBin) throw new Error('Comando `say` do macOS não encontrado.');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dublo-tts-'));
  const wavPath = path.join(tmpDir, 'reply.wav');
  try {
    const r = spawnSync(sayBin, [
      '-v', voice,
      '-o', wavPath,
      '--file-format=WAVE',
      '--data-format=LEI16@22050',
      cleanText,
    ], { encoding: 'utf8', timeout: 20000 });
    if (r.status !== 0 || !fs.existsSync(wavPath)) {
      const fallback = spawnSync(sayBin, [
        '-o', wavPath,
        '--file-format=WAVE',
        '--data-format=LEI16@22050',
        cleanText,
      ], { encoding: 'utf8', timeout: 20000 });
      if (fallback.status !== 0 || !fs.existsSync(wavPath)) {
        throw new Error('Falha ao sintetizar voz local.');
      }
    }
    return fs.readFileSync(wavPath);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function isLikelyVideoUrl(url) {
  return /(instagram\.com|tiktok\.com|youtube\.com|youtu\.be|vimeo\.com|reels|shorts|\.mp4|\.mov|\.webm)/i.test(String(url || ''));
}

export async function processSessionAttachment(root, session, { fileName = '', buffer = null, url = '', providerId = '' } = {}) {
  const dir = sessionDir(root, session.id);
  const attachDir = path.join(dir, 'attachments');
  fs.mkdirSync(attachDir, { recursive: true });

  if (url) {
    const cleanUrl = String(url).trim();
    if (isLikelyVideoUrl(cleanUrl)) {
      try {
        const analysis = analyzeReferenceVideo(root, { url: cleanUrl, language: 'auto' });
        const item = {
          id: `att-${Date.now()}`,
          kind: 'video-link',
          name: analysis.title || cleanUrl,
          url: cleanUrl,
          summary: `Vídeo de ${analysis.duration}s (${analysis.width}x${analysis.height}). Fala extraída: "${String(analysis.transcript || '').slice(0, 260)}"`,
          transcript: analysis.transcript || '',
          duration: analysis.duration,
          refId: analysis.refId,
        };
        session.attachments.push(item);
        saveSession(root, session);
        return { ok: true, attachment: item, brandUpdated: false };
      } catch (err) {
        const item = {
          id: `att-${Date.now()}`,
          kind: 'link-blocked',
          name: cleanUrl,
          url: cleanUrl,
          summary: `Link de vídeo bloqueado ou sem mídia direta (${err.message}). Peça ao usuário para enviar o arquivo MP4/MOV se quiser análise visual.`,
        };
        session.attachments.push(item);
        saveSession(root, session);
        return { ok: true, attachment: item, brandUpdated: false, warning: item.summary };
      }
    }

    // Link de site da empresa: usa brand_from_url.mjs!
    const res = await generateBrandFromUrl(root, { url: cleanUrl, providerId });
    const b = res.brand;
    session.brandDraft = {
      ...session.brandDraft,
      ...b,
      id: session.brandDraft.id || b.id,
      name: session.brandDraft.name || b.name,
    };
    const item = {
      id: `att-${Date.now()}`,
      kind: 'website',
      name: b.name || cleanUrl,
      url: cleanUrl,
      summary: `Site analisado (${res.provider?.label || 'IA'}). Negócio: ${b.businessSummary}`,
      logoPreviewUrl: res.logoPreviewUrl || '',
    };
    session.attachments.push(item);
    saveSession(root, session);
    return { ok: true, attachment: item, brandUpdated: true };
  }

  if (!buffer || !fileName) {
    throw new Error('Envie um arquivo ou informe uma URL.');
  }
  const safeBase = path.basename(fileName).replace(/[^a-z0-9._-]/gi, '-').toLowerCase();
  const ext = path.extname(safeBase).toLowerCase();
  const savedName = `${Date.now()}-${safeBase}`;
  const destPath = path.join(attachDir, savedName);
  fs.writeFileSync(destPath, buffer);

  if (ext === '.pdf') {
    let extractedText = '';
    const pdftotext = findCliBinary('pdftotext');
    if (pdftotext) {
      const r = spawnSync(pdftotext, [destPath, '-'], { encoding: 'utf8', timeout: 15000 });
      if (r.status === 0) extractedText = r.stdout.replace(/\s+/g, ' ').trim().slice(0, 3000);
    }
    const item = {
      id: `att-${Date.now()}`,
      kind: 'pdf',
      name: fileName,
      fileName: savedName,
      summary: extractedText ? `PDF "${fileName}": ${extractedText.slice(0, 400)}` : `PDF "${fileName}" anexado.`,
      extractedText,
    };
    session.attachments.push(item);
    saveSession(root, session);
    return { ok: true, attachment: item, brandUpdated: false };
  }

  if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    const item = {
      id: `att-${Date.now()}`,
      kind: 'image',
      name: fileName,
      fileName: savedName,
      previewUrl: `/api/brand-voice/attachment/${encodeURIComponent(session.id)}/${encodeURIComponent(savedName)}`,
      summary: `Imagem de referência "${fileName}" anexada.`,
    };
    session.attachments.push(item);
    saveSession(root, session);
    return { ok: true, attachment: item, brandUpdated: false };
  }

  if (['.mp4', '.mov', '.webm', '.m4v'].includes(ext)) {
    const analysis = analyzeReferenceVideo(root, { filePath: destPath, language: 'auto' });
    const item = {
      id: `att-${Date.now()}`,
      kind: 'video',
      name: fileName,
      fileName: savedName,
      refId: analysis.refId,
      duration: analysis.duration,
      transcript: analysis.transcript || '',
      summary: `Vídeo "${fileName}" (${analysis.duration}s, ${analysis.width}x${analysis.height}). Fala: "${String(analysis.transcript || '').slice(0, 260)}"`,
    };
    session.attachments.push(item);
    saveSession(root, session);
    return { ok: true, attachment: item, brandUpdated: false };
  }

  throw new Error('Formato não suportado. Use PDF, imagem (PNG/JPG/WebP) ou vídeo (MP4/MOV/WebM).');
}

async function callOllamaChat(promptPayload) {
  const model = process.env.OLLAMA_MODEL || 'qwen2.5:7b';
  const resp = await fetch('http://127.0.0.1:11434/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      format: 'json',
      stream: false,
      messages: [
        { role: 'system', content: promptPayload.systemInstruction },
        { role: 'user', content: promptPayload.userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!resp.ok) throw new Error(`Ollama HTTP ${resp.status}`);
  const data = await resp.json();
  const txt = data.message?.content || '';
  return JSON.parse(txt);
}

function buildLocalVoiceFallback(session, userText) {
  const draft = { ...session.brandDraft };
  const clean = String(userText || '').trim();
  const lower = clean.toLowerCase();

  if (lower.includes('tom ') || lower.includes('direto') || lower.includes('técnico') || lower.includes('descontraído') || lower.includes('educativo')) {
    draft.tone = clean.replace(/^tom\s+/i, '').split(/[.,;]/)[0].trim().slice(0, 80);
  } else if (!draft.businessSummary && clean.length > 10) {
    draft.businessSummary = clean;
  } else if (clean.length > 10 && !lower.includes('público') && !lower.includes('publico')) {
    draft.businessSummary = `${draft.businessSummary} ${clean}`.trim().slice(0, 500);
  }
  if (!draft.name) {
    const m = clean.match(/(?:empresa|marca|chama|sou da|somos a|projeto)\s+([A-ZÀ-Úa-zà-ú0-9][A-ZÀ-Úa-zà-ú0-9\s-]{1,24})/i);
    if (m) {
      draft.name = m[1].trim().split(/[.,!?]/)[0].trim();
      draft.id = slugifyTitle(draft.name);
      draft.badge = draft.name.toUpperCase().slice(0, 18);
    }
  }
  if (!draft.audience && (lower.includes('para ') || lower.includes('ajudo ') || lower.includes('clientes'))) {
    draft.audience = clean.slice(0, 140);
  }

  const hasEnough = Boolean(draft.businessSummary && (draft.name || session.messages.length >= 3));
  if (!hasEnough) {
    const ask = !draft.name
      ? 'Entendi! Qual é o nome da sua empresa ou marca e quem é o seu público principal?'
      : `Ótimo, anotei sobre a ${draft.name}. Para quem você vende principalmente e qual tom prefere nos vídeos (mais direto, educativo ou próximo)?`;
    return {
      reply: ask,
      brandPatch: draft,
      recommendation: session.recommendation,
    };
  }

  const brandLabel = draft.name || 'sua marca';
  const shortOffer = (draft.businessSummary || 'esse desafio').split(/[.!?]/)[0].trim().slice(0, 95);
  const rec = {
    title: `Apresentação direta: o que a ${brandLabel} resolve na prática`,
    whyFirst: `Começar explicando o problema que a ${brandLabel} resolve gera clareza imediata para novos seguidores antes de qualquer oferta.`,
    openingLine: `Se você quer resolver isso sem complicação, olha como a ${brandLabel} atua na prática.`,
    checklist: [
      'Gravar 30 a 45 segundos em plano médio ou usar seu avatar no Dublo.',
      'Mostrar 1 exemplo real ou tela do produto/serviço no painel superior.',
      'Fechar com chamada simples para comentar ou acessar o link.',
    ],
    fullScript: `Se você busca mais resultado com ${brandLabel}, o primeiro passo é simplificar o processo. ${shortOffer}. Comece aplicando essa ideia ainda hoje e me conta aqui o que achou.`,
  };
  return {
    reply: `Perfeito! Já montei a base do Brand Kit de ${brandLabel} e preparei uma recomendação de primeiro vídeo. Você pode abrir a criação em 1 clique abaixo ou ajustar qualquer detalhe do painel ao lado.`,
    brandPatch: draft,
    recommendation: rec,
  };
}

export async function runBrandVoiceTurn(root, session, {
  userText,
  providerId = '',
  generateFn = null,
  execFn = undefined,
  providerOverride = undefined,
} = {}) {
  const cleanText = String(userText || '').trim();
  if (!cleanText) throw new Error('Mensagem vazia.');

  session.messages.push({ role: 'user', text: cleanText, at: new Date().toISOString() });

  // Se o usuário colou uma URL na fala/chat, processa automaticamente antes da resposta!
  const urlMatch = cleanText.match(/https?:\/\/[^\s]+/i);
  if (urlMatch) {
    try {
      await processSessionAttachment(root, session, { url: urlMatch[0], providerId });
    } catch {}
  }

  const systemInstruction = [
    'Você é o consultor de marca e vídeo do Dublo Studio conversando em português brasileiro natural (sem travessões).',
    'Suas respostas serão lidas em voz alta, portanto seja claro, direto e conciso (2 a 4 frases por turno).',
    'Objetivo: entender o que a empresa faz, seu público, tom de voz e materiais, preencher o Brand Kit e recomendar o primeiro vídeo pronto para gravar.',
    'Sempre respeite edições manuais já presentes no brandDraft atual.',
    'Retorne APENAS um JSON válido com esta estrutura:',
    '{',
    '  "reply": "Resposta falada natural em pt-BR (sem travessões)",',
    '  "brandPatch": {',
    '    "name": "Nome da marca (se já souber)",',
    '    "id": "slug-minusculo",',
    '    "badge": "ETIQUETA",',
    '    "series": "SUBTÍTULO",',
    '    "businessSummary": "O que a empresa faz e oferece",',
    '    "audience": "Público-alvo",',
    '    "tone": "Tom de voz",',
    '    "keywords": ["palavra1", "palavra2"]',
    '  },',
    '  "recommendation": null ou {',
    '    "title": "Título da ideia de primeiro vídeo",',
    '    "whyFirst": "Por que começar por esse vídeo (1 frase)",',
    '    "openingLine": "Primeira frase sugerida para abrir o vídeo",',
    '    "checklist": ["Item 1 para preparar", "Item 2"],',
    '    "fullScript": "Roteiro curto completo de 30-45s pronto para usar no Dublo"',
    '  }',
    '}',
  ].join('\n');

  const userPrompt = JSON.stringify({
    brandDraft: session.brandDraft,
    attachments: session.attachments.map((a) => ({ kind: a.kind, name: a.name, summary: a.summary })),
    recentMessages: session.messages.slice(-8),
  }, null, 2);

  let aiData = null;
  let providerLabel = 'Modo Local';

  if (providerId === 'ollama') {
    try {
      aiData = await callOllamaChat({ systemInstruction, userPrompt });
      providerLabel = 'Ollama Local';
    } catch {}
  } else {
    try {
      const res = await runAiJsonPrompt({
        cwd: root,
        systemInstruction,
        userPrompt,
        providerId: providerId === 'local' ? '' : providerId,
        generateFn,
        execFn,
        providerOverride: providerId === 'local' ? null : providerOverride,
      });
      if (res.ok && res.data) {
        aiData = res.data;
        providerLabel = res.providerLabel;
      }
    } catch {}
  }

  if (!aiData || typeof aiData !== 'object') {
    aiData = buildLocalVoiceFallback(session, cleanText);
    providerLabel = 'Assistente Local';
  }

  if (aiData.brandPatch && typeof aiData.brandPatch === 'object') {
    const p = aiData.brandPatch;
    const nextName = p.name || session.brandDraft.name;
    const nextId = p.id ? slugifyTitle(p.id) : (session.brandDraft.id || (nextName ? slugifyTitle(nextName) : ''));
    session.brandDraft = {
      ...session.brandDraft,
      name: nextName,
      id: nextId,
      badge: p.badge || session.brandDraft.badge || (nextName ? nextName.toUpperCase().slice(0, 18) : ''),
      series: p.series || session.brandDraft.series,
      businessSummary: p.businessSummary || session.brandDraft.businessSummary,
      audience: p.audience || session.brandDraft.audience,
      tone: p.tone || session.brandDraft.tone,
      keywords: Array.isArray(p.keywords) && p.keywords.length ? p.keywords : session.brandDraft.keywords,
    };
  }
  if (aiData.recommendation && typeof aiData.recommendation === 'object') {
    session.recommendation = aiData.recommendation;
  }

  const replyText = String(aiData.reply || 'Certo! Me conte mais um detalhe sobre o que você oferece.').trim();
  session.messages.push({ role: 'assistant', text: replyText, providerLabel, at: new Date().toISOString() });
  saveSession(root, session);

  return {
    ok: true,
    reply: replyText,
    providerLabel,
    session,
  };
}

export function saveSessionBrandKit(root, session) {
  const d = session.brandDraft || {};
  const id = slugifyTitle(d.id || d.name || 'minha-marca');
  const validated = validateBrand({
    ...d,
    id,
    name: d.name || id,
    badge: d.badge || (d.name || id).toUpperCase().slice(0, 18),
    description: d.description || (d.businessSummary ? d.businessSummary.slice(0, 140) : `Brand Kit de ${d.name || id}`),
  });
  const saved = saveBrand(root, validated);
  session.brandDraft = saved;
  saveSession(root, session);
  return saved;
}
