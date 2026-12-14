// Lê um roteiro de VSL em Markdown (ficha + tabela Tempo | Bloco | Fala | Tela)
// e devolve os blocos de fala prontos para o avatar, sem pendências.
//
// Formato aceito: o de docs/vsl-teste-vocacional/*.md do projeto da mentoria.
//   - "| Duração | 5 min 30 s |" e "| Formato | Horizontal · ... |" na ficha;
//   - aberturas alternativas como "**A · pelo resultado**" seguidas de "> “fala”";
//   - linhas da tabela "| 0:20–0:50 | Ferida | “fala” | tela |".
// Pendências ("**[A CONFIRMAR: ...]**", "[NOME]") bloqueiam a geração até serem resolvidas.
import fs from 'node:fs';
import path from 'node:path';

const PENDENCIA_RE = /\*\*\[A CONFIRMAR:\s*([\s\S]*?)\]\*\*/g;
const NOME_RE = /\[(NOME|Nome)\]/g;

export function parseDuration(text = '') {
  const min = /(\d+)\s*min/.exec(text);
  const sec = /(\d+)\s*s\b/.exec(text);
  const total = (min ? Number(min[1]) * 60 : 0) + (sec ? Number(sec[1]) : 0);
  return total || null;
}

function cell(text) {
  return text.trim().replace(/<br\s*\/?>/gi, ' ').replace(/\s+/g, ' ').trim();
}

function unquote(text) {
  return text.trim().replace(/^“/, '').replace(/”$/, '').trim();
}

function splitRow(line) {
  return line.replace(/^\|/, '').replace(/\|\s*$/, '').split(' | ').map(c => c.trim());
}

export function parseVslMarkdown(md) {
  const lines = md.split(/\r?\n/);
  const title = (lines.find(l => l.startsWith('# ')) || '').slice(2).trim();
  const video = (/^(V\d+)/.exec(title) || [])[1] || null;
  const ficha = {};
  for (const l of lines) {
    const m = /^\|\s*(Duração|Formato|Onde entra|Objetivo)\s*\|\s*(.+?)\s*\|\s*$/.exec(l);
    if (m) ficha[m[1]] = m[2];
  }
  const formato = ficha['Formato'] || '';
  const orientation = /^vertical/i.test(formato) ? 'portrait' : /^horizontal/i.test(formato) ? 'landscape' : 'portrait';

  const roteiroStart = lines.findIndex(l => /^##\s+Roteiro/.test(l));
  const roteiroEnd = lines.findIndex((l, i) => i > roteiroStart && /^##\s/.test(l));
  const body = lines.slice(roteiroStart + 1, roteiroEnd === -1 ? undefined : roteiroEnd);

  const aberturas = {};
  const variantes = {};
  const blocos = [];
  for (let i = 0; i < body.length; i++) {
    const l = body[i];
    const label = /^\*\*(.+?)\*\*\s*$/.exec(l);
    if (label) {
      const quote = body.slice(i + 1).find(x => x.startsWith('> '));
      if (!quote) continue;
      const fala = unquote(quote.slice(2));
      const ab = /^(?:Abertura\s+)?([A-H])\s*·/.exec(label[1]);
      if (ab) aberturas[ab[1]] = { rotulo: label[1], fala };
      else variantes[label[1]] = fala;
      continue;
    }
    if (!l.startsWith('|') || /^\|\s*-/.test(l) || /^\|\s*Tempo\s*\|/.test(l)) continue;
    const c = splitRow(l);
    if (c.length < 4 || !/^\d+:\d{2}/.test(c[0])) continue;
    blocos.push({ tempo: c[0], bloco: c[1], fala: unquote(cell(c[2])), tela: cell(c[3]) });
  }
  return { title, video, orientation, duracaoAlvo: parseDuration(ficha['Duração']), ficha, aberturas, variantes, blocos };
}

export function listPendencias(text) {
  const out = [];
  for (const m of text.matchAll(PENDENCIA_RE)) out.push(m[1].trim());
  if (NOME_RE.test(text)) out.push('[NOME] sem nome definido');
  NOME_RE.lastIndex = 0;
  return out;
}

// Pronúncia: só o texto falado muda; a legenda continua com a grafia certa.
export function applyPronunciation(text, dict = {}) {
  let out = text;
  for (const [grafia, fala] of Object.entries(dict)) {
    const esc = grafia.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])`, 'gu'), fala);
  }
  return out;
}

export function loadPronunciation(root) {
  const file = path.join(root, 'config', 'pronuncia.json');
  if (!fs.existsSync(file)) return {};
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  return data.termos || {};
}

// Monta a sequência final de blocos: escolhe a abertura, troca [NOME] e as pendências
// resolvidas e recusa o que ainda estiver pendente.
export function prepareBlocks(parsed, opts = {}) {
  const { abertura = null, nome = null, resolucoes = {}, pronuncia = {} } = opts;
  const letras = Object.keys(parsed.aberturas);
  let blocos = parsed.blocos.map(b => ({ ...b }));
  if (letras.length) {
    const escolha = abertura || letras[0];
    if (!parsed.aberturas[escolha]) throw new Error(`Abertura "${escolha}" não existe. Opções: ${letras.join(', ')}.`);
    const fala = parsed.aberturas[escolha].fala;
    const marcador = blocos.findIndex(b => /^Abertura\s+[A-H](\s+ou\s+[A-H])*\.?$/i.test(b.fala));
    if (marcador >= 0) blocos[marcador].fala = fala;
    else blocos.unshift({ tempo: '0:00', bloco: `Abertura ${escolha}`, fala, tela: 'Rosto.' });
  }
  const pendentes = [];
  blocos = blocos.map((b, i) => {
    let fala = b.fala.replace(PENDENCIA_RE, (_, conteudo) => {
      const chave = Object.keys(resolucoes).find(k => conteudo.trim().startsWith(k));
      if (chave === undefined) { pendentes.push({ bloco: b.bloco || b.tempo, pendencia: conteudo.trim() }); return _; }
      return resolucoes[chave];
    });
    if (NOME_RE.test(fala)) {
      NOME_RE.lastIndex = 0;
      if (nome) fala = fala.replace(NOME_RE, nome);
      else pendentes.push({ bloco: b.bloco || b.tempo, pendencia: '[NOME]: informe --nome' });
    }
    NOME_RE.lastIndex = 0;
    fala = fala.replace(/\s+([,.!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
    return { id: `b${String(i + 1).padStart(2, '0')}`, ...b, fala, falaVoz: applyPronunciation(fala, pronuncia) };
  }).filter(b => b.fala);
  return { blocos, pendentes };
}

export function readVslFile(file, opts = {}) {
  const md = fs.readFileSync(file, 'utf8');
  const parsed = parseVslMarkdown(md);
  if (!parsed.blocos.length) throw new Error(`Nenhum bloco de fala encontrado em ${file}. Confira a tabela "Tempo | Bloco | Fala | Tela".`);
  const { blocos, pendentes } = prepareBlocks(parsed, opts);
  return { ...parsed, origem: path.resolve(file), abertura: opts.abertura || Object.keys(parsed.aberturas)[0] || null, blocos, pendentes };
}
