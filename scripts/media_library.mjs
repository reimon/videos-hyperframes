// Gerenciamento de mídia do painel: upload direto, listagem visual de assets,
// importação da biblioteca compartilhada (library/) e busca automática de B-Roll.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { prepProjectMedia } from './media_prep.mjs';

const slugify = (name) =>
  String(name || 'midia')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'midia';

function classifyExt(ext) {
  const e = ext.toLowerCase();
  if (['.mp4', '.mov', '.webm', '.mkv'].includes(e)) return 'video';
  if (['.png', '.jpg', '.jpeg', '.webp', '.svg'].includes(e)) return 'image';
  if (['.mp3', '.wav', '.m4a', '.ogg'].includes(e)) return 'audio';
  return 'other';
}

export function listProjectMediaDetailed(projectDir) {
  const assetsDir = path.join(projectDir, 'assets');
  if (!fs.existsSync(assetsDir)) return [];
  const items = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'vendor' || entry.name === 'fonts') continue;
        walk(full);
      } else {
        const ext = path.extname(entry.name);
        const kind = classifyExt(ext);
        if (kind === 'other') continue;
        const stat = fs.statSync(full);
        const rel = path.relative(projectDir, full).split(path.sep).join('/');
        items.push({
          path: rel,
          name: entry.name,
          folder: path.dirname(rel),
          kind,
          sizeBytes: stat.size,
          sizeMB: Math.round((stat.size / (1024 * 1024)) * 100) / 100,
          updatedAt: stat.mtime.toISOString(),
        });
      }
    }
  };
  walk(assetsDir);
  return items.sort((a, b) => a.path.localeCompare(b.path));
}

export function listSharedLibrary(root) {
  const libDir = path.join(root, 'library');
  if (!fs.existsSync(libDir)) return [];
  const items = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const kind = classifyExt(path.extname(entry.name));
        if (kind === 'other') continue;
        const stat = fs.statSync(full);
        const rel = path.relative(libDir, full).split(path.sep).join('/');
        items.push({
          path: rel,
          name: entry.name,
          kind,
          sizeMB: Math.round((stat.size / (1024 * 1024)) * 100) / 100,
        });
      }
    }
  };
  walk(libDir);
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export function saveUploadedAsset(projectDir, fileName, buffer, category = 'broll') {
  const ext = path.extname(fileName || '').toLowerCase() || '.bin';
  const base = slugify(path.basename(fileName || 'upload', ext));
  const kind = classifyExt(ext);
  const safeCat = ['broll', 'screens', 'audio'].includes(category) ? category : (kind === 'image' ? 'screens' : kind === 'audio' ? 'audio' : 'broll');

  if (safeCat === 'broll' && kind === 'video') {
    const tmpDir = path.join(projectDir, 'work', 'uploads');
    fs.mkdirSync(tmpDir, { recursive: true });
    const tmpPath = path.join(tmpDir, `${base}${ext}`);
    fs.writeFileSync(tmpPath, buffer);
    const prep = prepProjectMedia(projectDir, tmpPath, { name: base, subdir: 'broll', fps: 30, gop: 15 });
    fs.rmSync(tmpPath, { force: true });
    return {
      ok: true,
      relativePath: prep.relativePath,
      normalized: true,
      meta: prep,
    };
  }

  const destDir = path.join(projectDir, 'assets', safeCat);
  fs.mkdirSync(destDir, { recursive: true });
  const finalName = `${base}${ext}`;
  const destPath = path.join(destDir, finalName);
  fs.writeFileSync(destPath, buffer);
  return {
    ok: true,
    relativePath: path.posix.join('assets', safeCat, finalName),
    normalized: false,
    sizeBytes: buffer.length,
  };
}

export function importFromSharedLibrary(root, projectDir, libraryRelPath) {
  const libDir = path.resolve(root, 'library');
  const srcPath = path.resolve(libDir, libraryRelPath);
  if (!srcPath.startsWith(libDir + path.sep) || !fs.existsSync(srcPath)) {
    throw new Error('Arquivo da biblioteca não encontrado.');
  }
  const ext = path.extname(srcPath).toLowerCase();
  const base = slugify(path.basename(srcPath, ext));
  const kind = classifyExt(ext);
  if (kind === 'video') {
    const prep = prepProjectMedia(projectDir, srcPath, { name: base, subdir: 'broll', fps: 30, gop: 15 });
    return { ok: true, relativePath: prep.relativePath, normalized: true, meta: prep };
  }
  const sub = kind === 'audio' ? 'audio' : 'screens';
  const destDir = path.join(projectDir, 'assets', sub);
  fs.mkdirSync(destDir, { recursive: true });
  const destPath = path.join(destDir, `${base}${ext}`);
  fs.copyFileSync(srcPath, destPath);
  return { ok: true, relativePath: path.posix.join('assets', sub, `${base}${ext}`), normalized: false };
}

export function fetchAndPrepBroll(root, projectDir, query, orientation = 'portrait', duration = 6) {
  return new Promise((resolve) => {
    const cleanQuery = String(query ?? '').trim();
    if (!cleanQuery) {
      resolve({ ok: false, error: 'Informe um termo de busca para o B-Roll.' });
      return;
    }
    const name = slugify(cleanQuery);
    const workDir = path.join(projectDir, 'work', 'broll-raw');
    fs.mkdirSync(workDir, { recursive: true });
    const rawOut = path.join(workDir, `${name}.mp4`);
    const script = path.join(root, 'scripts', 'fetch_broll.py');
    const args = [
      script,
      '--query', cleanQuery,
      '--orientation', orientation === 'landscape' ? 'landscape' : 'portrait',
      '--duration', String(Number(duration) || 6),
      '--output', rawOut,
    ];
    const child = spawn('python3', args, { cwd: root, env: process.env });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('close', (code) => {
      if (code !== 0 || !fs.existsSync(rawOut)) {
        resolve({ ok: false, error: stderr.trim() || stdout.trim() || 'Falha ao buscar B-Roll.' });
        return;
      }
      try {
        const prep = prepProjectMedia(projectDir, rawOut, { name, subdir: 'broll', fps: 30, gop: 15 });
        fs.rmSync(rawOut, { force: true });
        resolve({ ok: true, relativePath: prep.relativePath, meta: prep, stdout });
      } catch (err) {
        resolve({ ok: false, error: err.message });
      }
    });
  });
}
