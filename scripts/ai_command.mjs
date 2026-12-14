import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { parseEnv } from 'node:util';
import { saveProjectScenes, saveProjectCaptions, listProjectAssets } from './project_editor.mjs';
import './layer_effects.js';

function runCliCommand(bin, args, { cwd, timeout = 90000, maxBuffer = 4 * 1024 * 1024 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const stdoutChunks = [];
    const stderrChunks = [];
    let stdoutLen = 0;
    let stderrLen = 0;
    let settled = false;

    const finishError = (err) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      reject(err);
    };

    const timer = timeout > 0
      ? setTimeout(() => {
          child.kill('SIGTERM');
          finishError(new Error(`Tempo esgotado (${Math.round(timeout / 1000)}s) ao executar ${path.basename(bin)}.`));
        }, timeout)
      : null;

    child.stdout.on('data', (chunk) => {
      stdoutLen += chunk.length;
      if (stdoutLen > maxBuffer) {
        child.kill('SIGTERM');
        finishError(new Error(`Limite de saída excedido ao executar ${path.basename(bin)}.`));
        return;
      }
      stdoutChunks.push(chunk);
    });

    child.stderr.on('data', (chunk) => {
      stderrLen += chunk.length;
      if (stderrLen <= maxBuffer) {
        stderrChunks.push(chunk);
      }
    });

    child.on('error', (err) => {
      finishError(err);
    });

    child.on('close', (code, signal) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      const stdout = Buffer.concat(stdoutChunks).toString('utf8');
      const stderr = Buffer.concat(stderrChunks).toString('utf8');
      if (code !== 0) {
        const detail = (stderr || stdout || `código ${code ?? signal}`).trim().slice(0, 400);
        const err = new Error(`Falha em ${path.basename(bin)}: ${detail}`);
        err.code = code;
        err.stdout = stdout;
        err.stderr = stderr;
        reject(err);
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

const VALID_SCENE_TYPES = new Set([
  'hook', 'statement', 'list', 'flow', 'swap', 'paths', 'cta',
  'chart', 'tree', 'stat', 'media', 'person-kinetic', 'broll-full',
  'pip-demo', 'floating-overlay', 'stage-3d', 'stage-3d-full',
  'cutout-layer', 'virtual-studio-3d',
  'live-cursor', 'clone-row', 'orbit-ring', 'code-body',
]);

const VALID_PIPELINE_ACTIONS = new Set([
  'cutout-auto', 'frame-auto', 'draft-scenes', 'audio-master', 'render', 'build',
]);

export function resolveGeminiApiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  if (process.env.GOOGLE_API_KEY) return process.env.GOOGLE_API_KEY;
  const credPath = path.join(homedir(), '.config', 'videos-hyperframes', 'gemini-tts.env');
  if (fs.existsSync(credPath)) {
    try {
      const parsed = parseEnv(fs.readFileSync(credPath, 'utf8'));
      if (parsed.GEMINI_API_KEY) return parsed.GEMINI_API_KEY;
    } catch {
      // ignora arquivo inválido
    }
  }
  return '';
}

function getExtraBinDirs() {
  const home = homedir();
  const dirs = [
    path.join(home, '.local', 'bin'),
    path.join(home, '.claude', 'local'),
    path.join(home, '.bun', 'bin'),
    path.join(home, '.npm-global', 'bin'),
    path.join(home, '.volta', 'bin'),
    '/opt/homebrew/bin',
    '/usr/local/bin',
  ];
  const nvmDir = path.join(home, '.nvm', 'versions', 'node');
  if (fs.existsSync(nvmDir)) {
    try {
      for (const ver of fs.readdirSync(nvmDir)) {
        dirs.push(path.join(nvmDir, ver, 'bin'));
      }
    } catch {
      // ignora erro de leitura
    }
  }
  return dirs;
}

export function findCliBinary(name) {
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  const seen = new Set();
  for (const dir of [...pathDirs, ...getExtraBinDirs()]) {
    if (seen.has(dir)) continue;
    seen.add(dir);
    const candidate = path.join(dir, name);
    try {
      const st = fs.lstatSync(candidate);
      if (st.isFile() || st.isSymbolicLink()) return candidate;
    } catch {
      // ignora caminho ausente ou inacessível
    }
  }
  return null;
}

const CLI_PROVIDERS = [
  { id: 'agy', label: 'Antigravity (agy)' },
  { id: 'claude', label: 'Claude Code' },
  { id: 'codex', label: 'Codex CLI' },
  { id: 'gemini', label: 'Gemini CLI' },
];

export function listUserAiProviders({
  findBinFn = findCliBinary,
  apiKey = resolveGeminiApiKey(),
} = {}) {
  const found = [];
  for (const p of CLI_PROVIDERS) {
    const bin = findBinFn(p.id);
    if (bin) found.push({ ...p, bin });
  }
  if (apiKey) found.push({ id: 'gemini-api', label: 'Gemini API', bin: null });
  return found;
}

export function detectUserAiProvider({
  findBinFn = findCliBinary,
  apiKey = resolveGeminiApiKey(),
  preferred = process.env.STUDIO_AI_PROVIDER || '',
} = {}) {
  const pref = String(preferred || '').trim().toLowerCase();
  if (pref === 'local') return null;
  const all = listUserAiProviders({ findBinFn, apiKey });
  if (pref) {
    const match = all.find((p) => p.id === pref);
    if (match) return match;
  }
  return all[0] || null;
}

export function extractJsonFromAiOutput(rawText) {
  const text = String(rawText || '').trim();
  if (!text) throw new Error('Resposta vazia da IA.');

  const tryParse = (candidate) => {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const hasKnownFields = [
        'summary', 'scenes', 'punchIns', 'keywords', 'actions', 'selectSceneIdx',
        'name', 'theme', 'badge', 'businessSummary', 'logoUrl', 'translatedText',
      ].some((k) => k in parsed);
      if (!hasKnownFields) {
        for (const wrapperKey of ['result', 'response', 'text', 'message', 'content', 'output']) {
          if (typeof parsed[wrapperKey] === 'string' && parsed[wrapperKey].trim()) {
            return extractJsonFromAiOutput(parsed[wrapperKey]);
          }
        }
      }
      return parsed;
    }
    throw new Error('JSON retornado não é um objeto.');
  };

  try {
    return tryParse(text);
  } catch {
    // continua para extração via markdown ou chaves
  }

  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    try {
      return tryParse(fenceMatch[1].trim());
    } catch {
      // continua
    }
  }

  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return tryParse(text.slice(firstBrace, lastBrace + 1));
  }
  throw new Error('Não foi possível extrair JSON válido da resposta da IA.');
}

async function callUserAiCli({ provider, systemInstruction, userPrompt, projectDir, execFn = runCliCommand, timeoutMs = 90000 }) {
  const fullPrompt = `${systemInstruction}\n\nDADOS DO PROJETO E PEDIDO:\n${userPrompt}`;
  let args;
  if (provider.id === 'agy') {
    args = ['-p', fullPrompt, '--output-format', 'json', '--disable-slash-commands'];
  } else if (provider.id === 'claude') {
    args = ['-p', fullPrompt, '--output-format', 'json'];
  } else if (provider.id === 'codex') {
    args = ['exec', fullPrompt];
  } else {
    args = ['-p', fullPrompt];
  }
  const { stdout } = await execFn(provider.bin, args, {
    cwd: projectDir,
    timeout: timeoutMs,
    maxBuffer: 4 * 1024 * 1024,
  });
  return { data: extractJsonFromAiOutput(stdout), usage: extractAiUsage(provider.id, stdout) };
}

// Uso e custo de uma chamada, quando a CLI informa (Claude: total_cost_usd e usage; Codex: "tokens used").
// O custo da CLI do Claude é o preço de tabela da API: só é cobrado de fato quando a CLI usa chave de API;
// com login de assinatura, consome o limite do plano.
export function extractAiUsage(providerId, stdout) {
  const text = String(stdout || '');
  const billing = process.env.ANTHROPIC_API_KEY ? 'api' : 'assinatura';
  try {
    const env = JSON.parse(text.trim());
    if (env && typeof env === 'object' && ('total_cost_usd' in env || env.usage)) {
      const u = env.usage || {};
      const model = env.modelUsage ? Object.keys(env.modelUsage)[0] : '';
      return {
        provider: providerId,
        modelo: model || '',
        custoUsd: Number(env.total_cost_usd) || 0,
        tokensEntrada: (Number(u.input_tokens) || 0) + (Number(u.cache_creation_input_tokens) || 0) + (Number(u.cache_read_input_tokens) || 0),
        tokensSaida: Number(u.output_tokens) || 0,
        segundos: Math.round((Number(env.duration_ms) || 0) / 100) / 10,
        cobranca: providerId === 'claude' ? billing : 'assinatura',
      };
    }
  } catch {}
  const m = text.match(/tokens used\s*[:\n]?\s*([\d.,]+)/i);
  if (m) return { provider: providerId, modelo: '', custoUsd: null, tokensEntrada: null, tokensSaida: null, tokensTotal: Number(m[1].replace(/[.,]/g, '')), cobranca: 'assinatura' };
  return { provider: providerId, modelo: '', custoUsd: null, cobranca: 'desconhecida' };
}

export async function runAiJsonPrompt({
  cwd = process.cwd(),
  systemInstruction,
  userPrompt,
  providerId = '',
  generateFn = null,
  execFn = runCliCommand,
  providerOverride = undefined,
  timeoutMs = 90000,
}) {
  const apiKey = resolveGeminiApiKey();
  const provider = providerOverride !== undefined
    ? providerOverride
    : detectUserAiProvider({ apiKey, preferred: providerId || process.env.STUDIO_AI_PROVIDER || '' });

  if (!generateFn && !provider) {
    return { ok: false, mode: 'local', providerLabel: 'Modo Local', data: null };
  }

  if (generateFn) {
    const data = await generateFn({ systemInstruction, userPrompt, provider });
    return { ok: true, mode: provider?.id || 'custom', providerLabel: provider?.label || 'IA', data };
  }

  if (provider.id === 'gemini-api') {
    const data = await callGeminiJson({ apiKey, systemInstruction, userPrompt });
    return { ok: true, mode: 'gemini-api', providerLabel: provider.label, data, usage: { provider: 'gemini-api', modelo: 'gemini-2.5-flash', custoUsd: null, cobranca: 'api' } };
  }

  const { data, usage } = await callUserAiCli({
    provider,
    systemInstruction,
    userPrompt,
    projectDir: cwd,
    execFn,
    timeoutMs,
  });
  return { ok: true, mode: provider.id, providerLabel: provider.label, data, usage };
}

async function callGeminiJson({ apiKey, systemInstruction, userPrompt, model = 'gemini-2.5-flash' }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    }),
    signal: AbortSignal.timeout(25000),
  });
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(`Gemini HTTP ${resp.status}: ${data.error?.message || 'Falha na API.'}`);
  }
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Resposta vazia do Gemini.');
  return JSON.parse(text);
}

function buildDefaultLayerScene(type, start, end, brandName = 'Dublo') {
  if (type === 'live-cursor') {
    return { type, start, end, src: 'assets/cutout-packed.mp4', bgSrc: 'assets/clean-bg.png', alphaFormat: 'packed', cursorLabel: brandName || 'Dublo', dragX: 250, dragY: 0, dragScale: 1.03, returnToOrigin: true };
  }
  if (type === 'clone-row') {
    return { type, start, end, src: 'assets/cutout-packed.mp4', bgSrc: 'assets/clean-bg.png', alphaFormat: 'packed', pairs: 3, spreadX: 230, stepScale: 0.78, stagger: 0.14, collapseAtEnd: true };
  }
  if (type === 'orbit-ring') {
    return { type, start, end, src: 'assets/cutout-packed.mp4', bgSrc: 'assets/clean-bg.png', alphaFormat: 'packed', ringText: 'ORBIT RING • ORBIT RING • ', ringColor: '#f3e5ab', radiusX: 340, radiusY: 95, tiltDeg: -8, turns: 1.15 };
  }
  return { type: 'code-body', start, end, src: 'assets/cutout-packed.mp4', alphaFormat: 'packed', codeText: 'const tl = gsap.timeline({ paused: true }); import { buildScenes } from "./scenes.mjs"; // HyperFrames deterministic render', bgTint: '#34d399', cols: 68, rows: 96 };
}

function resolveLayerEffectCommand(prompt, video, captions, { playheadSec = 0 } = {}) {
  const raw = String(prompt || '');
  const m = raw.match(/\b(live[ -]cursor|clone[ -]row|orbit[ -]ring|code[ -]body)\b/i);
  if (!m) return null;
  const type = m[1].toLowerCase().replace(/ /g, '-');
  const dur = Math.max(0.5, Number(video.duration || 10));
  let start = Math.max(0, Number(playheadSec || 0));
  let end = Math.min(dur, Number((start + 1.5).toFixed(3)));

  const range = raw.match(/(?:de|entre)\s+(\d+(?:[.,]\d+)?)\s*s?\s+(?:a|at[eé]|e)\s+(\d+(?:[.,]\d+)?)/i);
  const first = raw.match(/primeiros?\s+(\d+(?:[.,]\d+)?)/i);
  const word = raw.match(/(?:quando\s+(?:eu\s+)?fal[oa]|palavra)\s+["“']?([\p{L}\p{N}-]+)["”']?/iu);

  if (range) {
    start = Number(range[1].replace(',', '.'));
    end = Math.min(dur, Number(range[2].replace(',', '.')));
  } else if (first) {
    start = 0;
    end = Math.min(dur, Number(first[1].replace(',', '.')));
  } else if (word) {
    const hits = globalThis.LayerEffects.occurrences(captions || [], word[1]);
    if (!hits.length) {
      return { error: true, summary: `Palavra "${word[1]}" não encontrada com tempos válidos na transcrição.` };
    }
    if (hits.length > 1) {
      return {
        needsChoice: true,
        occurrences: hits,
        summary: `A palavra "${word[1]}" aparece ${hits.length} vezes (${hits.map((h) => h.start.toFixed(2) + 's').join(', ')}). Escolha o trecho desejado.`,
      };
    }
    start = hits[0].start;
    end = Math.min(dur, Number(Math.max(hits[0].end, start + 1.5).toFixed(3)));
  }

  const brandName = typeof video.brand === 'string' && video.brand ? video.brand : 'Dublo';
  const scene = buildDefaultLayerScene(type, Number(start.toFixed(3)), Number(end.toFixed(3)), brandName);
  try {
    const result = globalThis.LayerEffects.insert(video.scenes || [], scene, dur);
    return {
      summary: `Efeito ${type} inserido em ${scene.start}s–${scene.end}s.`,
      scenes: result.scenes,
      selectSceneIdx: result.index,
      layerEffect: scene,
    };
  } catch (err) {
    return { error: true, summary: err.message };
  }
}

function runLocalFallback(prompt, video, captions, { playheadSec = 0, selectedSceneIdx = 0 }) {
  const layerPlan = resolveLayerEffectCommand(prompt, video, captions, { playheadSec });
  if (layerPlan) return layerPlan;

  const q = String(prompt || '').toLowerCase();
  const scenes = structuredClone(video.scenes || []);
  const punchIns = structuredClone(video.punchIns || []);
  const dur = Math.max(1, Number(video.duration || 10));

  if (q.includes('render')) {
    return { summary: 'Iniciando renderização MP4.', actions: ['render'] };
  }
  if (q.includes('recorte') || q.includes('fundo')) {
    return { summary: 'Iniciando geração do Recorte IA.', actions: ['cutout-auto'] };
  }
  if (q.includes('master')) {
    return { summary: 'Iniciando masterização de áudio.', actions: ['audio-master'] };
  }
  if (q.includes('rascunh')) {
    return { summary: 'Gerando rascunho automático de cenas.', actions: ['draft-scenes'] };
  }
  if (q.includes('enquadr')) {
    return { summary: 'Executando auto enquadramento.', actions: ['frame-auto'] };
  }

  let idx = Math.max(0, Math.min(scenes.length - 1, Number(selectedSceneIdx || 0)));
  const m = q.match(/cena\s+(\d+)/);
  if (m && scenes.length) idx = Math.max(0, Math.min(scenes.length - 1, Number(m[1]) - 1));

  if (scenes[idx]) {
    if (q.includes('3d')) {
      scenes[idx].type = 'virtual-studio-3d';
      return { summary: `Cena ${idx + 1} alterada para Estúdio 3D (Recorte IA).`, scenes, selectSceneIdx: idx };
    }
    if (q.includes('dividida') || q.includes('split')) {
      scenes[idx].type = 'statement';
      return { summary: `Cena ${idx + 1} alterada para Tela Dividida.`, scenes, selectSceneIdx: idx };
    }
    if (q.includes('broll') || q.includes('b-roll') || q.includes('cheia')) {
      scenes[idx].type = 'broll-full';
      return { summary: `Cena ${idx + 1} alterada para B-Roll Tela Cheia.`, scenes, selectSceneIdx: idx };
    }
    if (q.includes('flutuante') || q.includes('câmera') || q.includes('camera')) {
      scenes[idx].type = 'person-kinetic';
      return { summary: `Cena ${idx + 1} alterada para Câmera + Texto Flutuante.`, scenes, selectSceneIdx: idx };
    }
  }

  if (q.includes('zoom') || q.includes('punch')) {
    const at = Number(Number(playheadSec || 0).toFixed(2));
    punchIns.push({ at, scale: 1.08, hold: 1.2 });
    return { summary: `Punch-in adicionado em ${at}s.`, punchIns };
  }

  if (q.includes('endcard') || q.includes('cta')) {
    const last = scenes[scenes.length - 1];
    if (last && last.type !== 'cta' && Number(last.end) - Number(last.start) > 3) {
      const splitAt = Number((Number(last.end) - 3).toFixed(2));
      last.end = splitAt;
      scenes.push({
        type: 'cta',
        start: splitAt,
        end: Number(dur.toFixed(2)),
        eyebrow: 'PRÓXIMO PASSO',
        title: 'Siga para mais',
        accent: 'Comenta aqui embaixo',
      });
      return { summary: 'Endcard (CTA) adicionado nos últimos 3s.', scenes, selectSceneIdx: scenes.length - 1 };
    }
  }

  return {
    summary: 'Comando não reconhecido no modo local. Instale ou conecte sua IA local (agy, claude, codex ou gemini CLI) para comandos livres.',
  };
}

export async function interpretNleCommand({
  projectDir,
  prompt,
  playheadSec = 0,
  selectedSceneIdx = 0,
  providerId = '',
  generateFn = null,
  execFn = runCliCommand,
  providerOverride = undefined,
}) {
  const vPath = path.join(projectDir, 'video.json');
  if (!fs.existsSync(vPath)) throw new Error('video.json não encontrado.');
  const video = JSON.parse(fs.readFileSync(vPath, 'utf8'));
  const legPath = path.join(projectDir, 'legendas.json');
  const leg = fs.existsSync(legPath) ? JSON.parse(fs.readFileSync(legPath, 'utf8')) : null;
  const captions = leg?.captions ?? video.captions ?? [];
  const assets = listProjectAssets(projectDir);

  const apiKey = resolveGeminiApiKey();
  const provider = providerOverride !== undefined
    ? providerOverride
    : detectUserAiProvider({ apiKey, preferred: providerId || process.env.STUDIO_AI_PROVIDER || '' });
  const useAi = Boolean(generateFn || provider);
  let plan = null;
  let mode = 'local';
  let providerLabel = 'Modo Local';

  const layerIntent = resolveLayerEffectCommand(prompt, video, captions, { playheadSec });
  if (layerIntent && (layerIntent.error || layerIntent.needsChoice)) {
    return {
      ok: !layerIntent.error,
      needsChoice: Boolean(layerIntent.needsChoice),
      occurrences: layerIntent.occurrences || [],
      mode: 'local',
      providerLabel: 'Validador Local',
      summary: layerIntent.summary,
      updatedScenes: false,
      updatedKeywords: false,
      needsCutoutBeforeBuild: false,
      actions: [],
      selectSceneIdx: Number(selectedSceneIdx || 0),
    };
  }

  if (layerIntent && layerIntent.scenes) {
    plan = layerIntent;
    mode = 'local';
    providerLabel = 'Modo Local';
  } else if (useAi) {
    const systemInstruction = [
      'Você é o copilot NLE do Estúdio HyperFrames.',
      'Receba o pedido do usuário em português e o estado atual do projeto (cenas, legendas, punchIns, assets, playheadSec, selectedSceneIdx).',
      'Retorne APENAS um JSON válido com os campos opcionais:',
      '{',
      '  "summary": "Frase curta em pt-BR explicando o que foi feito",',
      '  "scenes": [/* array completo de cenas atualizado, preservando start/end contínuos dentro de [0, duration] */],',
      '  "punchIns": [/* array completo de punchIns atualizado: {at, scale, hold} */],',
      '  "keywords": [/* array de palavras-chave para destacar na legenda */],',
      '  "actions": [/* lista opcional de ações de pipeline: cutout-auto, frame-auto, draft-scenes, audio-master, render */],',
      '  "selectSceneIdx": 0',
      '}',
      'Tipos de cena permitidos: ' + [...VALID_SCENE_TYPES].join(', ') + '.',
      'Nunca invente assets inexistentes. Se não precisar alterar um campo (ex: scenes, punchIns, keywords), omita-o.',
    ].join('\n');

    const contextPayload = {
      prompt,
      playheadSec,
      selectedSceneIdx,
      duration: video.duration,
      scenes: video.scenes || [],
      punchIns: video.punchIns || [],
      keywords: video.captionStyle?.keywords || [],
      assets,
      captionsPreview: captions.slice(0, 25).map((c) => ({
        start: c.start,
        end: c.end,
        text: (c.words || []).map((w) => w.word).join(' '),
      })),
    };

    try {
      if (generateFn) {
        mode = 'gemini';
        providerLabel = 'IA Conectada';
        plan = await generateFn({ systemInstruction, contextPayload });
      } else if (provider?.bin) {
        mode = provider.id;
        providerLabel = provider.label;
        plan = (await callUserAiCli({
          provider,
          systemInstruction,
          userPrompt: JSON.stringify(contextPayload),
          projectDir,
          execFn,
        })).data;
      } else if (provider?.id === 'gemini-api' && apiKey) {
        mode = 'gemini-api';
        providerLabel = provider.label;
        plan = await callGeminiJson({
          apiKey,
          systemInstruction,
          userPrompt: JSON.stringify(contextPayload),
        });
      }
    } catch (err) {
      mode = 'local';
      providerLabel = 'Modo Local';
      plan = runLocalFallback(prompt, video, captions, { playheadSec, selectedSceneIdx });
      plan.summary = `${plan.summary} (Fallback local após falha em ${provider?.label || 'IA'}: ${err.message})`;
    }
  } else {
    plan = runLocalFallback(prompt, video, captions, { playheadSec, selectedSceneIdx });
  }

  let updatedScenes = false;
  let updatedKeywords = false;
  const hasCutoutAsset = assets.includes('assets/cutout-packed.mp4');
  const hasCleanBgAsset = assets.includes('assets/clean-bg.png');
  let needsCutoutBeforeBuild = false;
  const missingAssets = [];

  if (Array.isArray(plan?.scenes) || Array.isArray(plan?.punchIns)) {
    const nextScenes = Array.isArray(plan.scenes)
      ? plan.scenes
          .filter((s) => s && VALID_SCENE_TYPES.has(s.type))
          .map((s) => {
            if ((s.type === 'virtual-studio-3d' || s.type === 'cutout-layer') && !s.src) {
              if (hasCutoutAsset) return { ...s, src: 'assets/cutout-packed.mp4' };
              needsCutoutBeforeBuild = true;
            }
            if (globalThis.LayerEffects?.types?.has(s.type)) {
              const reqSrc = s.src || 'assets/cutout-packed.mp4';
              if (!assets.includes(reqSrc)) { needsCutoutBeforeBuild = true; missingAssets.push(reqSrc); }
              if (s.type !== 'code-body') {
                const reqBg = s.bgSrc || 'assets/clean-bg.png';
                if (!assets.includes(reqBg)) { needsCutoutBeforeBuild = true; missingAssets.push(reqBg); }
              }
            }
            return s;
          })
      : undefined;
    if ((nextScenes && nextScenes.length > 0) || Array.isArray(plan.punchIns)) {
      saveProjectScenes(
        projectDir,
        {
          scenes: nextScenes && nextScenes.length > 0 ? nextScenes : video.scenes,
          ...(Array.isArray(plan.punchIns) ? { punchIns: plan.punchIns } : {}),
        },
        { rebuild: !needsCutoutBeforeBuild }
      );
      updatedScenes = true;
    }
  }

  if (Array.isArray(plan?.keywords)) {
    const nextStyle = { ...(video.captionStyle || {}), keywords: plan.keywords.map(String) };
    saveProjectCaptions(projectDir, { captions, captionStyle: nextStyle }, { rebuild: !updatedScenes && !needsCutoutBeforeBuild });
    updatedKeywords = true;
  }

  const pendingActions = Array.isArray(plan?.actions)
    ? plan.actions.filter((a) => VALID_PIPELINE_ACTIONS.has(a))
    : [];
  if (needsCutoutBeforeBuild && !pendingActions.includes('cutout-auto')) {
    pendingActions.unshift('cutout-auto');
  }

  return {
    ok: true,
    mode,
    providerLabel,
    summary: String(plan?.summary || 'Comando aplicado.'),
    updatedScenes,
    updatedKeywords,
    pendingActions,
    selectSceneIdx: typeof plan?.selectSceneIdx === 'number' ? plan.selectSceneIdx : selectedSceneIdx,
  };
}
