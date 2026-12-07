// Aba Canais: perfis do Instagram que o usuário acompanha, seus Reels, métricas e downloads.
// Dados locais em library/canais/ (fora do Git). A busca usa scripts/instagram_fetch.py (Instaloader
// com a sessão do Chrome); aqui ficam o merge, as estatísticas e as regras de ritmo para não
// sobrecarregar a conta.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const HANDLE_RE = /^[a-z0-9._]{1,30}$/;
export const CODE_RE = /^[A-Za-z0-9_-]{5,20}$/;
const RESERVED = new Set(['p', 'reel', 'reels', 'stories', 'explore', 'accounts', 'tv', 'direct']);
export const DAY_MS = 24 * 60 * 60 * 1000;
const PAUSE_MS = 6 * 60 * 60 * 1000;

export function canaisDir(root) { return path.join(root, 'library', 'canais'); }
const listFile = (root) => path.join(canaisDir(root), 'canais.json');
const stateFile = (root) => path.join(canaisDir(root), 'estado.json');
export const channelDir = (root, h) => path.join(canaisDir(root), assertHandle(h));
const postsFile = (root, h) => path.join(channelDir(root, h), 'posts.json');
export const thumbPath = (root, h, code) => path.join(channelDir(root, h), 'thumbs', `${assertCode(code)}.jpg`);

function readJson(f, fallback) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } }
function writeJson(f, data) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(data, null, 2) + '\n'); }

export function assertHandle(h) {
  const v = String(h ?? '');
  if (!HANDLE_RE.test(v) || RESERVED.has(v)) throw new Error('Perfil inválido.');
  return v;
}
export function assertCode(c) {
  const v = String(c ?? '');
  if (!CODE_RE.test(v)) throw new Error('Código de post inválido.');
  return v;
}

/** Aceita "@perfil", "perfil" ou um link de perfil do Instagram. */
export function normalizeHandle(input) {
  let s = String(input ?? '').trim();
  const m = s.match(/instagram\.com\/([^/?#]+)/i);
  if (m) s = m[1];
  s = s.replace(/^@/, '').replace(/\/+$/, '').toLowerCase();
  if (!HANDLE_RE.test(s) || RESERVED.has(s) || /^\.|\.$|\.\./.test(s)) throw new Error('Informe um perfil válido, como @perfil ou o link instagram.com/perfil.');
  return s;
}

export function readChannels(root) { return readJson(listFile(root), { canais: [] }).canais ?? []; }
function writeChannels(root, canais) { writeJson(listFile(root), { canais }); }
export function readState(root) { return readJson(stateFile(root), {}); }
function writeState(root, patch) { writeJson(stateFile(root), { ...readState(root), ...patch }); }
export function readPosts(root, handle) { return readJson(postsFile(root, handle), { posts: [] }).posts ?? []; }
function writePosts(root, handle, posts, perfil) {
  const cur = readJson(postsFile(root, handle), {});
  writeJson(postsFile(root, handle), { perfil: perfil ?? cur.perfil ?? null, posts });
}
export function readProfile(root, handle) { return readJson(postsFile(root, handle), {}).perfil ?? null; }

export function addChannel(root, input) {
  const handle = normalizeHandle(input);
  const canais = readChannels(root);
  if (canais.some((c) => c.handle === handle)) return { handle, jaExistia: true };
  canais.push({ handle, nome: '', adicionadoEm: new Date().toISOString(), ultimaConferencia: null, pausado: false, baixarTudo: false });
  writeChannels(root, canais);
  fs.mkdirSync(path.join(channelDir(root, handle), 'thumbs'), { recursive: true });
  return { handle, jaExistia: false };
}

export function updateChannel(root, handle, patch = {}) {
  assertHandle(handle);
  const canais = readChannels(root);
  const c = canais.find((x) => x.handle === handle);
  if (!c) throw new Error('Canal não encontrado.');
  if (typeof patch.pausado === 'boolean') c.pausado = patch.pausado;
  if (typeof patch.baixarTudo === 'boolean') c.baixarTudo = patch.baixarTudo;
  if (typeof patch.nome === 'string') c.nome = patch.nome.slice(0, 80);
  if (typeof patch.ultimaConferencia === 'string') c.ultimaConferencia = patch.ultimaConferencia;
  writeChannels(root, canais);
  return c;
}

/** Remove o canal e os dados dele (lista de posts e miniaturas). Vídeos baixados continuam na Biblioteca. */
export function removeChannel(root, handle) {
  assertHandle(handle);
  const canais = readChannels(root);
  if (!canais.some((c) => c.handle === handle)) return false;
  writeChannels(root, canais.filter((c) => c.handle !== handle));
  fs.rmSync(channelDir(root, handle), { recursive: true, force: true });
  return true;
}

/** Junta os posts buscados aos já conhecidos: marca novos e guarda histórico das métricas. */
export function mergePosts(old = [], fetched = [], now = new Date().toISOString()) {
  const byCode = new Map(old.map((p) => [p.shortcode, { ...p }]));
  const novos = [];
  const firstRun = old.length === 0;
  for (const f of fetched) {
    if (!f?.shortcode || !CODE_RE.test(f.shortcode)) continue;
    const views = f.views ?? f.plays ?? null;
    const cur = byCode.get(f.shortcode);
    if (!cur) {
      const p = { ...f, views, novo: !firstRun, vistoEm: null, primeiraVez: now, historico: [{ quando: now, views, likes: f.likes ?? null }] };
      byCode.set(f.shortcode, p);
      if (!firstRun) novos.push(f.shortcode);
      continue;
    }
    const last = cur.historico?.at(-1);
    Object.assign(cur, { legenda: f.legenda ?? cur.legenda, views: views ?? cur.views, likes: f.likes ?? cur.likes, comentarios: f.comentarios ?? cur.comentarios, duracao: f.duracao ?? cur.duracao });
    if (!last || last.views !== cur.views || last.likes !== cur.likes) cur.historico = [...(cur.historico ?? []), { quando: now, views: cur.views, likes: cur.likes }].slice(-20);
  }
  const posts = [...byCode.values()].sort((a, b) => String(b.data).localeCompare(String(a.data)));
  return { posts, novos };
}

const median = (arr) => {
  const s = arr.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Mediana de views, frequência, duração média e quais posts estão "fora da curva" (>= 2x a mediana). */
export function channelStats(posts = []) {
  const views = posts.map((p) => Number(p.views)).filter((v) => Number.isFinite(v) && v > 0);
  const med = median(views);
  const foraDaCurva = med && views.length >= 4 ? posts.filter((p) => Number(p.views) >= 2 * med).map((p) => p.shortcode) : [];
  const datas = posts.map((p) => Date.parse(p.data)).filter(Number.isFinite).sort((a, b) => a - b);
  const semanas = datas.length >= 2 ? Math.max(1, (datas.at(-1) - datas[0]) / (7 * DAY_MS)) : null;
  const dur = posts.map((p) => Number(p.duracao)).filter((v) => Number.isFinite(v) && v > 0);
  const durTop = posts.filter((p) => foraDaCurva.includes(p.shortcode)).map((p) => Number(p.duracao)).filter((v) => v > 0);
  const dias = {};
  for (const t of datas) { const d = new Date(t).toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'America/Sao_Paulo' }); dias[d] = (dias[d] || 0) + 1; }
  return {
    total: posts.length,
    novos: posts.filter((p) => p.novo).length,
    medianaViews: med,
    foraDaCurva,
    postsPorSemana: semanas ? Math.round((datas.length / semanas) * 10) / 10 : null,
    duracaoMedia: dur.length ? Math.round(dur.reduce((a, b) => a + b, 0) / dur.length) : null,
    duracaoCampeoes: durTop.length ? Math.round(durTop.reduce((a, b) => a + b, 0) / durTop.length) : null,
    diasPostagem: dias,
  };
}

export function listChannels(root) {
  const st = readState(root);
  return {
    canais: readChannels(root).map((c) => {
      const posts = readPosts(root, c.handle);
      const s = channelStats(posts);
      return { ...c, perfil: readProfile(root, c.handle), stats: { ...s, foraDaCurva: s.foraDaCurva.length } };
    }),
    estado: { pausaAte: st.pausaAte ?? null, ultimoErro: st.ultimoErro ?? null, ultimaRodada: st.ultimaRodada ?? null },
  };
}

export function postsForView(root, handle) {
  const posts = readPosts(root, handle);
  const s = channelStats(posts);
  return {
    perfil: readProfile(root, handle),
    stats: s,
    posts: posts.map((p) => ({ ...p, foraDaCurva: s.foraDaCurva.includes(p.shortcode), thumbUrl: fs.existsSync(path.join(channelDir(root, handle), 'thumbs', `${p.shortcode}.jpg`)) ? `/api/canais/${handle}/thumb/${p.shortcode}` : null })),
  };
}

export function markSeen(root, handle, code = null) {
  const posts = readPosts(root, handle);
  const now = new Date().toISOString();
  for (const p of posts) if (!code || p.shortcode === code) { p.novo = false; p.vistoEm = p.vistoEm || now; }
  writePosts(root, handle, posts);
}

export function setPostField(root, handle, code, patch) {
  const posts = readPosts(root, handle);
  const p = posts.find((x) => x.shortcode === code);
  if (!p) throw new Error('Post não encontrado neste canal.');
  Object.assign(p, patch);
  writePosts(root, handle, posts);
  return p;
}

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
function pythonFor(root) {
  const v = path.join(root, '.venv-canais', 'bin', 'python');
  return fs.existsSync(v) ? v : null;
}
export function toolsReady(root) { return Boolean(pythonFor(root)); }

/** Roda instagram_fetch.py e devolve o IG_RESULT. Erros carregam .codigo (pausa, login, instalar...). */
export function runFetcher(root, args, timeout = 300000) {
  const py = pythonFor(root);
  if (!py) { const e = new Error('Ferramentas dos Canais não instaladas. Rode npm run setup:canais.'); e.codigo = 'instalar'; throw e; }
  const r = spawnSync(py, ['-I', path.join(SCRIPT_DIR, 'instagram_fetch.py'), ...args], { cwd: root, encoding: 'utf8', timeout });
  const line = String(r.stdout || '').split('\n').reverse().find((l) => l.startsWith('IG_RESULT='));
  let res = null;
  try { res = line ? JSON.parse(line.slice('IG_RESULT='.length)) : null; } catch {}
  if (!res) { const e = new Error((r.stderr || r.error?.message || 'Falha ao consultar o Instagram.').trim().split('\n').pop()); e.codigo = 'erro'; throw e; }
  if (!res.ok) { const e = new Error(res.erro); e.codigo = res.codigo; throw e; }
  return res;
}

const defaultFetch = (root, handle) => runFetcher(root, ['listar', handle, '--thumbs', path.join(channelDir(root, handle), 'thumbs'), '--max', '12']);
const defaultDownload = (root, code, dir) => runFetcher(root, ['baixar', code, '--dir', dir], 600000);

export function pauseActive(root, now = Date.now()) {
  const p = Date.parse(readState(root).pausaAte || '');
  return Number.isFinite(p) && p > now;
}

export async function refreshChannel(root, handle, { fetchFn = defaultFetch, now = new Date().toISOString() } = {}) {
  assertHandle(handle);
  const res = await fetchFn(root, handle);
  const { posts, novos } = mergePosts(readPosts(root, handle), res.posts ?? [], now);
  writePosts(root, handle, posts, res.perfil ? { ...res.perfil, atualizadoEm: now } : undefined);
  updateChannel(root, handle, { ultimaConferencia: now, ...(res.perfil?.nome ? { nome: res.perfil.nome } : {}) });
  return { handle, novos, total: posts.length };
}

/**
 * Confere os canais um por vez, com pausa aleatória entre eles. Se o Instagram pedir pausa,
 * para tudo e só tenta de novo depois de 6 h.
 */
export async function refreshAll(root, { handles = null, fetchFn = defaultFetch, downloadFn = defaultDownload, sleepFn = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.log, onlyStale = false, now = Date.now() } = {}) {
  if (pauseActive(root, now)) throw Object.assign(new Error('O Instagram pediu uma pausa. Tente de novo mais tarde.'), { codigo: 'pausa' });
  let alvo = readChannels(root).filter((c) => !c.pausado);
  if (handles) alvo = alvo.filter((c) => handles.includes(c.handle));
  if (onlyStale) alvo = alvo.filter((c) => !c.ultimaConferencia || now - Date.parse(c.ultimaConferencia) > DAY_MS);
  const out = [];
  for (let i = 0; i < alvo.length; i++) {
    const c = alvo[i];
    if (i > 0) await sleepFn(20000 + Math.random() * 20000);
    log(`Conferindo @${c.handle} (${Math.round((i / Math.max(1, alvo.length)) * 90)}%)...`);
    try {
      const r = await refreshChannel(root, c.handle, { fetchFn });
      out.push(r);
      log(r.novos.length ? `@${c.handle}: ${r.novos.length} vídeo(s) novo(s).` : `@${c.handle}: nada novo.`);
      if (c.baixarTudo) {
        for (const code of r.novos) {
          await sleepFn(5000 + Math.random() * 5000);
          await downloadPost(root, c.handle, code, { downloadFn, log });
        }
      }
    } catch (err) {
      writeState(root, { ultimoErro: { quando: new Date(now).toISOString(), canal: c.handle, codigo: err.codigo || 'erro', mensagem: err.message } });
      if (err.codigo === 'pausa' || err.codigo === 'login' || err.codigo === 'instalar') {
        if (err.codigo === 'pausa') writeState(root, { pausaAte: new Date(now + PAUSE_MS).toISOString() });
        throw err;
      }
      log(`@${c.handle}: ${err.message}`);
      out.push({ handle: c.handle, erro: err.message });
    }
  }
  writeState(root, { ultimaRodada: new Date(now).toISOString() });
  return out;
}

export function needsDailyRefresh(root, now = Date.now()) {
  if (pauseActive(root, now)) return false;
  return readChannels(root).some((c) => !c.pausado && (!c.ultimaConferencia || now - Date.parse(c.ultimaConferencia) > DAY_MS));
}

/** Baixa o Reel e o coloca na Biblioteca de referências (sem duplicar). Devolve o refId. */
export async function downloadPost(root, handle, code, { downloadFn = defaultDownload, log = console.log } = {}) {
  assertHandle(handle); assertCode(code);
  const post = readPosts(root, handle).find((p) => p.shortcode === code);
  if (post?.refId) {
    const { getReferenceById } = await import('./reference_library.mjs');
    if (getReferenceById(root, post.refId)?.videoExists) return post.refId;
  }
  const { findReferenceByCanonicalKey } = await import('./reference_library.mjs');
  const existing = findReferenceByCanonicalKey(root, `instagram:${code}`);
  if (existing?.videoExists) { setPostField(root, handle, code, { refId: existing.refId }); return existing.refId; }

  const stage = path.join(root, 'work', 'canais', `${code}-${Date.now()}`);
  fs.mkdirSync(stage, { recursive: true });
  try {
    log(`Baixando ${code} (20%)...`);
    const res = await downloadFn(root, code, stage);
    const { analyzeReferenceVideo } = await import('./clone_video.mjs');
    log('Guardando na Biblioteca (80%)...');
    const ref = analyzeReferenceVideo(root, { filePath: res.video, infoJsonFile: res.info, skipTranscribe: true });
    const refId = ref.refId || ref.item?.refId || ref.reference?.refId;
    if (!refId) throw new Error('O vídeo foi baixado, mas não entrou na Biblioteca.');
    if (post) setPostField(root, handle, code, { refId, baixadoEm: new Date().toISOString() });
    return refId;
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}

// CLI usada pelos jobs do dashboard:
//   node scripts/channels.mjs atualizar [handle]
//   node scripts/channels.mjs baixar <handle> <code>
//   node scripts/channels.mjs analisar <handle> <code> [providerId]
if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(SCRIPT_DIR, '..');
  const [cmd, a, b, c] = process.argv.slice(2);
  const finish = (obj) => { console.log('CANAIS_RESULT=' + JSON.stringify(obj)); };
  (async () => {
    if (cmd === 'atualizar') {
      const diario = [a, b].includes('--diario');
      const h = a && a !== '--diario' ? [assertHandle(a)] : null;
      const r = await refreshAll(root, { handles: h, onlyStale: diario });
      finish({ ok: true, canais: r });
    } else if (cmd === 'baixar') {
      const refId = await downloadPost(root, a, b);
      console.log('Pronto (100%).');
      finish({ ok: true, refId });
    } else if (cmd === 'analisar') {
      const refId = await downloadPost(root, a, b);
      const { analyzeReference } = await import('./script_library.mjs');
      const roteiro = await analyzeReference(root, refId, { providerId: c || '', canal: a, log: console.log });
      setPostField(root, a, b, { roteiroId: roteiro.id });
      console.log('Roteiro salvo na Biblioteca de roteiros (100%).');
      finish({ ok: true, refId, roteiroId: roteiro.id });
    } else {
      throw new Error('Comando desconhecido.');
    }
  })().catch((err) => {
    console.error(err.message);
    finish({ ok: false, codigo: err.codigo || 'erro', erro: err.message });
    process.exit(1);
  });
}
