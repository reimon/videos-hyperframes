// Sistema de Brand Kits (kits de marca multimarca) para o estúdio.
// Permite listar, validar e aplicar paletas, badges, séries, estilos de legenda
// e presets de áudio sem sobrescrever cenas ou legendas de um projeto.
import fs from 'node:fs';
import path from 'node:path';

const HEX_RE = /^#[0-9a-f]{6}$/i;
const VALID_AUDIO_PRESETS = new Set(['editorial', 'anuncio', 'podcast', 'dinamico']);

export function brandsDir(root) {
  return path.join(root, 'brands');
}

export function validateBrand(brand, sourceLabel = 'brand') {
  if (!brand || typeof brand !== 'object') {
    throw new Error(`${sourceLabel}: formato de Brand Kit inválido.`);
  }
  const id = String(brand.id ?? '').trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error(`${sourceLabel}: id inválido ("${id}"). Use minúsculas, números e hífens.`);
  }
  const theme = brand.theme ?? {};
  for (const key of ['background', 'foreground', 'accent', 'secondary']) {
    if (!HEX_RE.test(String(theme[key] ?? ''))) {
      throw new Error(`${sourceLabel}: cor theme.${key} inválida ("${theme[key]}"). Use hexadecimal #RRGGBB.`);
    }
  }
  if (brand.audioPreset && !VALID_AUDIO_PRESETS.has(brand.audioPreset)) {
    throw new Error(`${sourceLabel}: audioPreset inválido ("${brand.audioPreset}").`);
  }
  return {
    id,
    name: String(brand.name ?? id),
    description: String(brand.description ?? ''),
    badge: String(brand.badge ?? id.toUpperCase()),
    series: String(brand.series ?? ''),
    audioPreset: brand.audioPreset ?? 'editorial',
    theme: {
      background: theme.background,
      foreground: theme.foreground,
      accent: theme.accent,
      secondary: theme.secondary,
    },
    captionStyle: brand.captionStyle && typeof brand.captionStyle === 'object' ? { ...brand.captionStyle } : null,
    motion: brand.motion && typeof brand.motion === 'object' ? { ...brand.motion } : null,
    fontFile: brand.fontFile ? String(brand.fontFile) : null,
    siteUrl: brand.siteUrl ? String(brand.siteUrl).trim() : '',
    logoFile: brand.logoFile ? String(brand.logoFile).trim() : '',
    logoUrl: brand.logoUrl ? String(brand.logoUrl).trim() : '',
    businessSummary: brand.businessSummary ? String(brand.businessSummary).trim() : '',
    audience: brand.audience ? String(brand.audience).trim() : '',
    tone: brand.tone ? String(brand.tone).trim() : '',
    keywords: Array.isArray(brand.keywords) ? brand.keywords.map((k) => String(k).trim()).filter(Boolean) : [],
  };
}

export function listBrands(root) {
  const dir = brandsDir(root);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => {
      const full = path.join(dir, file);
      const raw = JSON.parse(fs.readFileSync(full, 'utf8'));
      return validateBrand(raw, file);
    });
}

export function loadBrand(root, brandId) {
  const cleanId = String(brandId ?? '').trim().toLowerCase();
  if (!cleanId) throw new Error('Informe o identificador do Brand Kit (ex.: kaiketsu, 7mova, reconecta50).');
  const file = path.join(brandsDir(root), `${cleanId}.json`);
  if (!fs.existsSync(file)) {
    const avail = listBrands(root).map((b) => b.id).join(', ') || 'nenhum';
    throw new Error(`Brand Kit não encontrado: "${cleanId}". Disponíveis: ${avail}.`);
  }
  return validateBrand(JSON.parse(fs.readFileSync(file, 'utf8')), `${cleanId}.json`);
}

export function saveBrand(root, rawBrand) {
  const normalized = {
    ...(rawBrand && typeof rawBrand === 'object' ? rawBrand : {}),
    id: String(rawBrand?.id ?? '').trim().toLowerCase(),
  };
  const brand = validateBrand(normalized, `${normalized.id || 'brand'}.json`);
  const dir = brandsDir(root);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${brand.id}.json`);
  const out = {
    id: brand.id,
    name: brand.name,
    description: brand.description,
    badge: brand.badge,
    series: brand.series,
    audioPreset: brand.audioPreset,
    theme: brand.theme,
  };
  if (brand.captionStyle) out.captionStyle = brand.captionStyle;
  if (brand.motion) out.motion = brand.motion;
  if (brand.fontFile) out.fontFile = brand.fontFile;
  if (brand.siteUrl) out.siteUrl = brand.siteUrl;
  if (brand.logoFile) out.logoFile = brand.logoFile;
  if (brand.logoUrl) out.logoUrl = brand.logoUrl;
  if (brand.businessSummary) out.businessSummary = brand.businessSummary;
  if (brand.audience) out.audience = brand.audience;
  if (brand.tone) out.tone = brand.tone;
  if (brand.keywords?.length) out.keywords = brand.keywords;
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
  return brand;
}

export function applyBrandToProject(root, projectDir, brandId, opts = {}) {
  const videoJsonPath = path.join(projectDir, 'video.json');
  if (!fs.existsSync(videoJsonPath)) {
    throw new Error(`video.json não encontrado em ${projectDir}`);
  }
  const brand = loadBrand(root, brandId);
  const c = JSON.parse(fs.readFileSync(videoJsonPath, 'utf8'));

  c.brand = brand.id;
  c.theme = { ...brand.theme };
  c.badge = brand.badge;
  if (brand.series) c.series = brand.series;
  c.audioPreset = brand.audioPreset;

  if (brand.captionStyle) {
    const existingKeywords = Array.isArray(c.captionStyle?.keywords) ? c.captionStyle.keywords : [];
    c.captionStyle = {
      ...(c.captionStyle ?? {}),
      ...brand.captionStyle,
      keywords: existingKeywords,
    };
  }
  if (brand.motion) {
    c.motion = { ...(c.motion ?? {}), ...brand.motion };
  }

  if (!opts.dryRun) {
    if (brand.fontFile) {
      const srcFont = path.join(brandsDir(root), 'fonts', brand.fontFile);
      if (fs.existsSync(srcFont)) {
        const dstFontDir = path.join(projectDir, 'assets', 'fonts');
        fs.mkdirSync(dstFontDir, { recursive: true });
        fs.copyFileSync(srcFont, path.join(dstFontDir, brand.fontFile));
      }
    }
    fs.writeFileSync(videoJsonPath, JSON.stringify(c, null, 2) + '\n');
  }

  return {
    brand,
    project: c.name ?? path.basename(projectDir),
    applied: !opts.dryRun,
  };
}
