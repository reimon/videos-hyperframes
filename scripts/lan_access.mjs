// Modo rede do painel (npm run studio:rede): outros computadores da rede local acessam o painel
// com uma chave de acesso. A chave fica fora do repositório, em
// ~/.config/videos-hyperframes/painel-rede.token (permissão 600). Quem acessa pelo próprio
// computador (127.0.0.1) não precisa de chave.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

export const COOKIE = 'dublo_acesso';
const cfg = { ativo: false, hosts: new Set(), token: '', aberto: false };
const tentativas = new Map();

export const tokenFile = () => path.join(process.env.STUDIO_CONFIG_DIR || path.join(os.homedir(), '.config', 'videos-hyperframes'), 'painel-rede.token');

export function loadOrCreateToken() {
  const f = tokenFile();
  try {
    const t = fs.readFileSync(f, 'utf8').trim();
    if (t.length >= 16) return t;
  } catch { /* cria abaixo */ }
  const t = crypto.randomBytes(18).toString('base64url');
  fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 });
  fs.writeFileSync(f, t + '\n', { mode: 0o600 });
  return t;
}

export function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (!a.internal && a.family === 'IPv4') out.push(a.address);
  }
  return out;
}

// aberto: true libera a rede local sem chave (escolha do dono do estúdio).
export function enableLan({ aberto = false, token = aberto ? '' : loadOrCreateToken(), extraHosts = [] } = {}) {
  const h = os.hostname().toLowerCase();
  cfg.ativo = true;
  cfg.aberto = aberto;
  cfg.token = token;
  cfg.hosts = new Set([...lanAddresses(), h, `${h}.local`, `${h}.lan`, ...extraHosts.map((x) => String(x).toLowerCase())]);
  return { token, enderecos: lanAddresses() };
}
export function disableLan() { cfg.ativo = false; cfg.aberto = false; cfg.hosts = new Set(); cfg.token = ''; }
export const lanEnabled = () => cfg.ativo;
export const isLanHost = (hostname) => cfg.ativo && cfg.hosts.has(String(hostname).toLowerCase());

export function isLoopbackAddress(addr) {
  const a = String(addr || '');
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}

function cookieValue(req, name) {
  for (const part of String(req.headers?.cookie || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return '';
}
const igual = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// true quando a requisição pode seguir sem chave (local) ou já tem a chave certa no cookie.
export function hasAccess(req) {
  // Sem modo rede o servidor só escuta em 127.0.0.1: nada muda em relação ao comportamento local.
  if (!cfg.ativo || cfg.aberto || isLoopbackAddress(req.socket?.remoteAddress)) return true;
  return igual(cookieValue(req, COOKIE), cfg.token);
}

// Confere a chave enviada pela tela de entrada, com limite de tentativas por endereço.
export function tryLogin(req, chave) {
  const ip = String(req.socket?.remoteAddress || '?');
  const agora = Date.now();
  const t = (tentativas.get(ip) || []).filter((x) => agora - x < 10 * 60 * 1000);
  if (t.length >= 10) return { ok: false, error: 'Muitas tentativas. Espere alguns minutos.' };
  if (!cfg.ativo || !igual(String(chave || '').trim(), cfg.token)) {
    t.push(agora);
    tentativas.set(ip, t);
    return { ok: false, error: 'Chave de acesso incorreta.' };
  }
  tentativas.delete(ip);
  return { ok: true, cookie: `${COOKIE}=${encodeURIComponent(cfg.token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${30 * 24 * 3600}` };
}

export const loginPage = () => `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dublo · acesso</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0f16;color:#eef3f8;font:15px system-ui,sans-serif}form{display:flex;flex-direction:column;gap:12px;width:min(340px,90vw);padding:28px;border:1px solid rgba(238,243,248,.12);border-radius:16px;background:#111722}h1{margin:0;font-size:20px}p{margin:0;color:#8a97a8;font-size:13px}input{padding:10px 12px;border-radius:10px;border:1px solid rgba(238,243,248,.16);background:#0b0f16;color:inherit;font:inherit}button{padding:10px;border:0;border-radius:10px;background:#38bdf8;color:#07131c;font-weight:700;cursor:pointer}#e{color:#f87171}</style></head>
<body><form id="f"><h1>Dublo Studio</h1><p>Digite a chave de acesso do painel. Ela aparece no terminal do computador que roda o estúdio.</p><input id="k" type="password" autocomplete="current-password" placeholder="Chave de acesso" required autofocus><button>Entrar</button><p id="e"></p></form>
<script>document.getElementById('f').onsubmit=async(ev)=>{ev.preventDefault();const r=await fetch('/api/acesso',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chave:document.getElementById('k').value})}).then(x=>x.json()).catch(()=>({ok:false,error:'Sem conexão.'}));if(r.ok)location.href='/';else document.getElementById('e').textContent=r.error||'Erro.';};</script></body></html>`;
