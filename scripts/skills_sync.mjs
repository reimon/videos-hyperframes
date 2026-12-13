#!/usr/bin/env node
// Deixa as skills do Claude Code (avulsas e de plugins) visíveis para os outros CLIs de IA:
// cria links em ~/.agents/skills (lido pelo Codex e por outros agentes) e, se existir, em ~/.gemini/skills.
// Os links apontam para a versão instalada de cada plugin; rode de novo depois de atualizar um plugin.
// Nada é copiado: só links simbólicos. Pastas que não são links criados por este script nunca são tocadas.
//   npm run skills:sync            cria ou atualiza os links
//   npm run skills:sync -- --list  só mostra o que faria
//   npm run skills:sync -- --all   inclui todas as skills avulsas e todos os plugins, não só os de marketing/VSL
// Links criados antes por este script e que saíram da lista são removidos.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pluginSkillDirs } from './skills_kb.mjs';

const HOME = process.env.HOME || os.homedir();
const dryRun = process.argv.includes('--list');
const all = process.argv.includes('--all');

// Skills que o estúdio usa em qualquer IA (VSL, copy, oferta e marketing).
const PLUGINS = new Set(['marketing-skills', 'marketing']);
const AVULSAS = new Set(['vturb', 'direct-response-copy']);

// Prefixo por plugin, para evitar colisão de nomes (ex.: seo-audit existe nos dois plugins de marketing).
const PLUGIN_PREFIX = { 'marketing-skills': '', marketing: 'marketing-' };

function sources() {
  const out = [];
  const claudeSkills = path.join(HOME, '.claude', 'skills');
  for (const n of fs.existsSync(claudeSkills) ? fs.readdirSync(claudeSkills) : []) {
    const dir = path.join(claudeSkills, n);
    if (!all && !AVULSAS.has(n)) continue;
    if (fs.existsSync(path.join(dir, 'SKILL.md'))) out.push({ name: n, dir });
  }
  for (const { plugin, dir } of pluginSkillDirs()) {
    if (!all && !PLUGINS.has(plugin)) continue;
    const prefix = PLUGIN_PREFIX[plugin] ?? `${plugin}-`;
    for (const n of fs.readdirSync(dir)) {
      if (fs.existsSync(path.join(dir, n, 'SKILL.md'))) out.push({ name: prefix + n, dir: path.join(dir, n) });
    }
  }
  return out;
}

function targets() {
  const t = [path.join(HOME, '.agents', 'skills')];
  if (fs.existsSync(path.join(HOME, '.gemini'))) t.push(path.join(HOME, '.gemini', 'skills'));
  return t;
}

const isOurLink = (p) => {
  try { return fs.lstatSync(p).isSymbolicLink() && /\/\.claude\/(skills|plugins)\//.test(fs.readlinkSync(p)); } catch { return false; }
};

const resumo = { criados: 0, atualizados: 0, iguais: 0, removidos: 0, ignorados: [] };
const lista = sources();
const nomes = new Set(lista.map((x) => x.name));
for (const target of targets()) {
  if (!dryRun) fs.mkdirSync(target, { recursive: true });
  for (const n of fs.existsSync(target) ? fs.readdirSync(target) : []) {
    const link = path.join(target, n);
    if (nomes.has(n) || !isOurLink(link)) continue;
    if (dryRun) { console.log(`remover: ${link}`); continue; }
    fs.unlinkSync(link);
    resumo.removidos++;
  }
  for (const { name, dir } of lista) {
    const link = path.join(target, name);
    const real = fs.realpathSync(dir);
    let exists = false;
    try { fs.lstatSync(link); exists = true; } catch { /* livre */ }
    if (exists && !isOurLink(link)) {
      // Já existe uma skill própria com esse nome (pasta ou link de outra origem): não mexe.
      if (fs.realpathSync(link) !== real) resumo.ignorados.push(link);
      else resumo.iguais++;
      continue;
    }
    if (exists && fs.readlinkSync(link) === dir) { resumo.iguais++; continue; }
    if (dryRun) { console.log(`${exists ? 'atualizar' : 'criar'}: ${link} -> ${dir}`); continue; }
    if (exists) fs.unlinkSync(link);
    fs.symlinkSync(dir, link, 'dir');
    exists ? resumo.atualizados++ : resumo.criados++;
  }
}
console.log(`Skills sincronizadas em ${targets().join(', ')}: ${resumo.criados} criadas, ${resumo.atualizados} atualizadas, ${resumo.removidos} removidas, ${resumo.iguais} já em dia.`);
if (resumo.ignorados.length) console.log(`Mantidas (já existem com outra origem): ${resumo.ignorados.join(', ')}`);
