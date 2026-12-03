// Extrator de Brand Kit a partir de uma URL usando a IA instalada no computador do usuário
// (agy, claude, codex, gemini CLI ou Gemini API), com download local da logo e resumo do negócio.
import fs from 'node:fs';
import path from 'node:path';
import { brandsDir, validateBrand } from './brands.mjs';
import { runAiJsonPrompt } from './ai_command.mjs';

const HEX_RE = /^#[0-9a-f]{6}$/i;

function slugifyId(text) {
  return String(text || 'marca')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'marca';
}

export function normalizeSiteUrl(rawUrl) {
  let u = String(rawUrl || '').trim();
  if (!u) throw new Error('Informe a URL do site da marca.');
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  const parsed = new URL(u);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Use uma URL http:// ou https:// válida.');
  }
  return parsed.toString();
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ');
}

function resolveAbsUrl(candidate, baseUrl) {
  try {
    if (!candidate || /^data:image\/svg\+xml/i.test(candidate)) return '';
    if (/^data:/i.test(candidate)) return '';
    return new URL(candidate, baseUrl).toString();
  } catch {
    return '';
  }
}

function getAttr(tag, attrName) {
  const re = new RegExp(`${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tag.match(re);
  return m ? decodeHtmlEntities(m[1] ?? m[2] ?? m[3] ?? '').trim() : '';
}

export function extractSiteSignals(html, pageUrl) {
  const raw = String(html || '');
  const titleMatch = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1]).replace(/\s+/g, ' ').trim() : '';

  let description = '';
  let siteName = '';
  let themeColor = '';
  let ogImage = '';

  const metaTags = raw.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of metaTags) {
    const name = (getAttr(tag, 'name') || getAttr(tag, 'property')).toLowerCase();
    const content = getAttr(tag, 'content');
    if (!content) continue;
    if ((name === 'description' || name === 'og:description') && !description) description = content;
    if (name === 'og:site_name' && !siteName) siteName = content;
    if (name === 'theme-color' && HEX_RE.test(content) && !themeColor) themeColor = content;
    if ((name === 'og:image' || name === 'twitter:image') && !ogImage) {
      ogImage = resolveAbsUrl(content, pageUrl);
    }
  }

  const logoCandidates = [];
  const pushLogo = (url, score, source) => {
    if (!url || logoCandidates.some((c) => c.url === url)) return;
    logoCandidates.push({ url, score, source });
  };

  const imgTags = raw.match(/<img\b[^>]*>/gi) || [];
  for (const tag of imgTags) {
    const src = getAttr(tag, 'src') || getAttr(tag, 'data-src');
    const abs = resolveAbsUrl(src, pageUrl);
    if (!abs) continue;
    const alt = getAttr(tag, 'alt');
    const cls = getAttr(tag, 'class');
    const id = getAttr(tag, 'id');
    const hay = `${src} ${alt} ${cls} ${id}`.toLowerCase();
    if (hay.includes('logo') || hay.includes('brand')) {
      const isSvg = /\.svg(\?|$)/i.test(abs);
      pushLogo(abs, isSvg ? 100 : 90, 'img-logo');
    }
  }

  const linkTags = raw.match(/<link\b[^>]*>/gi) || [];
  for (const tag of linkTags) {
    const rel = getAttr(tag, 'rel').toLowerCase();
    const href = resolveAbsUrl(getAttr(tag, 'href'), pageUrl);
    if (!href) continue;
    if (rel.includes('apple-touch-icon')) pushLogo(href, 75, 'apple-touch-icon');
    else if (rel.includes('icon')) pushLogo(href, 60, 'favicon');
  }
  if (ogImage) pushLogo(ogImage, 40, 'og:image');

  logoCandidates.sort((a, b) => b.score - a.score);

  // Cores frequentes em CSS inline/style
  const colorCounts = new Map();
  if (themeColor) colorCounts.set(themeColor.toLowerCase(), 50);
  const hexMatches = raw.match(/#[0-9a-f]{6}\b/gi) || [];
  for (const h of hexMatches.slice(0, 400)) {
    const low = h.toLowerCase();
    if (low === '#ffffff' || low === '#000000') continue;
    colorCounts.set(low, (colorCounts.get(low) || 0) + 1);
  }
  const colorHints = [...colorCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([hex]) => hex);

  // Texto limpo para contexto da IA
  const cleaned = raw
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  const textSummary = decodeHtmlEntities(cleaned)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 4500);

  return {
    url: pageUrl,
    title,
    siteName,
    description,
    themeColor,
    logoCandidates: logoCandidates.slice(0, 6),
    colorHints,
    textSummary,
  };
}

function normalizeHexOrDefault(val, fallback) {
  const s = String(val || '').trim();
  return HEX_RE.test(s) ? s.toLowerCase() : fallback;
}

async function downloadBrandLogo(root, brandId, logoUrl, fetchFn = fetch) {
  if (!logoUrl) return '';
  try {
    const resp = await fetchFn(logoUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) DubloStudio/1.0' },
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) return '';
    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    const buf = Buffer.from(await resp.arrayBuffer());
    if (!buf.length || buf.length > 2 * 1024 * 1024) return '';

    let ext = '';
    if (ct.includes('svg') || /\.svg(\?|$)/i.test(logoUrl)) ext = '.svg';
    else if (ct.includes('png') || /\.png(\?|$)/i.test(logoUrl)) ext = '.png';
    else if (ct.includes('webp') || /\.webp(\?|$)/i.test(logoUrl)) ext = '.webp';
    else if (ct.includes('jpeg') || ct.includes('jpg') || /\.jpe?g(\?|$)/i.test(logoUrl)) ext = '.jpg';
    else if (ct.includes('icon') || /\.ico(\?|$)/i.test(logoUrl)) ext = '.ico';
    else return '';

    const logosDir = path.join(brandsDir(root), 'logos');
    fs.mkdirSync(logosDir, { recursive: true });
    const fileName = `${slugifyId(brandId)}${ext}`;
    fs.writeFileSync(path.join(logosDir, fileName), buf);
    return `logos/${fileName}`;
  } catch {
    return '';
  }
}

function buildLocalFallbackBrand(signals) {
  const hostLabel = new URL(signals.url).hostname.replace(/^www\./, '').split('.')[0] || 'marca';
  const name = signals.siteName || signals.title.split(/[|\-–—]/)[0].trim() || hostLabel;
  const id = slugifyId(name || hostLabel);
  const accent = signals.themeColor || signals.colorHints[0] || '#38bdf8';
  return {
    id,
    name,
    description: signals.description || `Identidade visual extraída de ${new URL(signals.url).hostname}.`,
    badge: name.slice(0, 18).toUpperCase(),
    series: new URL(signals.url).hostname.replace(/^www\./, '').toUpperCase(),
    audioPreset: 'editorial',
    theme: {
      background: '#0d1117',
      foreground: '#eef3f8',
      accent: normalizeHexOrDefault(accent, '#38bdf8'),
      secondary: '#94a3b8',
    },
    captionStyle: { variant: 'clean', maxWords: 3, maxChars: 22, fontSize: 50, uppercase: false },
    siteUrl: signals.url,
    logoUrl: signals.logoCandidates[0]?.url || '',
    businessSummary: signals.description || signals.textSummary.slice(0, 420),
    audience: '',
    tone: 'Claro e direto',
    keywords: [],
  };
}

export async function generateBrandFromUrl(root, {
  url,
  providerId = '',
  fetchFn = fetch,
  generateFn = null,
  execFn = undefined,
  providerOverride = undefined,
} = {}) {
  const normalizedUrl = normalizeSiteUrl(url);
  const resp = await fetchFn(normalizedUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml',
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!resp.ok) {
    throw new Error(`Não foi possível acessar o site (HTTP ${resp.status}).`);
  }
  const html = await resp.text();
  const signals = extractSiteSignals(html, normalizedUrl);

  const systemInstruction = [
    'Você é um diretor de arte e estrategista de marca do estúdio Dublo.',
    'Receba os dados extraídos de um site (URL, título, descrição, cores encontradas, candidatas de logo e texto da página) e crie um Brand Kit completo em português brasileiro natural (sem travessões).',
    'Retorne APENAS um JSON válido com esta estrutura exata:',
    '{',
    '  "id": "slug-minusculo-sem-espacos",',
    '  "name": "Nome da Marca",',
    '  "description": "Resumo de 1 frase do posicionamento visual",',
    '  "badge": "ETIQUETA CURTA",',
    '  "series": "SUBTÍTULO OU CATEGORIA",',
    '  "businessSummary": "Resumo claro em 2 a 4 frases do que a empresa/site faz, o que oferece e para quem",',
    '  "audience": "Público-alvo principal",',
    '  "tone": "Tom de voz da comunicação",',
    '  "keywords": ["palavra1", "palavra2", "palavra3"],',
    '  "audioPreset": "editorial | dinamico | anuncio | podcast",',
    '  "logoUrl": "Melhor URL de logo da lista de candidatas ou string vazia",',
    '  "theme": {',
    '    "background": "#RRGGBB",',
    '    "foreground": "#RRGGBB",',
    '    "accent": "#RRGGBB",',
    '    "secondary": "#RRGGBB"',
    '  },',
    '  "captionStyle": { "variant": "clean | boxed", "maxWords": 3, "maxChars": 22, "fontSize": 50, "uppercase": false }',
    '}',
    'Garanta alto contraste entre theme.background e theme.foreground (fundo escuro com texto claro, ou fundo claro com texto escuro).',
  ].join('\n');

  const userPrompt = JSON.stringify({
    url: signals.url,
    title: signals.title,
    siteName: signals.siteName,
    description: signals.description,
    themeColor: signals.themeColor,
    colorHints: signals.colorHints,
    logoCandidates: signals.logoCandidates,
    pageText: signals.textSummary,
  }, null, 2);

  let aiResult = { ok: false, mode: 'local', providerLabel: 'Análise Local', data: null };
  try {
    aiResult = await runAiJsonPrompt({
      cwd: root,
      systemInstruction,
      userPrompt,
      providerId,
      generateFn,
      execFn,
      providerOverride,
    });
  } catch {
    aiResult = { ok: false, mode: 'local', providerLabel: 'Análise Local (fallback)', data: null };
  }

  const fallback = buildLocalFallbackBrand(signals);
  const rawAi = aiResult.data && typeof aiResult.data === 'object' ? aiResult.data : {};
  const mergedId = slugifyId(rawAi.id || rawAi.name || fallback.id);
  const chosenLogoUrl = String(rawAi.logoUrl || fallback.logoUrl || '').trim();
  const logoFile = await downloadBrandLogo(root, mergedId, chosenLogoUrl, fetchFn);

  const validPresets = new Set(['editorial', 'dinamico', 'anuncio', 'podcast']);
  const candidate = {
    id: mergedId,
    name: String(rawAi.name || fallback.name).trim(),
    description: String(rawAi.description || fallback.description).trim(),
    badge: String(rawAi.badge || fallback.badge).trim().slice(0, 24),
    series: String(rawAi.series || fallback.series).trim().slice(0, 48),
    audioPreset: validPresets.has(rawAi.audioPreset) ? rawAi.audioPreset : fallback.audioPreset,
    theme: {
      background: normalizeHexOrDefault(rawAi.theme?.background, fallback.theme.background),
      foreground: normalizeHexOrDefault(rawAi.theme?.foreground, fallback.theme.foreground),
      accent: normalizeHexOrDefault(rawAi.theme?.accent, fallback.theme.accent),
      secondary: normalizeHexOrDefault(rawAi.theme?.secondary, fallback.theme.secondary),
    },
    captionStyle: {
      variant: rawAi.captionStyle?.variant === 'boxed' ? 'boxed' : 'clean',
      maxWords: Number(rawAi.captionStyle?.maxWords || 3),
      maxChars: Number(rawAi.captionStyle?.maxChars || 22),
      fontSize: Number(rawAi.captionStyle?.fontSize || 50),
      uppercase: Boolean(rawAi.captionStyle?.uppercase),
    },
    siteUrl: normalizedUrl,
    logoFile,
    logoUrl: chosenLogoUrl,
    businessSummary: String(rawAi.businessSummary || fallback.businessSummary).trim(),
    audience: String(rawAi.audience || '').trim(),
    tone: String(rawAi.tone || fallback.tone).trim(),
    keywords: Array.isArray(rawAi.keywords) ? rawAi.keywords.slice(0, 6) : [],
  };

  const brand = validateBrand(candidate, `${mergedId}.json`);
  return {
    ok: true,
    brand,
    provider: { id: aiResult.mode, label: aiResult.providerLabel },
    logoPreviewUrl: logoFile ? `/api/brands/logos/${encodeURIComponent(path.basename(logoFile))}` : chosenLogoUrl,
    extracted: {
      title: signals.title,
      colorHints: signals.colorHints,
      logoCandidates: signals.logoCandidates,
    },
  };
}
