#!/usr/bin/env node
// Instalador automático das skills usadas pelo estúdio (HyperFrames, vturb,
// direct-response-copy, marketing-skills e marketing).
// É idempotente: se todas já estiverem instaladas, termina em milissegundos.
// Nunca falha o npm install se a máquina estiver offline ou sem git.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { listSkills } from './skills_kb.mjs';

const HOME = process.env.HOME || os.homedir();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLAUDE_SKILLS = path.join(HOME, '.claude', 'skills');

const REQUIRED_SKILLS = [
  'vturb',
  'direct-response-copy',
  'copywriting',
  'marketing:brand-review',
  'hyperframes',
];

function hasCmd(bin) {
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [bin], {
    encoding: 'utf8',
    timeout: 3000,
  });
  return r.status === 0 && Boolean((r.stdout || '').trim());
}

function run(cmd, args, { timeout = 120000, input } = {}) {
  return spawnSync(cmd, args, {
    encoding: 'utf8',
    timeout,
    input,
    stdio: input !== undefined ? ['pipe', 'pipe', 'pipe'] : 'pipe',
  });
}

function installVturb(log) {
  const dest = path.join(CLAUDE_SKILLS, 'vturb');
  if (fs.existsSync(path.join(dest, 'SKILL.md'))) return false;
  fs.mkdirSync(CLAUDE_SKILLS, { recursive: true });
  if (fs.existsSync(dest)) fs.rmSync(dest, { recursive: true, force: true });
  log('Instalando skill vturb...');
  const r = run('git', ['clone', '--depth', '1', 'https://github.com/Anselmofilho/ouro-vturb-skill.git', dest]);
  if (r.status !== 0) {
    if (fs.existsSync(dest)) fs.rmSync(dest, { recursive: true, force: true });
    throw new Error(r.stderr?.trim() || 'Falha ao clonar ouro-vturb-skill.');
  }
  return true;
}

function installDirectResponseCopy(log) {
  const dest = path.join(CLAUDE_SKILLS, 'direct-response-copy');
  if (fs.existsSync(path.join(dest, 'SKILL.md'))) return false;
  fs.mkdirSync(CLAUDE_SKILLS, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'drc-skill-'));
  try {
    log('Instalando skill direct-response-copy...');
    const c = run('git', [
      'clone', '--depth', '1', '--filter=blob:none', '--sparse',
      'https://github.com/felvieira/claude-skills-fv.git', tmp,
    ]);
    if (c.status !== 0) throw new Error(c.stderr?.trim() || 'Falha ao clonar direct-response-copy.');
    const sc = run('git', ['-C', tmp, 'sparse-checkout', 'set', 'skills/50-direct-response-copy']);
    if (sc.status !== 0) throw new Error(sc.stderr?.trim() || 'Falha no sparse-checkout.');
    const src = path.join(tmp, 'skills', '50-direct-response-copy');
    if (!fs.existsSync(path.join(src, 'SKILL.md'))) throw new Error('SKILL.md não encontrado em direct-response-copy.');
    if (fs.existsSync(dest)) fs.rmSync(dest, { recursive: true, force: true });
    fs.cpSync(src, dest, { recursive: true });
    return true;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function installMarketingSkills(log) {
  if (hasCmd('claude')) {
    log('Instalando plugin marketing-skills via Claude Code...');
    run('claude', ['plugin', 'marketplace', 'add', 'coreyhaines31/marketingskills']);
    const r = run('claude', ['plugin', 'install', 'marketing-skills@marketingskills']);
    if (r.status === 0) return true;
  }
  // Fallback sem Claude CLI: copia as skills de marketing direto para ~/.claude/skills/
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mkt-skills-'));
  try {
    log('Instalando marketing-skills em ~/.claude/skills...');
    const c = run('git', ['clone', '--depth', '1', 'https://github.com/coreyhaines31/marketingskills.git', tmp]);
    if (c.status !== 0) throw new Error(c.stderr?.trim() || 'Falha ao clonar marketingskills.');
    const skillsDir = path.join(tmp, 'skills');
    if (!fs.existsSync(skillsDir)) return false;
    fs.mkdirSync(CLAUDE_SKILLS, { recursive: true });
    for (const name of fs.readdirSync(skillsDir)) {
      const src = path.join(skillsDir, name);
      const dst = path.join(CLAUDE_SKILLS, name);
      if (fs.existsSync(path.join(src, 'SKILL.md')) && !fs.existsSync(dst)) {
        fs.cpSync(src, dst, { recursive: true });
      }
    }
    return true;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function installAnthropicMarketing(log) {
  if (hasCmd('claude')) {
    log('Instalando plugin marketing via Claude Code...');
    run('claude', ['plugin', 'marketplace', 'add', 'anthropics/knowledge-work-plugins']);
    const r = run('claude', ['plugin', 'install', 'marketing@knowledge-work-plugins']);
    if (r.status === 0) return true;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'anth-mkt-'));
  try {
    log('Instalando skills do pacote marketing em ~/.claude/skills...');
    const c = run('git', [
      'clone', '--depth', '1', '--filter=blob:none', '--sparse',
      'https://github.com/anthropics/knowledge-work-plugins.git', tmp,
    ]);
    if (c.status !== 0) throw new Error(c.stderr?.trim() || 'Falha ao clonar knowledge-work-plugins.');
    run('git', ['-C', tmp, 'sparse-checkout', 'set', 'marketing/skills']);
    const skillsDir = path.join(tmp, 'marketing', 'skills');
    if (!fs.existsSync(skillsDir)) return false;
    fs.mkdirSync(CLAUDE_SKILLS, { recursive: true });
    for (const name of fs.readdirSync(skillsDir)) {
      const src = path.join(skillsDir, name);
      const dst = path.join(CLAUDE_SKILLS, `marketing-${name}`);
      if (fs.existsSync(path.join(src, 'SKILL.md')) && !fs.existsSync(dst)) {
        fs.cpSync(src, dst, { recursive: true });
      }
    }
    return true;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function installHyperframesSkills(log) {
  if (fs.existsSync(path.join(CLAUDE_SKILLS, 'hyperframes', 'SKILL.md'))) return false;
  log('Instalando skills do HyperFrames...');
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const r = run(npx, ['--yes', 'hyperframes', 'skills', 'update'], { timeout: 180000, input: 'y\n' });
  return r.status === 0;
}

export function missingRequiredSkills() {
  const skills = listSkills();
  return REQUIRED_SKILLS.filter((name) => {
    if (skills.has(name)) return false;
    if (name.includes(':')) {
      const fallback = name.replace(':', '-');
      if (skills.has(fallback)) return false;
    }
    return true;
  });
}

export function ensureSkillsInstalled({ quiet = false, force = false } = {}) {
  if (process.env.CI === 'true' || process.env.SKIP_SKILLS_SETUP === '1') {
    return { skipped: true, installed: [], errors: [] };
  }
  const log = quiet ? () => {} : (msg) => console.log(`[setup:skills] ${msg}`);
  const missing = force ? [...REQUIRED_SKILLS] : missingRequiredSkills();
  if (!missing.length) {
    log('Todas as skills necessárias já estão instaladas.');
    return { skipped: false, installed: [], errors: [] };
  }
  if (!hasCmd('git')) {
    log('git não encontrado; pulando instalação automática das skills.');
    return { skipped: true, installed: [], errors: ['git não encontrado'] };
  }

  const installed = [];
  const errors = [];
  const tasks = [
    ['vturb', installVturb],
    ['direct-response-copy', installDirectResponseCopy],
    ['copywriting', installMarketingSkills],
    ['marketing:brand-review', installAnthropicMarketing],
    ['hyperframes', installHyperframesSkills],
  ];

  for (const [key, fn] of tasks) {
    if (!force && !missing.includes(key)) continue;
    try {
      if (fn(log)) installed.push(key);
    } catch (err) {
      errors.push(`${key}: ${err.message}`);
      if (!quiet) console.warn(`[setup:skills] Aviso (${key}): ${err.message}`);
    }
  }

  if (installed.length || force) {
    const syncScript = path.join(ROOT, 'scripts', 'skills_sync.mjs');
    if (fs.existsSync(syncScript)) {
      const sr = run(process.execPath, [syncScript], { timeout: 30000 });
      if (!quiet && sr.stdout) console.log(sr.stdout.trim());
    }
  }
  return { skipped: false, installed, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const quiet = process.argv.includes('--quiet');
  const force = process.argv.includes('--force');
  try {
    ensureSkillsInstalled({ quiet, force });
  } catch (err) {
    if (!quiet) console.warn(`[setup:skills] Aviso: ${err.message}`);
  }
}
