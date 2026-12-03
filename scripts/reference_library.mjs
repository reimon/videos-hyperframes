// Biblioteca central de vídeos de referência com histórico, deduplicação e rastreio de uso.
// Armazena tudo em library/references/ com índice central em library/references/index.json.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SAFE_ID_RE = /^[a-zA-Z0-9._-]+$/;

function slugPart(text, maxLen = 28) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
}

export function getLibraryPaths(root) {
  const libraryDir = path.join(root, 'library', 'references');
  const indexPath = path.join(libraryDir, 'index.json');
  return { libraryDir, indexPath };
}

export function computeBufferHash(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function computeFileHash(filePath) {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.allocUnsafe(65536);
    let bytesRead = 0;
    while ((bytesRead = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
      hash.update(buf.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex');
}

export function parseCanonicalUrl(rawUrl) {
  const input = String(rawUrl ?? '').trim();
  if (!input || !/^https?:\/\//i.test(input)) return null;
  let u;
  try {
    u = new URL(input);
  } catch {
    return null;
  }

  const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  const pathname = u.pathname.replace(/\/+$/, '');

  // Instagram: /reel/CODE, /reels/CODE, /p/CODE, /tv/CODE
  if (host === 'instagram.com' || host.endsWith('.instagram.com')) {
    const m = pathname.match(/^\/(?:reels?|p|tv)\/([A-Za-z0-9_-]+)/);
    if (m) {
      const code = m[1];
      return {
        platform: 'instagram',
        platformId: code,
        canonicalKey: `instagram:${code}`,
        canonicalUrl: `https://www.instagram.com/reel/${code}/`,
      };
    }
  }

  // YouTube: /watch?v=ID, youtu.be/ID, /shorts/ID
  if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be') {
    let id = '';
    if (host === 'youtu.be') {
      const m = pathname.match(/^\/([A-Za-z0-9_-]{6,})/);
      if (m) id = m[1];
    } else if (pathname === '/watch') {
      id = u.searchParams.get('v') || '';
    } else {
      const m = pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{6,})/);
      if (m) id = m[1];
    }
    if (id) {
      return {
        platform: 'youtube',
        platformId: id,
        canonicalKey: `youtube:${id}`,
        canonicalUrl: pathname.startsWith('/shorts/')
          ? `https://www.youtube.com/shorts/${id}`
          : `https://www.youtube.com/watch?v=${id}`,
      };
    }
  }

  // TikTok: /@user/video/ID ou /video/ID
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    const m = pathname.match(/\/video\/(\d+)/);
    if (m) {
      const id = m[1];
      return {
        platform: 'tiktok',
        platformId: id,
        canonicalKey: `tiktok:${id}`,
        canonicalUrl: `https://www.tiktok.com${pathname}`,
      };
    }
  }

  // X / Twitter: /user/status/ID
  if (host === 'x.com' || host === 'twitter.com') {
    const m = pathname.match(/\/status\/(\d+)/);
    if (m) {
      const id = m[1];
      return {
        platform: 'x',
        platformId: id,
        canonicalKey: `x:${id}`,
        canonicalUrl: `https://x.com${pathname}`,
      };
    }
  }

  // Fallback: normaliza URL removendo parâmetros de rastreio comuns
  const trackingKeys = new Set([
    'igsh', 'igshid', 'fbclid', 'gclid', 'si', 's', 't', 'feature', 'ref', 'src', 'share', 'is_from_webapp', 'sender_device',
  ]);
  const keptParams = [];
  for (const [k, v] of u.searchParams.entries()) {
    if (k.toLowerCase().startsWith('utm_') || trackingKeys.has(k.toLowerCase())) continue;
    keptParams.push([k, v]);
  }
  keptParams.sort((a, b) => a[0].localeCompare(b[0]));
  const queryStr = keptParams.length ? `?${new URLSearchParams(keptParams).toString()}` : '';
  const normalizedUrl = `https://${host}${pathname}${queryStr}`;
  const urlHash = crypto.createHash('sha256').update(normalizedUrl).digest('hex').slice(0, 16);

  return {
    platform: host.includes('instagram') ? 'instagram'
      : host.includes('tiktok') ? 'tiktok'
      : host.includes('youtube') ? 'youtube'
      : host.includes('linkedin') ? 'linkedin'
      : 'web',
    platformId: urlHash,
    canonicalKey: `url:${urlHash}`,
    canonicalUrl: normalizedUrl,
  };
}

export function extractInfoJsonMetadata(infoJsonPath) {
  if (!infoJsonPath || !fs.existsSync(infoJsonPath)) return {};
  try {
    const raw = JSON.parse(fs.readFileSync(infoJsonPath, 'utf8'));
    const extractor = String(raw.extractor_key || raw.extractor || '').toLowerCase();
    let platform = null;
    if (extractor.includes('instagram')) platform = 'instagram';
    else if (extractor.includes('youtube')) platform = 'youtube';
    else if (extractor.includes('tiktok')) platform = 'tiktok';
    else if (extractor.includes('twitter') || extractor === 'x') platform = 'x';
    else if (extractor.includes('linkedin')) platform = 'linkedin';
    else if (extractor) platform = slugPart(extractor, 20) || 'web';

    const uploadDateRaw = String(raw.upload_date || '');
    const uploadDate = /^\d{8}$/.test(uploadDateRaw)
      ? `${uploadDateRaw.slice(0, 4)}-${uploadDateRaw.slice(4, 6)}-${uploadDateRaw.slice(6, 8)}`
      : null;

    const likes = Number.isFinite(Number(raw.like_count)) ? Number(raw.like_count) : null;
    const comments = Number.isFinite(Number(raw.comment_count)) ? Number(raw.comment_count) : null;
    const views = Number.isFinite(Number(raw.view_count)) ? Number(raw.view_count) : null;

    return {
      platform,
      platformId: raw.id ? String(raw.id) : null,
      webpageUrl: raw.webpage_url ? String(raw.webpage_url) : null,
      title: String(raw.title || raw.fulltitle || '').trim(),
      author: String(raw.uploader || raw.creator || raw.channel || '').trim() || null,
      authorHandle: String(raw.channel || raw.uploader_id || '').trim() || null,
      postCaption: String(raw.description || '').trim(),
      uploadDate,
      metrics: { likes, comments, views },
    };
  } catch {
    return {};
  }
}

export function readLibraryIndex(root) {
  const { libraryDir, indexPath } = getLibraryPaths(root);
  fs.mkdirSync(libraryDir, { recursive: true });
  if (!fs.existsSync(indexPath)) {
    return { version: 1, updatedAt: new Date().toISOString(), items: [] };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
    if (parsed && Array.isArray(parsed.items)) return parsed;
  } catch {
    // fallback para reconstruir
  }
  return { version: 1, updatedAt: new Date().toISOString(), items: [] };
}

export function writeLibraryIndex(root, index) {
  const { libraryDir, indexPath } = getLibraryPaths(root);
  fs.mkdirSync(libraryDir, { recursive: true });
  const payload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    items: Array.isArray(index.items) ? index.items : [],
  };
  fs.writeFileSync(indexPath, JSON.stringify(payload, null, 2) + '\n');
  return payload;
}

export function buildRefFolderRelDir({ platform = 'upload', platformId = '', authorHandle = '', title = '', fileHash = '' }) {
  const safePlatform = slugPart(platform, 20) || 'upload';
  const idPart = (platformId && SAFE_ID_RE.test(platformId) ? platformId : '') || (fileHash ? fileHash.slice(0, 12) : Date.now().toString(36));
  const labelPart = slugPart(authorHandle || title, 28);
  const folderName = labelPart ? `${idPart}-${labelPart}` : idPart;
  return path.join(safePlatform, folderName);
}

export function makeRefId({ platform = 'upload', platformId = '', fileHash = '' }) {
  const safePlatform = slugPart(platform, 16) || 'upload';
  const idPart = (platformId && SAFE_ID_RE.test(platformId) ? platformId : '') || (fileHash ? fileHash.slice(0, 12) : Date.now().toString(36));
  return `${safePlatform}-${idPart}`;
}

export function hydrateReferenceItem(root, item) {
  if (!item) return null;
  const { libraryDir } = getLibraryPaths(root);
  const absDir = item.relDir ? path.join(libraryDir, item.relDir) : null;
  const videoPath = absDir && item.videoFile ? path.join(absDir, item.videoFile) : (item.videoPath || null);
  const thumbPath = absDir && item.thumbFile ? path.join(absDir, item.thumbFile) : null;
  const videoExists = Boolean(videoPath && fs.existsSync(videoPath));
  const thumbExists = Boolean(thumbPath && fs.existsSync(thumbPath));

  return {
    ...item,
    videoPath,
    videoExists,
    thumbUrl: thumbExists ? `/api/library/references/${encodeURIComponent(item.refId)}/thumb` : null,
    videoUrl: videoExists ? `/api/library/references/${encodeURIComponent(item.refId)}/video` : null,
    tags: Array.isArray(item.tags) ? item.tags : [],
    usedInProjects: Array.isArray(item.usedInProjects) ? item.usedInProjects : [],
    savedTranslations: Array.isArray(item.savedTranslations) ? item.savedTranslations : [],
    metrics: item.metrics || { likes: null, comments: null, views: null },
  };
}

export function readThumbnailDataUrl(root, item) {
  if (!item) return null;
  const { libraryDir } = getLibraryPaths(root);
  const thumbPath = item.relDir && item.thumbFile
    ? path.join(libraryDir, item.relDir, item.thumbFile)
    : null;
  if (thumbPath && fs.existsSync(thumbPath)) {
    try {
      const b64 = fs.readFileSync(thumbPath).toString('base64');
      return `data:image/jpeg;base64,${b64}`;
    } catch {
      return null;
    }
  }
  return null;
}

export function findReferenceByUrl(root, rawUrl) {
  const parsed = parseCanonicalUrl(rawUrl);
  if (!parsed) return null;
  const idx = readLibraryIndex(root);
  const found = idx.items.find((it) =>
    it.canonicalKey === parsed.canonicalKey
    || (it.sourceUrl && parseCanonicalUrl(it.sourceUrl)?.canonicalKey === parsed.canonicalKey)
  );
  if (!found) return null;
  const hydrated = hydrateReferenceItem(root, found);
  return hydrated?.videoExists ? hydrated : null;
}

export function findReferenceByCanonicalKey(root, canonicalKey) {
  if (!canonicalKey) return null;
  const idx = readLibraryIndex(root);
  const found = idx.items.find((it) => it.canonicalKey === canonicalKey);
  if (!found) return null;
  const hydrated = hydrateReferenceItem(root, found);
  return hydrated?.videoExists ? hydrated : null;
}

export function findReferenceByHash(root, fileHash) {
  if (!fileHash) return null;
  const idx = readLibraryIndex(root);
  const found = idx.items.find((it) => it.fileHash === fileHash);
  if (!found) return null;
  const hydrated = hydrateReferenceItem(root, found);
  return hydrated?.videoExists ? hydrated : null;
}

export function getReferenceById(root, refId) {
  if (!refId || !SAFE_ID_RE.test(refId)) return null;
  const idx = readLibraryIndex(root);
  const found = idx.items.find((it) => it.refId === refId);
  if (found) return hydrateReferenceItem(root, found);

  // Fallback de compatibilidade para pastas antigas em work/clone-inbox/<refId>
  const legacyPath = path.join(root, 'work', 'clone-inbox', refId, 'analysis.json');
  if (fs.existsSync(legacyPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(legacyPath, 'utf8'));
      return {
        ...meta,
        videoExists: Boolean(meta.videoPath && fs.existsSync(meta.videoPath)),
        tags: [],
        usedInProjects: [],
      };
    } catch {
      return null;
    }
  }
  return null;
}

export function upsertReferenceItem(root, item) {
  const { libraryDir } = getLibraryPaths(root);
  const idx = readLibraryIndex(root);
  const now = new Date().toISOString();

  // Remove campos efêmeros antes de persistir no JSON
  const clean = {
    refId: item.refId,
    canonicalKey: item.canonicalKey,
    platform: item.platform || 'upload',
    platformId: item.platformId || null,
    sourceKind: item.sourceKind || 'upload',
    sourceUrl: item.sourceUrl || null,
    fileHash: item.fileHash || null,
    fileSizeBytes: Number(item.fileSizeBytes || 0),
    relDir: item.relDir,
    videoFile: item.videoFile || 'source.mp4',
    thumbFile: item.thumbFile || null,
    title: item.title || item.suggestedSlug || item.refId,
    suggestedSlug: item.suggestedSlug || 'video-clonado',
    author: item.author || null,
    authorHandle: item.authorHandle || null,
    uploadDate: item.uploadDate || null,
    metrics: item.metrics || { likes: null, comments: null, views: null },
    duration: Number(item.duration || 0),
    width: Number(item.width || 0),
    height: Number(item.height || 0),
    hasAudio: Boolean(item.hasAudio),
    language: item.language || 'auto',
    transcript: String(item.transcript || ''),
    postCaption: String(item.postCaption || ''),
    wordCount: Number(item.wordCount || 0),
    estimatedScenes: Number(item.estimatedScenes || 4),
    tags: Array.isArray(item.tags) ? item.tags : [],
    notes: String(item.notes || ''),
    favorite: Boolean(item.favorite),
    savedTranslations: Array.isArray(item.savedTranslations) ? item.savedTranslations : [],
    usedInProjects: Array.isArray(item.usedInProjects) ? item.usedInProjects : [],
    savedAt: item.savedAt || now,
    lastUsedAt: item.lastUsedAt || now,
    analyzedAt: item.analyzedAt || now,
  };

  const existingIdx = idx.items.findIndex((it) => it.refId === clean.refId || (clean.canonicalKey && it.canonicalKey === clean.canonicalKey));
  if (existingIdx >= 0) {
    const prev = idx.items[existingIdx];
    clean.savedAt = prev.savedAt || clean.savedAt;
    clean.tags = clean.tags.length ? clean.tags : (prev.tags || []);
    clean.notes = clean.notes || prev.notes || '';
    clean.favorite = item.favorite !== undefined ? Boolean(item.favorite) : Boolean(prev.favorite);
    clean.usedInProjects = prev.usedInProjects?.length
      ? mergeUsedProjects(prev.usedInProjects, clean.usedInProjects)
      : clean.usedInProjects;
    clean.savedTranslations = prev.savedTranslations?.length
      ? prev.savedTranslations
      : clean.savedTranslations;
    idx.items[existingIdx] = clean;
  } else {
    idx.items.unshift(clean);
  }

  writeLibraryIndex(root, idx);

  if (clean.relDir) {
    const metaPath = path.join(libraryDir, clean.relDir, 'meta.json');
    fs.mkdirSync(path.dirname(metaPath), { recursive: true });
    fs.writeFileSync(metaPath, JSON.stringify(clean, null, 2) + '\n');
  }

  return hydrateReferenceItem(root, clean);
}

function mergeUsedProjects(a = [], b = []) {
  const bySlug = new Map();
  for (const item of [...a, ...b]) {
    if (!item?.slug) continue;
    bySlug.set(item.slug, item);
  }
  return Array.from(bySlug.values());
}

export function listReferences(root, filters = {}) {
  const idx = readLibraryIndex(root);
  const q = String(filters.q || '').trim().toLowerCase();
  const platform = String(filters.platform || 'all').trim().toLowerCase();
  const language = String(filters.language || 'all').trim().toLowerCase();
  const used = String(filters.used || 'all').trim().toLowerCase(); // 'all' | 'used' | 'unused'
  const favoriteOnly = Boolean(filters.favorite);
  const tag = String(filters.tag || '').trim().toLowerCase();

  let items = idx.items
    .map((it) => hydrateReferenceItem(root, it))
    .filter((it) => it && it.videoExists);

  if (platform && platform !== 'all') {
    items = items.filter((it) => String(it.platform || '').toLowerCase() === platform);
  }
  if (language && language !== 'all') {
    items = items.filter((it) => String(it.language || '').toLowerCase() === language);
  }
  if (used === 'used') {
    items = items.filter((it) => (it.usedInProjects || []).length > 0);
  } else if (used === 'unused') {
    items = items.filter((it) => (it.usedInProjects || []).length === 0);
  }
  if (favoriteOnly) {
    items = items.filter((it) => it.favorite);
  }
  if (tag) {
    items = items.filter((it) => (it.tags || []).some((t) => String(t).toLowerCase() === tag));
  }
  if (q) {
    items = items.filter((it) => {
      const hay = [
        it.title,
        it.author,
        it.authorHandle,
        it.platform,
        it.sourceUrl,
        it.transcript,
        it.postCaption,
        it.notes,
        ...(it.tags || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  // Ordena por favoritos (opcional) ou mais recentes primeiro
  items.sort((a, b) => {
    const da = Date.parse(a.lastUsedAt || a.savedAt || 0);
    const db = Date.parse(b.lastUsedAt || b.savedAt || 0);
    return db - da;
  });

  // Estatísticas globais da biblioteca (antes dos filtros de busca)
  const allValid = idx.items.map((it) => hydrateReferenceItem(root, it)).filter((it) => it && it.videoExists);
  const platforms = Array.from(new Set(allValid.map((it) => it.platform).filter(Boolean))).sort();
  const languages = Array.from(new Set(allValid.map((it) => it.language).filter(Boolean))).sort();
  const allTags = Array.from(new Set(allValid.flatMap((it) => it.tags || []).filter(Boolean))).sort();
  const totalBytes = allValid.reduce((acc, it) => acc + Number(it.fileSizeBytes || 0), 0);

  return {
    items,
    totalCount: allValid.length,
    filteredCount: items.length,
    totalBytes,
    platforms,
    languages,
    tags: allTags,
  };
}

export function updateReferenceMeta(root, refId, patch = {}) {
  if (!refId || !SAFE_ID_RE.test(refId)) return null;
  const idx = readLibraryIndex(root);
  const i = idx.items.findIndex((it) => it.refId === refId);
  if (i < 0) return null;

  const cur = { ...idx.items[i] };
  if (typeof patch.title === 'string' && patch.title.trim()) cur.title = patch.title.trim();
  if (typeof patch.notes === 'string') cur.notes = patch.notes;
  if (typeof patch.favorite === 'boolean') cur.favorite = patch.favorite;
  if (Array.isArray(patch.tags)) {
    cur.tags = Array.from(new Set(patch.tags.map((t) => String(t).trim()).filter(Boolean))).slice(0, 20);
  }
  if (typeof patch.transcript === 'string') {
    cur.transcript = patch.transcript.trim();
    cur.wordCount = cur.transcript ? cur.transcript.split(/\s+/).filter(Boolean).length : 0;
  }
  if (patch.translation && typeof patch.translation.text === 'string' && patch.translation.text.trim()) {
    const lang = String(patch.translation.language || 'Português (Brasil)').trim();
    const list = Array.isArray(cur.savedTranslations) ? cur.savedTranslations.filter((x) => x.language !== lang) : [];
    list.unshift({ language: lang, text: patch.translation.text.trim(), savedAt: new Date().toISOString() });
    cur.savedTranslations = list.slice(0, 5);
  }
  if (patch.touchLastUsed) {
    cur.lastUsedAt = new Date().toISOString();
  }

  idx.items[i] = cur;
  writeLibraryIndex(root, idx);

  const { libraryDir } = getLibraryPaths(root);
  if (cur.relDir) {
    const metaPath = path.join(libraryDir, cur.relDir, 'meta.json');
    if (fs.existsSync(path.dirname(metaPath))) {
      fs.writeFileSync(metaPath, JSON.stringify(cur, null, 2) + '\n');
    }
  }
  return hydrateReferenceItem(root, cur);
}

export function recordReferenceUsage(root, refId, { slug, brand = '', mode = '' }) {
  if (!refId || !slug) return null;
  const idx = readLibraryIndex(root);
  const i = idx.items.findIndex((it) => it.refId === refId);
  if (i < 0) return null;

  const cur = { ...idx.items[i] };
  const entry = {
    slug,
    brand: brand || null,
    mode: mode || null,
    createdAt: new Date().toISOString(),
  };
  cur.usedInProjects = mergeUsedProjects(cur.usedInProjects || [], [entry]);
  cur.lastUsedAt = entry.createdAt;
  idx.items[i] = cur;
  writeLibraryIndex(root, idx);

  const { libraryDir } = getLibraryPaths(root);
  if (cur.relDir) {
    const metaPath = path.join(libraryDir, cur.relDir, 'meta.json');
    if (fs.existsSync(path.dirname(metaPath))) {
      fs.writeFileSync(metaPath, JSON.stringify(cur, null, 2) + '\n');
    }
  }
  return hydrateReferenceItem(root, cur);
}

export function deleteReference(root, refId) {
  if (!refId || !SAFE_ID_RE.test(refId)) return { ok: false, error: 'ID inválido.' };
  const idx = readLibraryIndex(root);
  const i = idx.items.findIndex((it) => it.refId === refId);
  if (i < 0) return { ok: false, error: 'Referência não encontrada.' };

  const [removed] = idx.items.splice(i, 1);
  writeLibraryIndex(root, idx);

  const { libraryDir } = getLibraryPaths(root);
  if (removed.relDir) {
    const absDir = path.resolve(libraryDir, removed.relDir);
    if (absDir.startsWith(path.resolve(libraryDir) + path.sep) && fs.existsSync(absDir)) {
      fs.rmSync(absDir, { recursive: true, force: true });
    }
  }
  return { ok: true, deletedRefId: refId };
}

export function migrateLegacyCloneInbox(root, { removeMigrated = true } = {}) {
  const inboxDir = path.join(root, 'work', 'clone-inbox');
  if (!fs.existsSync(inboxDir)) return { migrated: 0, deduplicated: 0, skipped: 0 };

  const { libraryDir } = getLibraryPaths(root);
  fs.mkdirSync(libraryDir, { recursive: true });

  const entries = fs.readdirSync(inboxDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith('ref-'))
    .sort((a, b) => a.name.localeCompare(b.name));

  let migrated = 0;
  let deduplicated = 0;
  let skipped = 0;

  for (const dirent of entries) {
    const oldDir = path.join(inboxDir, dirent.name);
    const analysisPath = path.join(oldDir, 'analysis.json');
    const mp4Name = fs.readdirSync(oldDir).find((f) => /\.(mp4|mov|webm|mkv)$/i.test(f));
    if (!mp4Name || !fs.existsSync(analysisPath)) {
      skipped++;
      continue;
    }

    try {
      const oldMeta = JSON.parse(fs.readFileSync(analysisPath, 'utf8'));
      const oldVideoPath = path.join(oldDir, mp4Name);
      const fileHash = computeFileHash(oldVideoPath);
      const fileSizeBytes = fs.statSync(oldVideoPath).size;

      const infoFile = fs.readdirSync(oldDir).find((f) => f.endsWith('.info.json'));
      const infoMeta = infoFile ? extractInfoJsonMetadata(path.join(oldDir, infoFile)) : {};
      const parsedUrl = oldMeta.sourceUrl ? parseCanonicalUrl(oldMeta.sourceUrl) : null;

      const platform = infoMeta.platform || parsedUrl?.platform || (oldMeta.sourceKind === 'url' ? 'web' : 'upload');
      const platformId = infoMeta.platformId || parsedUrl?.platformId || null;
      const canonicalKey = platformId && platform !== 'upload'
        ? `${platform}:${platformId}`
        : (parsedUrl?.canonicalKey || `file:${fileHash.slice(0, 24)}`);

      // Já existe na biblioteca?
      const existing = findReferenceByCanonicalKey(root, canonicalKey) || findReferenceByHash(root, fileHash);
      if (existing) {
        deduplicated++;
        if (removeMigrated) fs.rmSync(oldDir, { recursive: true, force: true });
        continue;
      }

      const refId = makeRefId({ platform, platformId, fileHash });
      const relDir = buildRefFolderRelDir({
        platform,
        platformId,
        authorHandle: infoMeta.authorHandle || infoMeta.author || '',
        title: infoMeta.title || oldMeta.title || '',
        fileHash,
      });
      const destDir = path.join(libraryDir, relDir);
      fs.mkdirSync(destDir, { recursive: true });

      const ext = path.extname(mp4Name).toLowerCase() || '.mp4';
      const videoFile = `source${ext}`;
      fs.copyFileSync(oldVideoPath, path.join(destDir, videoFile));

      let thumbFile = null;
      const oldThumb = path.join(oldDir, 'thumb.jpg');
      if (fs.existsSync(oldThumb)) {
        thumbFile = 'thumb.jpg';
        fs.copyFileSync(oldThumb, path.join(destDir, thumbFile));
      }

      if (infoFile) {
        fs.copyFileSync(path.join(oldDir, infoFile), path.join(destDir, 'source.info.json'));
      }

      const oldTranscriptJson = path.join(oldDir, 'ref-audio.json');
      if (fs.existsSync(oldTranscriptJson)) {
        fs.copyFileSync(oldTranscriptJson, path.join(destDir, 'transcript.json'));
      }

      upsertReferenceItem(root, {
        refId,
        canonicalKey,
        platform,
        platformId,
        sourceKind: oldMeta.sourceKind || 'url',
        sourceUrl: infoMeta.webpageUrl || parsedUrl?.canonicalUrl || oldMeta.sourceUrl || null,
        fileHash,
        fileSizeBytes,
        relDir,
        videoFile,
        thumbFile,
        title: infoMeta.title || oldMeta.title || refId,
        suggestedSlug: oldMeta.suggestedSlug || slugPart(infoMeta.title || oldMeta.title || 'video-clonado', 38) || 'video-clonado',
        author: infoMeta.author || null,
        authorHandle: infoMeta.authorHandle || null,
        uploadDate: infoMeta.uploadDate || null,
        metrics: infoMeta.metrics || { likes: null, comments: null, views: null },
        duration: oldMeta.duration || 0,
        width: oldMeta.width || 0,
        height: oldMeta.height || 0,
        hasAudio: Boolean(oldMeta.hasAudio),
        language: oldMeta.language || 'auto',
        transcript: oldMeta.transcript || '',
        postCaption: infoMeta.postCaption || '',
        wordCount: oldMeta.wordCount || 0,
        estimatedScenes: oldMeta.estimatedScenes || 4,
        savedAt: oldMeta.analyzedAt || new Date().toISOString(),
        lastUsedAt: oldMeta.analyzedAt || new Date().toISOString(),
        analyzedAt: oldMeta.analyzedAt || new Date().toISOString(),
      });

      migrated++;
      if (removeMigrated) fs.rmSync(oldDir, { recursive: true, force: true });
    } catch {
      skipped++;
    }
  }

  return { migrated, deduplicated, skipped };
}
