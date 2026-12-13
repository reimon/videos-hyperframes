// Base de skills independente da IA: encontra as skills instaladas (Claude Code, Codex, ~/.agents e plugins)
// e monta trechos delas para entrar no prompt de qualquer provedor (Claude, Codex, Gemini CLI ou Gemini API).
// O conteúdo é lido do disco em tempo de execução e nunca é copiado para o repositório: algumas skills
// (como a vturb) têm licença só para consulta interna.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = () => process.env.HOME || os.homedir();

// Pastas de skills avulsas, em ordem de prioridade. STUDIO_SKILLS_DIRS (separadas por ":") vem primeiro.
export function skillRoots() {
  const extra = String(process.env.STUDIO_SKILLS_DIRS || '').split(':').filter(Boolean);
  const h = home();
  return [...extra, path.join(h, '.claude', 'skills'), path.join(h, '.agents', 'skills'), path.join(h, '.codex', 'skills')];
}

// Plugins do Claude Code instalados (cada um com uma pasta skills/), lidos do installed_plugins.json.
export function pluginSkillDirs() {
  const file = path.join(home(), '.claude', 'plugins', 'installed_plugins.json');
  let data;
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return []; }
  const plugins = data?.plugins && typeof data.plugins === 'object' ? data.plugins : data;
  const out = [];
  for (const [key, entries] of Object.entries(plugins || {})) {
    const entry = Array.isArray(entries) ? entries[0] : entries;
    const dir = entry?.installPath ? path.join(entry.installPath, 'skills') : '';
    if (dir && fs.existsSync(dir)) out.push({ plugin: key.split('@')[0], dir });
  }
  return out;
}

function readFrontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  const name = /^name:\s*["']?([^"'\n]+)["']?\s*$/m.exec(m[1]);
  if (name) meta.name = name[1].trim();
  const desc = /^description:\s*(?:\|\s*\n((?:\s+.*\n?)+)|["']?(.+?)["']?\s*$)/m.exec(m[1]);
  if (desc) meta.description = (desc[1] || desc[2] || '').replace(/\s+/g, ' ').trim();
  return { meta, body: text.slice(m[0].length) };
}

// Lista todas as skills encontradas. A mesma skill em dois lugares fica com a primeira ocorrência.
// Skills de plugin também respondem pelo nome "plugin:skill" (ex.: "marketing:brand-review").
export function listSkills() {
  const found = new Map();
  const add = (name, dir, origem, alias = '') => {
    const file = path.join(dir, 'SKILL.md');
    if (!fs.existsSync(file)) return;
    let meta = {};
    try { meta = readFrontmatter(fs.readFileSync(file, 'utf8')).meta; } catch { return; }
    const item = { nome: meta.name || name, dir: fs.realpathSync(dir), origem, descricao: (meta.description || '').slice(0, 240) };
    if (!found.has(name)) found.set(name, item);
    if (alias && !found.has(alias)) found.set(alias, item);
  };
  for (const root of skillRoots()) {
    let names = [];
    try { names = fs.readdirSync(root); } catch { continue; }
    for (const n of names) add(n, path.join(root, n), root);
  }
  for (const { plugin, dir } of pluginSkillDirs()) {
    let names = [];
    try { names = fs.readdirSync(dir); } catch { continue; }
    for (const n of names) add(n, path.join(dir, n), `plugin ${plugin}`, `${plugin}:${n}`);
  }
  return found;
}

export function findSkill(name, skills = listSkills()) {
  return skills.get(name) || null;
}

// Extrai a seção cujo título contém `heading` até o próximo título de mesmo nível ou maior.
export function extractSection(text, heading) {
  const lines = String(text).split('\n');
  const start = lines.findIndex((l) => /^#{1,6}\s/.test(l) && l.toLowerCase().includes(String(heading).toLowerCase()));
  if (start < 0) return '';
  const level = /^(#+)/.exec(lines[start])[1].length;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const m = /^(#+)\s/.exec(lines[i]);
    if (m && m[1].length <= level) { end = i; break; }
  }
  return lines.slice(start, end).join('\n').trim();
}

const clip = (s, max) => (s.length > max ? s.slice(0, max).replace(/\s+\S*$/, '') + '\n[...]' : s);

// Lê um trecho de skill: { skill, file?, section?, maxChars? }. Sem file, usa o corpo do SKILL.md.
export function readSkillPart(part, skills = listSkills()) {
  const s = findSkill(part.skill, skills);
  if (!s) return null;
  const rel = part.file || 'SKILL.md';
  const file = path.resolve(s.dir, rel);
  if (!file.startsWith(s.dir + path.sep)) return null;
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return null; }
  if (rel === 'SKILL.md') text = readFrontmatter(text).body;
  if (part.section) text = extractSection(text, part.section);
  text = text.trim();
  if (!text) return null;
  return { skill: part.skill, file: rel, section: part.section || '', text: clip(text, part.maxChars || 6000) };
}

// Monta o bloco de conhecimento para o prompt. Devolve o texto e a lista do que entrou (para mostrar na tela).
export function skillContext(parts, { maxChars = 30000, titulo = 'CONHECIMENTO DAS SKILLS' } = {}) {
  const skills = listSkills();
  const usados = [];
  const faltando = [];
  let total = 0;
  const pedacos = [];
  for (const part of parts) {
    const got = readSkillPart(part, skills);
    if (!got) { faltando.push(part.skill); continue; }
    if (total + got.text.length > maxChars) continue;
    total += got.text.length;
    usados.push({ skill: got.skill, file: got.file, section: got.section });
    pedacos.push(`### ${got.skill}${got.file !== 'SKILL.md' ? ' / ' + got.file : ''}${got.section ? ' / ' + got.section : ''}\n${got.text}`);
  }
  const texto = pedacos.length
    ? [`${titulo} (método de trabalho para guiar a escrita; as regras fixas acima prevalecem; nomes e números citados aqui são referência do mercado, nunca dados do usuário):`, ...pedacos].join('\n\n')
    : '';
  return { texto, usados, faltando: [...new Set(faltando)] };
}
