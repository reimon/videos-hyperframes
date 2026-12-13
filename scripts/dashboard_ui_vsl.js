/* ==================== ESTÚDIO DE VSL ====================
   Briefing -> plano (big idea, mecanismo, headlines, leads) -> roteiro por seções -> gravar ou montar.
   Usa a IA escolhida no estúdio; o método vem das skills instaladas (vturb, direct-response-copy, offers...). */
let vslState = { modo: 'vsls', ex: { data: null, q: '', tag: '', sel: '', det: null, links: '', tags: '', enviando: false, poll: null }, data: null, sel: '', item: null, aba: 'briefing', dirty: false, poll: null, reescrevendo: '', ajustes: {}, reguas: null, valores: {}, skills: null, prompter: null, enviando: false };

const VSL_ABAS = [['briefing', 'Briefing'], ['pesquisa', 'Pesquisa'], ['plano', 'Plano'], ['roteiro', 'Roteiro'], ['revisao', 'Revisão'], ['gravar', 'Gravar e montar'], ['producao', 'Leads e formatos'], ['anuncios', 'Anúncios'], ['player', 'Player'], ['retencao', 'Retenção'], ['reguas', 'Réguas']];
const vslRodando = (it) => ['planejando', 'escrevendo'].includes(it?.status) || (it?.jobs || []).some((j) => j.status === 'running');
const VSL_STATUS = { rascunho: 'rascunho', planejando: 'planejando...', escrevendo: 'escrevendo...', pronto: 'pronto', erro: 'erro', interrompido: 'interrompido' };

async function loadVsls() {
  const [d, sk] = await Promise.all([api('/api/vsl').catch(() => null), vslState.skills ? Promise.resolve(vslState.skills) : api('/api/skills').catch(() => null)]);
  vslState.data = d; vslState.skills = sk;
  if (!vslState.ex.data) vslState.ex.data = await api('/api/vsl-exemplos').catch(() => null);
  if (appView === 'vsl') renderVslView();
}

async function vslOpen(id, aba) {
  if (vslState.dirty && vslState.sel !== id && !confirmInline('vslDirty')) return;
  vslState.sel = id; vslState.dirty = false;
  const r = await api('/api/vsl/' + encodeURIComponent(id)).catch(() => null);
  vslState.item = r?.vsl || null;
  if (aba) vslState.aba = aba;
  else if (vslState.item) vslState.aba = vslState.item.secoes?.length ? 'roteiro' : 'briefing';
  vslWatch();
  renderVslView();
}

async function vslNew() {
  const r = await api('/api/vsl', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ briefing: { duracaoMin: 8, formato: 'rosto', consciencia: 'frio', marca: brands[0]?.id || '' } }) }).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Não foi possível criar a VSL.'); return; }
  await loadVsls();
  await vslOpen(r.vsl.id, 'briefing');
  setTimeout(() => document.getElementById('vslProduto')?.focus(), 40);
}

function vslWatch() {
  clearInterval(vslState.poll);
  if (!vslRodando(vslState.item)) return;
  vslState.poll = setInterval(async () => {
    if (appView !== 'vsl' || !vslState.sel) { clearInterval(vslState.poll); return; }
    const r = await api('/api/vsl/' + encodeURIComponent(vslState.sel)).catch(() => null);
    if (!r?.vsl) return;
    const antes = vslState.item?.status;
    const escrevia = ['planejando', 'escrevendo'].includes(antes);
    if (vslState.dirty) { vslState.item = { ...vslState.item, jobs: r.vsl.jobs, status: r.vsl.status, progresso: r.vsl.progresso }; }
    else vslState.item = r.vsl;
    if (!vslRodando(r.vsl)) {
      clearInterval(vslState.poll);
      if (escrevia && r.vsl.status === 'pronto') { vslState.aba = 'plano'; showToast('VSL pronta. Revise o plano e o roteiro.'); }
      loadVsls();
    }
    if (!vslState.dirty || antes !== r.vsl.status) renderVslView();
  }, 4000);
}

function vslBriefingFromForm() {
  const b = {};
  document.querySelectorAll('[data-vsl-b]').forEach((el) => { b[el.dataset.vslB] = el.value; });
  return b;
}
async function vslSaveBriefing(silent = false) {
  const it = vslState.item;
  if (!it) return false;
  const briefing = { ...vslBriefingFromForm(), duracaoMin: it.briefing.duracaoMin, formato: it.briefing.formato, consciencia: it.briefing.consciencia, exemplos: it.briefing.exemplos || [] };
  const titulo = document.getElementById('vslTitulo')?.value;
  const r = await api('/api/vsl/' + encodeURIComponent(it.id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ briefing, titulo }) }).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Não foi possível salvar.'); return false; }
  vslState.item = r.vsl; vslState.dirty = false;
  if (!silent) { showToast('Briefing salvo.'); loadVsls(); }
  return true;
}
function vslSetOpt(field, value) {
  if (!vslState.item) return;
  const form = vslBriefingFromForm();
  Object.assign(vslState.item.briefing, form, { [field]: value });
  vslState.dirty = true;
  renderVslView();
}

async function vslGenerate(manterPlano = false) {
  const it = vslState.item;
  if (!it) return;
  if (vslState.aba === 'briefing' && !(await vslSaveBriefing(true))) return;
  if (it.secoes?.length && !manterPlano && !confirmInline('vslGen-' + it.id)) return;
  const r = await api('/api/vsl/' + encodeURIComponent(it.id) + '/gerar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ providerId: selectedAiProvider, manterPlano }) }).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Não foi possível começar.'); return; }
  vslState.item = r.vsl;
  vslWatch();
  renderVslView();
}

function vslEditBlock(si, bi, field, value) {
  const s = vslState.item?.secoes?.[si];
  if (!s?.blocos?.[bi]) return;
  s.blocos[bi][field] = value;
  vslState.dirty = true;
  const n = s.blocos.map((b) => b.fala).join(' ').trim().split(/\s+/).filter(Boolean).length;
  const el = document.getElementById('vslCount-' + s.id);
  if (el) el.textContent = n + ' palavras';
  document.getElementById('vslSaveBar')?.classList.add('show');
}
function vslAddBlock(si) { vslState.item.secoes[si].blocos.push({ fala: '', visual: '' }); vslState.dirty = true; renderVslView(); }
function vslRemoveBlock(si, bi) { vslState.item.secoes[si].blocos.splice(bi, 1); vslState.dirty = true; renderVslView(); }
async function vslSaveScript() {
  const it = vslState.item;
  const secoes = it.secoes.map((s) => ({ ...s, blocos: s.blocos.filter((b) => b.fala.trim()) }));
  const r = await api('/api/vsl/' + encodeURIComponent(it.id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secoes }) }).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Não foi possível salvar.'); return; }
  vslState.item = r.vsl; vslState.dirty = false;
  showToast('Roteiro salvo.');
  renderVslView();
}
async function vslRewrite(secId) {
  const it = vslState.item;
  if (vslState.dirty) await vslSaveScript();
  vslState.reescrevendo = secId; renderVslView();
  const r = await api('/api/vsl/' + encodeURIComponent(it.id) + '/secao/' + secId, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ajuste: vslState.ajustes[secId] || '', providerId: selectedAiProvider }) }).catch((e) => ({ ok: false, error: e.message }));
  vslState.reescrevendo = '';
  if (!r.ok) { showToast(r.error || 'A IA não conseguiu reescrever.'); renderVslView(); return; }
  vslState.item = r.vsl; vslState.ajustes[secId] = '';
  showToast('Seção reescrita.');
  renderVslView();
}
async function vslUseLead(i) {
  const it = vslState.item;
  const lead = it.plano?.leads?.[i];
  if (!lead) return;
  const outras = it.secoes.filter((s) => s.id !== 'microlead');
  const secoes = [{ id: 'microlead', nome: 'Microlead', blocos: [{ fala: lead.texto, visual: '' }] }, ...outras];
  const r = await api('/api/vsl/' + encodeURIComponent(it.id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secoes }) }).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Não foi possível trocar a lead.'); return; }
  vslState.item = r.vsl;
  showToast(`Lead "${lead.angulo}" agora abre o roteiro.`);
  renderVslView();
}
async function vslDelete() {
  if (!confirmInline('vslRm-' + vslState.sel)) return;
  const r = await api('/api/vsl/' + encodeURIComponent(vslState.sel), { method: 'DELETE' }).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Não foi possível excluir.'); return; }
  vslState.sel = ''; vslState.item = null; vslState.dirty = false;
  await loadVsls();
}
function vslCopy(text, msg = 'Copiado.') {
  navigator.clipboard?.writeText(text).then(() => showToast(msg), () => showToast('Não foi possível copiar.'));
}
const vslFullText = () => (vslState.item?.secoes || []).map((s) => s.blocos.map((b) => b.fala).join('\n')).join('\n\n');
// Texto para a voz: sem os marcadores [PROVA: ...], que não podem ser lidos em voz alta.
const vslFala = (t) => String(t || '').replace(/\[(PROVA|HISTÓRIA|HISTORIA|DADO|DEPOIMENTO|PREÇO|PRECO|CONFIRA)[^\]]*\]/gi, ' ').replace(/\s+([,.!?;:])/g, '$1').replace(/[ \t]{2,}/g, ' ').trim();
const vslSpeechText = () => (vslState.item?.secoes || []).map((s) => s.blocos.map((b) => vslFala(b.fala)).filter(Boolean).join('\n')).filter(Boolean).join('\n\n');

/* ---------- Gravar e montar ---------- */
function vslToVideo(modo) {
  const it = vslState.item;
  const texto = vslSpeechText().trim();
  if (!texto) { showToast('Escreva o roteiro primeiro.'); return; }
  if (vslState.dirty) { showToast('Salve as alterações do roteiro antes.'); return; }
  cloneState.scriptText = texto;
  cloneState.projectTitle = it.titulo;
  cloneState.brand = it.briefing.marca || cloneState.brand;
  cloneState.analysis = null; cloneState.skipRef = true; cloneState.estilo = null;
  cloneState.aiProviderId = selectedAiProvider;
  if (modo === 'storyboard') cloneState.mode = 'storyboard';
  else { cloneState.mode = 'voice'; cloneState.voiceEngine = modo; }
  if (modo === 'voice-upload') {
    showToast('Grave ou envie a narração da VSL e clique em gerar.');
    setAppView('clone');
    return;
  }
  setAppView('clone');
  submitCloneVideo();
}
async function vslUploadRecording(input) {
  const f = input.files?.[0];
  const it = vslState.item;
  if (!f || !it) return;
  const slug = slugifyLocal(it.titulo || 'minha-vsl');
  vslState.enviando = true; renderVslView();
  const r = await fetch('/api/new-upload', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Slug': encodeURIComponent(slug), 'X-Brand': encodeURIComponent(it.briefing.marca || ''), 'X-Filename': encodeURIComponent(f.name) }, body: f }).catch(() => null);
  const res = r ? await r.json().catch(() => ({ ok: false })) : { ok: false, error: 'Falha no envio.' };
  if (res.ok) await api('/api/vsl/' + encodeURIComponent(it.id) + '/anexar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: res.slug || slug }) }).catch(() => null);
  vslState.enviando = false;
  if (!res.ok) { showToast(res.error || 'Não foi possível importar a gravação.'); renderVslView(); return; }
  showToast('Gravação importada com o roteiro da VSL. Transcreva no Editor.');
  currentSlug = res.slug || slug; appView = 'editor';
  await refreshAll();
}

function vslPrompterOpen() {
  const texto = (vslState.item?.secoes || []).map((s) => `<h3>${escHtml(s.nome)}</h3>` + s.blocos.map((b) => `<p>${escHtml(b.fala)}</p>`).join('')).join('');
  const el = document.createElement('div');
  el.className = 'vsl-prompter';
  el.innerHTML = `<div class="vsl-prompter-bar">
      <button type="button" class="primary sm" id="vslPrPlay">Rolar</button>
      <label>Velocidade <input type="range" min="10" max="120" value="40" id="vslPrSpeed"></label>
      <label>Fonte <input type="range" min="28" max="72" value="44" id="vslPrFont"></label>
      <button type="button" class="sm" id="vslPrMirror">Espelhar</button>
      <button type="button" class="ghost sm" id="vslPrClose">Fechar (Esc)</button>
    </div>
    <div class="vsl-prompter-text" id="vslPrText">${texto}<div style="height:70vh"></div></div>`;
  document.body.appendChild(el);
  const box = el.querySelector('#vslPrText');
  let playing = false, last = 0, acc = 0;
  const step = (t) => {
    if (!playing) return;
    const dt = last ? (t - last) / 1000 : 0; last = t;
    acc += dt * Number(el.querySelector('#vslPrSpeed').value);
    if (acc >= 1) { box.scrollTop += Math.floor(acc); acc -= Math.floor(acc); }
    requestAnimationFrame(step);
  };
  const toggle = () => { playing = !playing; last = 0; el.querySelector('#vslPrPlay').textContent = playing ? 'Pausar' : 'Rolar'; if (playing) requestAnimationFrame(step); };
  const close = () => { playing = false; el.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); if (e.key === ' ' && e.target === document.body) { e.preventDefault(); toggle(); } };
  el.querySelector('#vslPrPlay').onclick = toggle;
  el.querySelector('#vslPrClose').onclick = close;
  el.querySelector('#vslPrMirror').onclick = () => box.classList.toggle('mirror');
  el.querySelector('#vslPrFont').oninput = (e) => { box.style.fontSize = e.target.value + 'px'; };
  document.addEventListener('keydown', onKey);
}

/* ---------- Réguas ---------- */
async function vslLoadRulers() {
  if (vslState.reguas) return;
  vslState.reguas = await api('/api/vsl/reguas').catch(() => ({ ok: false, error: 'Falha ao ler as réguas.' }));
  if (appView === 'vsl') renderVslView();
}
function vslClassify(row, cab, valor) {
  if (!Number.isFinite(valor)) return '';
  let nivel = cab[1] || '';
  for (let i = 2; i < row.length; i++) {
    if (/^\s*</.test(row[i])) continue;
    const m = String(row[i]).match(/\d+(?:,\d+)?/);
    if (m && valor >= Number(m[0].replace(',', '.'))) nivel = cab[i];
  }
  return nivel;
}
function vslRulerInput(i, v) {
  vslState.valores[i] = v;
  const r = vslState.reguas?.metricas;
  const out = document.getElementById('vslRulerOut-' + i);
  if (!r || !out) return;
  const n = Number(String(v).replace(',', '.'));
  const nivel = v === '' ? '' : vslClassify(r.linhas[i], r.cabecalho, n);
  out.textContent = nivel; out.dataset.nivel = r.cabecalho.indexOf(nivel);
}
function vslRulersHtml() {
  const R = vslState.reguas;
  if (!R) { vslLoadRulers(); return '<p class="cs-hint"><span class="spinner"></span> Lendo as réguas...</p>'; }
  if (!R.ok) return `<p class="cs-error">${escHtml(R.error || 'Réguas indisponíveis.')}</p>`;
  const m = R.metricas;
  return `<div class="vsl-rulers">
    <p class="cs-hint">Digite os números da sua VSL (em %) para ver em que faixa ela está. Fonte: ${escHtml(R.fonte)}. Retenção não valida nada sozinha: quem decide é venda e ROI.</p>
    <table class="vsl-table"><thead><tr>${m.cabecalho.map((c) => `<th>${escHtml(c)}</th>`).join('')}<th>Seu número</th><th>Faixa</th></tr></thead><tbody>
      ${m.linhas.map((l, i) => `<tr>${l.map((c) => `<td>${escHtml(c)}</td>`).join('')}<td><input type="text" inputmode="decimal" placeholder="%" value="${escHtml(vslState.valores[i] ?? '')}" oninput="vslRulerInput(${i},this.value)" aria-label="${escHtml(l[0])}"></td><td><b class="vsl-nivel" id="vslRulerOut-${i}" data-nivel="${vslState.valores[i] ? m.cabecalho.indexOf(vslClassify(l, m.cabecalho, Number(String(vslState.valores[i]).replace(',', '.')))) : ''}">${vslState.valores[i] ? escHtml(vslClassify(l, m.cabecalho, Number(String(vslState.valores[i]).replace(',', '.')))) : ''}</b></td></tr>`).join('')}
    </tbody></table>
    ${R.sintomas ? `<h4>Diagnóstico por sintoma</h4><table class="vsl-table"><thead><tr>${R.sintomas.cabecalho.slice(0, 2).map((c) => `<th>${escHtml(c)}</th>`).join('')}</tr></thead><tbody>${R.sintomas.linhas.map((l) => `<tr><td>${escHtml(l[0])}</td><td>${escHtml(l[1])}</td></tr>`).join('')}</tbody></table>` : ''}
    ${R.alavancas?.length ? `<h4>Onde mexer primeiro</h4><ol class="vsl-ol">${R.alavancas.map((a) => `<li>${escHtml(a.replace(/^\d+\.\s*/, ''))}</li>`).join('')}</ol>` : ''}
  </div>`;
}

/* ---------- Render ---------- */
function vslField(id, label, value, { rows = 2, ph = '', dica = '' } = {}) {
  return `<label class="vsl-field"><span class="cs-label">${label}</span>${rows > 1 ? `<textarea rows="${rows}" data-vsl-b="${id}" ${id === 'produto' ? 'id="vslProduto"' : ''} placeholder="${escHtml(ph)}" oninput="vslState.dirty=true">${escHtml(value || '')}</textarea>` : `<input type="text" data-vsl-b="${id}" ${id === 'produto' ? 'id="vslProduto"' : ''} placeholder="${escHtml(ph)}" value="${escHtml(value || '')}" oninput="vslState.dirty=true">`}${dica ? `<small>${dica}</small>` : ''}</label>`;
}

function vslBriefingHtml(it) {
  const b = it.briefing;
  const d = vslState.data || {};
  const aiList = capabilities?.aiProviders || [];
  const brandOpts = brands.map((x) => `<option value="${escHtml(x.id)}" ${b.marca === x.id ? 'selected' : ''}>${escHtml(x.name)}</option>`).join('');
  return `<div class="vsl-form">
    <p class="cs-hint">Quanto mais real o briefing, melhor a VSL. A IA só cita provas, números e histórias que estiverem aqui; o que faltar vira um marcador [PROVA: ...] para você preencher.</p>
    <div class="vsl-grid">
      ${vslField('produto', 'Produto', b.produto, { rows: 1, ph: 'Ex.: curso de organização financeira para casais' })}
      ${vslField('nicho', 'Nicho', b.nicho, { rows: 1, ph: 'Ex.: finanças pessoais' })}
    </div>
    ${vslField('avatar', 'Quem é o público', b.avatar, { ph: 'Idade, momento de vida, o que já tentou' })}
    ${vslField('dor', 'Dor, nas palavras dele', b.dor, { ph: 'Frases reais de comentários, conversas ou pesquisas', dica: 'Copie a linguagem literal do público quando puder.' })}
    <div class="vsl-grid">
      ${vslField('desejo', 'Desejo (o estado depois)', b.desejo)}
      ${vslField('objecoes', 'Objeções', b.objecoes, { ph: 'Não tenho tempo, já tentei, é caro...' })}
    </div>
    ${vslField('mecanismo', 'Seu método ou mecanismo', b.mecanismo, { rows: 3, ph: 'Como o produto resolve, por que é diferente do que existe', dica: 'Se ficar vazio, a IA propõe um e marca para você conferir.' })}
    ${vslField('provas', 'Provas reais disponíveis', b.provas, { rows: 3, ph: 'Depoimentos, números de clientes, estudos, demonstrações, imprensa' })}
    ${vslField('historia', 'Sua história (opcional)', b.historia, { rows: 3, ph: 'Quem fala, por que tem autoridade, como descobriu o método' })}
    <div class="vsl-grid">
      ${vslField('oferta', 'O que a pessoa recebe', b.oferta, { rows: 3, ph: 'Módulos ou fases, formato, acesso' })}
      ${vslField('bonus', 'Bônus', b.bonus, { rows: 3 })}
    </div>
    <div class="vsl-grid three">
      ${vslField('preco', 'Preço', b.preco, { rows: 1, ph: 'Ex.: 12x de R$ 19,70 ou R$ 197' })}
      ${vslField('garantia', 'Garantia', b.garantia, { rows: 1, ph: 'Ex.: 7 dias' })}
      ${vslField('cta', 'Chamada para ação', b.cta, { rows: 1, ph: 'Ex.: clique no botão abaixo do vídeo' })}
    </div>
    <div class="cr-row"><span class="cs-label">Público</span>
      ${Object.entries(d.consciencia || {}).map(([k, v]) => `<button type="button" class="cmd-chip ${b.consciencia === k ? 'active' : ''}" title="${escHtml(v)}" onclick="vslSetOpt('consciencia','${k}')">${k}</button>`).join('')}
    </div>
    <div class="cr-row"><span class="cs-label">Duração</span>
      ${(d.duracoes || []).map((m) => `<button type="button" class="cmd-chip ${b.duracaoMin === m ? 'active' : ''}" onclick="vslSetOpt('duracaoMin',${m})">${m} min</button>`).join('')}
    </div>
    <div class="cr-row"><span class="cs-label">Formato</span>
      ${Object.entries(d.formatos || {}).map(([k, v]) => `<button type="button" class="cmd-chip ${b.formato === k ? 'active' : ''}" title="${escHtml(v)}" onclick="vslSetOpt('formato','${k}')">${{ rosto: 'Com rosto', narrada: 'Narrada', texto: 'Texto na tela' }[k] || k}</button>`).join('')}
    </div>
    <div class="cr-row">
      <label class="cs-label" for="vslMarca">Marca</label>
      <select id="vslMarca" data-vsl-b="marca" onchange="vslState.dirty=true">${brandOpts}</select>
      ${aiList.length > 1 ? `<select aria-label="IA que escreve" onchange="setAiProvider(this.value)">${aiList.map((p) => `<option value="${escHtml(p.id)}" ${selectedAiProvider === p.id ? 'selected' : ''}>${escHtml(p.label)}</option>`).join('')}</select>` : ''}
    </div>
    ${vslField('observacoes', 'Observações para a IA', b.observacoes, { ph: 'Tom, palavras proibidas, regras da plataforma...' })}
    <div class="vsl-field"><span class="cs-label">VSLs de exemplo (até 2)</span>
      <div class="rt-chips">${(b.exemplos || []).map((id) => `<span class="rt-chip">${escHtml(vslExTitle(id))} <button type="button" class="linklike" aria-label="Tirar exemplo" onclick="vslExUnpick('${escHtml(id)}')">✕</button></span>`).join('') || '<span class="cs-hint">Nenhum. A IA segue só o método das skills.</span>'}
      <button type="button" class="sm ghost" onclick="vslSetMode('exemplos')">Escolher exemplos</button></div>
      <small>A IA usa a estrutura e o ritmo do exemplo, nunca as frases.</small></div>
    <div class="btn-row">
      <button type="button" onclick="vslSaveBriefing()">Salvar briefing</button>
      <button type="button" class="primary" onclick="vslGenerate(false)">${it.secoes?.length ? 'Gerar a VSL de novo' : 'Gerar VSL com IA'}</button>
      ${it.plano && it.secoes?.length ? '<button type="button" class="ghost" onclick="vslGenerate(true)">Reescrever roteiro mantendo o plano</button>' : ''}
    </div>
    ${!aiList.length ? '<p class="cs-error">Nenhuma IA conectada. Entre no Claude Code, Codex ou Gemini CLI, ou configure a chave do Gemini.</p>' : ''}
  </div>`;
}

function vslPlanoHtml(it) {
  const p = it.plano;
  if (!p) return '<p class="cs-hint">O plano aparece aqui depois de gerar a VSL no Briefing.</p>';
  const item = (t, v) => (v ? `<div class="rt-sec"><h4>${t}</h4><p>${escHtml(v)}</p></div>` : '');
  return `<div class="vsl-plano">
    ${item('Big idea', p.bigIdea)}${item('Crença central (one belief)', p.oneBelief)}${item('Nome do mecanismo', p.nomeMecanismo)}${item('Causa raiz', p.causaRaiz)}
    ${p.headlines?.length ? `<div class="rt-sec"><h4>Headlines para o player <small>teste 2 ou 3</small></h4><ul class="vsl-list">${p.headlines.map((h, i) => `<li>${escHtml(h)} <button type="button" class="linklike" onclick="vslCopy(vslState.item.plano.headlines[${i}])">copiar</button></li>`).join('')}</ul></div>` : ''}
    ${p.leads?.length ? `<div class="rt-sec"><h4>Leads para testar <small>a lead é o trecho que mais pesa na conversão</small></h4>${p.leads.map((l, i) => `<div class="vsl-lead"><b>${escHtml(l.angulo || 'Lead ' + (i + 1))}</b><p>${escHtml(l.texto)}</p><div class="btn-row"><button type="button" class="sm" onclick="vslUseLead(${i})">Usar como microlead</button><button type="button" class="sm ghost" onclick="vslCopy(vslState.item.plano.leads[${i}].texto)">Copiar</button></div></div>`).join('')}</div>` : ''}
    ${p.revisar?.length ? `<div class="insp-warn"><b>Confira antes:</b> ${p.revisar.map(escHtml).join(' · ')}</div>` : ''}
  </div>`;
}

function vslRoteiroHtml(it) {
  if (!it.secoes?.length) return '<p class="cs-hint">O roteiro aparece aqui depois de gerar a VSL no Briefing.</p>';
  const c = it.check || {};
  const porSecao = Object.fromEntries((c.porSecao || []).map((s) => [s.id, s]));
  return `<div class="vsl-roteiro">
    <div class="vsl-meter">
      <span><b>${c.palavras || 0}</b> palavras · cerca de ${c.minutos || 0} min (alvo ${it.briefing.duracaoMin} min)</span>
      <span>pitch em <b>${c.posicaoPitch || 0}%</b>${(it.comparacao || []).filter((m) => m.pitchPct != null).map((m) => ` · exemplo "${escHtml(m.titulo.slice(0, 28))}": ${m.pitchPct}%`).join('')}</span>
      <div class="vsl-bar">${(c.porSecao || []).map((s) => `<i style="flex:${Math.max(1, s.palavras)}" title="${escHtml(s.nome)}: ${s.palavras} de ${s.alvo} palavras" class="${['oferta', 'fechamento', 'pos-pitch'].includes(s.id) ? 'pitch' : ''}"></i>`).join('')}</div>
    </div>
    ${c.avisos?.length ? `<div class="insp-warn">${c.avisos.map(escHtml).join(' ')}</div>` : ''}
    ${it.secoes.map((s, si) => `<section class="vsl-sec">
      <div class="vsl-sec-head"><h4>${escHtml(s.nome)}</h4><span class="cs-hint" id="vslCount-${s.id}">${porSecao[s.id]?.palavras ?? 0} palavras</span><span class="cs-hint">alvo ${porSecao[s.id]?.alvo ?? '?'}</span></div>
      ${s.blocos.map((b, bi) => `<div class="cr-block">
        <div class="cr-block-n">${bi + 1}</div>
        <div class="cr-block-body">
          <textarea rows="3" aria-label="Fala ${escHtml(s.nome)} ${bi + 1}" oninput="vslEditBlock(${si},${bi},'fala',this.value)">${escHtml(b.fala)}</textarea>
          <textarea class="cr-visual" rows="1" aria-label="Tela ${escHtml(s.nome)} ${bi + 1}" placeholder="O que aparece na tela" oninput="vslEditBlock(${si},${bi},'visual',this.value)">${escHtml(b.visual)}</textarea>
        </div>
        <button type="button" class="ghost sm" aria-label="Remover bloco" onclick="vslRemoveBlock(${si},${bi})">✕</button>
      </div>`).join('')}
      <div class="insp-bar">
        <button type="button" class="ghost sm" onclick="vslAddBlock(${si})">+ bloco</button>
        <input placeholder="Ajuste para a IA: mais curto, mais emoção, começar com pergunta..." value="${escHtml(vslState.ajustes[s.id] || '')}" oninput="vslState.ajustes['${s.id}']=this.value" onkeydown="if(event.key==='Enter')vslRewrite('${s.id}')">
        <button type="button" class="sm" onclick="vslRewrite('${s.id}')" ${vslState.reescrevendo ? 'disabled' : ''}>${vslState.reescrevendo === s.id ? '<span class="spinner"></span> Reescrevendo...' : 'Reescrever seção'}</button>
      </div>
    </section>`).join('')}
    ${it.revisar?.length ? `<div class="insp-warn"><b>Confira antes de gravar:</b> ${it.revisar.map(escHtml).join(' · ')}</div>` : ''}
    <p class="cs-hint">Escrito por ${escHtml(it.provider || 'IA')}${it.skills?.length ? ` com as skills ${it.skills.map(escHtml).join(', ')}` : ''}. Rascunho: confira provas, números, promessas e as regras da plataforma de anúncios antes de publicar.</p>
    <div class="vsl-savebar ${vslState.dirty ? 'show' : ''}" id="vslSaveBar"><span>Alterações não salvas</span><button type="button" class="primary sm" onclick="vslSaveScript()">Salvar roteiro</button></div>
  </div>`;
}

function vslGravarHtml(it) {
  if (!it.secoes?.length) return '<p class="cs-hint">Gere ou escreva o roteiro antes.</p>';
  const caps = capabilities || {};
  const c = it.check || {};
  return `<div class="vsl-gravar">
    ${c.marcadores ? `<div class="insp-warn">O roteiro ainda tem ${c.marcadores} marcador(es) como [PROVA: ...]. Troque por dados reais antes de gravar.</div>` : ''}
    <div class="vsl-cards">
      <div class="vsl-card"><b>Eu gravo</b><p>Abra o teleprompter, grave na vertical e envie o arquivo. O estúdio cria o projeto com o roteiro da VSL junto.</p>
        <div class="btn-row"><button type="button" onclick="vslPrompterOpen()">Abrir teleprompter</button>
        <label class="primary cr-file ${vslState.enviando ? 'disabled' : ''}">${vslState.enviando ? '<span class="spinner"></span> Importando...' : 'Enviar gravação'}<input type="file" accept="video/*" hidden onchange="vslUploadRecording(this)" ${vslState.enviando ? 'disabled' : ''}></label></div></div>
      <div class="vsl-card"><b>Minha voz, sem aparecer</b><p>Grave a narração pelo microfone ou envie um áudio; o estúdio monta as cenas.</p><button type="button" onclick="vslToVideo('voice-upload')">Gravar narração</button></div>
      <div class="vsl-card ${caps.kokoroConfigured ? '' : 'off'}"><b>Voz IA local (Kokoro)</b><p>${caps.kokoroConfigured ? 'Narração gerada no computador, grátis.' : 'Instale com npm run tts:kokoro:setup.'}</p><button type="button" onclick="vslToVideo('voice-kokoro')" ${caps.kokoroConfigured ? '' : 'disabled'}>Narrar com Kokoro</button></div>
      <div class="vsl-card ${caps.geminiTtsConfigured ? '' : 'off'}"><b>Voz IA (Gemini)</b><p>${caps.geminiTtsConfigured ? 'Narração natural gerada a partir do roteiro.' : 'Configure com npm run tts:configure.'}</p><button type="button" onclick="vslToVideo('voice-gemini')" ${caps.geminiTtsConfigured ? '' : 'disabled'}>Narrar com Gemini</button></div>
      <div class="vsl-card"><b>Rascunho sem voz</b><p>Cenas e legendas com tempos estimados, para revisar o ritmo antes de gravar.</p><button type="button" onclick="vslToVideo('storyboard')">Montar rascunho</button></div>
    </div>
    <p class="cs-hint">VSLs longas geram vídeos longos: a montagem e o render levam mais tempo que um Reels. Revise o projeto no Editor antes de exportar.</p>
    <div class="btn-row">
      <a class="btn-link sm" href="/api/vsl/${encodeURIComponent(it.id)}/md" download>Exportar roteiro (.md)</a>
      <button type="button" class="sm ghost" onclick="vslCopy(vslFullText(), 'Texto da VSL copiado.')">Copiar só as falas</button>
    </div>
  </div>`;
}

function renderVslView() {
  const pane = document.getElementById('detailPane');
  if (!pane) return;
  if (vslState.modo === 'exemplos') { renderVslExamples(); return; }
  if (!vslState.data) { pane.innerHTML = '<div class="empty">Carregando VSLs...</div>'; return; }
  const itens = vslState.data.itens || [];
  const it = vslState.item;
  const sk = vslState.skills;
  const skillsHtml = sk?.vsl ? `<div class="vsl-skills"><b>Skills ativas em qualquer IA</b>${sk.vsl.map((s) => `<span class="micro-tag ${s.instalada ? '' : 'off'}" title="${escHtml(s.origem || 'não instalada')}">${escHtml(s.nome)}</span>`).join('')}</div>` : '';
  const lista = itens.map((x) => `<button type="button" class="rt-item ${x.id === vslState.sel ? 'active' : ''}" onclick="vslOpen('${x.id}')">
      <b>${escHtml(x.titulo)}</b>
      <small>${x.duracaoMin} min · ${VSL_STATUS[x.status] || x.status}${x.palavras ? ' · ' + x.palavras + ' palavras' : ''}</small>
    </button>`).join('');

  let main;
  if (!it) {
    main = `<div class="ch-empty"><h3>Estúdio de VSL</h3>
      <p>Crie vídeos de vendas do briefing ao vídeo pronto: a IA planeja a big idea, o mecanismo, as headlines e 3 leads para teste, escreve o roteiro na estrutura lead, história, mecanismo, prova e oferta, e você revisa seção por seção. Depois grave com o teleprompter ou narre com voz IA.</p>
      <div class="btn-row"><button type="button" class="primary" onclick="vslNew()">Nova VSL</button></div>
      <h4>Réguas de VSL</h4>${vslRulersHtml()}</div>`;
  } else {
    const gerando = ['planejando', 'escrevendo'].includes(it.status);
    const abaFn = { briefing: vslBriefingHtml, pesquisa: vslPesquisaHtml, plano: vslPlanoHtml, roteiro: vslRoteiroHtml, revisao: vslRevisaoHtml, gravar: vslGravarHtml, producao: vslProducaoHtml, anuncios: vslAnunciosHtml, player: vslPlayerHtml, retencao: vslRetencaoHtml }[vslState.aba];
    const abaHtml = abaFn ? abaFn(it) : vslRulersHtml();
    main = `<div class="rt-detail vsl-detail">
      <div class="rt-head">
        <input id="vslTitulo" value="${escHtml(it.titulo)}" aria-label="Título da VSL" onchange="vslState.dirty=true;vslSaveBriefing(true).then(loadVsls)">
        <div class="btn-row"><button type="button" class="sm ghost danger" onclick="vslDelete()">Excluir</button></div>
      </div>
      ${gerando ? `<div class="vsl-status"><span class="spinner"></span> ${escHtml(it.progresso || 'A IA está trabalhando...')} Pode levar alguns minutos; você pode sair desta tela.</div>` : ''}
      ${it.status === 'erro' ? `<p class="cs-error">${escHtml(it.erro || 'A geração falhou.')} <button type="button" class="linklike" onclick="vslGenerate(Boolean(vslState.item.plano))">tentar de novo</button></p>` : ''}
      ${it.status === 'interrompido' ? `<p class="cs-error">A geração foi interrompida (o painel reiniciou). <button type="button" class="linklike" onclick="vslGenerate(Boolean(vslState.item.plano))">continuar</button></p>` : ''}
      <div class="tabs cs-tabs" role="tablist">${VSL_ABAS.map(([id, nome]) => `<button type="button" role="tab" class="tab ${vslState.aba === id ? 'active' : ''}" onclick="vslState.aba='${id}';renderVslView()">${nome}</button>`).join('')}</div>
      ${abaHtml}
    </div>`;
  }

  pane.innerHTML = `<div class="ch-view">
    <section class="ch-side">
      ${vslModeTabs()}
      <button type="button" class="primary" onclick="vslNew()">+ Nova VSL</button>
      <div class="ch-list">${lista || '<p class="cs-hint">Nenhuma VSL ainda.</p>'}</div>
      ${skillsHtml}
    </section>
    <section class="ch-main">${main}</section>
  </div>`;
}

/* ---------- Exemplos de VSL (Biblioteca de referências, tag "vsl") ---------- */
function vslModeTabs() {
  return `<div class="tabs cs-tabs" role="tablist">${[['vsls', 'Minhas VSLs'], ['exemplos', 'Exemplos']].map(([id, n]) => `<button type="button" role="tab" class="tab ${vslState.modo === id ? 'active' : ''}" onclick="vslSetMode('${id}')">${n}</button>`).join('')}</div>`;
}
function vslSetMode(m) {
  if (m === vslState.modo) return;
  if (m === 'exemplos' && vslState.aba === 'briefing' && vslState.item && vslState.dirty) {
    Object.assign(vslState.item.briefing, vslBriefingFromForm());
  }
  vslState.modo = m;
  if (m === 'exemplos') { renderVslView(); vslExLoad(); } else renderVslView();
}
function vslExTitle(id) {
  return (vslState.ex.data?.itens || []).find((x) => x.refId === id)?.titulo || id;
}
async function vslExLoad() {
  const qs = new URLSearchParams({ q: vslState.ex.q, tag: vslState.ex.tag });
  vslState.ex.data = await api('/api/vsl-exemplos?' + qs).catch(() => null);
  const rodando = (vslState.ex.data?.jobs || []).some((j) => j.status === 'running');
  clearTimeout(vslState.ex.poll);
  if (rodando) vslState.ex.poll = setTimeout(() => { if (appView === 'vsl' && vslState.modo === 'exemplos') vslExLoad(); }, 5000);
  if (appView === 'vsl' && vslState.modo === 'exemplos') renderVslExamples();
}
let vslExTimer = null;
function vslExSearch(v) { vslState.ex.q = v; clearTimeout(vslExTimer); vslExTimer = setTimeout(vslExLoad, 250); }
async function vslExAdd() {
  const links = (document.getElementById('vslExLinks')?.value || '').trim();
  const tags = document.getElementById('vslExTags')?.value || '';
  if (!links) { showToast('Cole pelo menos um link do YouTube ou do Instagram.'); return; }
  vslState.ex.enviando = true; renderVslExamples();
  const r = await api('/api/vsl-exemplos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ links, tags }) }).catch((e) => ({ ok: false, error: e.message }));
  vslState.ex.enviando = false;
  if (!r.ok) { showToast(r.error || 'Não foi possível adicionar.'); renderVslExamples(); return; }
  vslState.ex.links = ''; vslState.ex.tags = '';
  showToast(`${r.aceitos} link(s) na fila.${r.invalidos?.length ? ` ${r.invalidos.length} ignorado(s): ${r.invalidos[0].erro}` : ''}`);
  await vslExLoad();
}
async function vslExTranscribe() {
  const r = await api('/api/vsl-exemplos/transcrever', { method: 'POST' }).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Não foi possível transcrever.'); return; }
  showToast(r.jaRodando ? 'A transcrição já está rodando.' : 'Transcrevendo os exemplos sem texto, no computador.');
  vslExLoad();
}
async function vslExOpen(refId) {
  vslState.ex.sel = refId; vslState.ex.det = null;
  renderVslExamples();
  vslState.ex.det = await api('/api/vsl-exemplos/' + encodeURIComponent(refId)).catch(() => null);
  if (vslState.ex.sel === refId) renderVslExamples();
}
async function vslExPick(refId) {
  const it = vslState.item;
  if (!it) { showToast('Abra ou crie uma VSL em "Minhas VSLs" para usar o exemplo.'); return; }
  const atual = it.briefing.exemplos || [];
  if (atual.includes(refId)) { showToast('Este exemplo já está na VSL.'); return; }
  const exemplos = [...atual, refId].slice(-2);
  const r = await api('/api/vsl/' + encodeURIComponent(it.id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ briefing: { ...it.briefing, exemplos } }) }).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Não foi possível usar o exemplo.'); return; }
  vslState.item = r.vsl; vslState.dirty = false;
  showToast(`Exemplo ligado a "${it.titulo}". Gere a VSL de novo para usar a estrutura dele.`);
  renderVslExamples();
}
async function vslExUnpick(refId) {
  const it = vslState.item;
  if (!it) return;
  Object.assign(it.briefing, vslBriefingFromForm());
  const exemplos = (it.briefing.exemplos || []).filter((x) => x !== refId);
  const r = await api('/api/vsl/' + encodeURIComponent(it.id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ briefing: { ...it.briefing, exemplos } }) }).catch((e) => ({ ok: false, error: e.message }));
  if (r.ok) { vslState.item = r.vsl; vslState.dirty = false; }
  renderVslView();
}
async function vslExRemove(refId) {
  if (!confirmInline('vslExRm-' + refId)) return;
  const r = await api('/api/library/references/' + encodeURIComponent(refId), { method: 'DELETE' }).catch((e) => ({ ok: false, error: e.message }));
  if (r.ok === false) { showToast(r.error || 'Não foi possível remover.'); return; }
  vslState.ex.sel = ''; vslState.ex.det = null;
  await vslExLoad();
}
const vslMin = (s) => { const n = Math.round(Number(s) || 0); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

function renderVslExamples() {
  const pane = document.getElementById('detailPane');
  if (!pane) return;
  const d = vslState.ex.data;
  const itens = d?.itens || [];
  const sel = itens.find((x) => x.refId === vslState.ex.sel);
  const jobs = (d?.jobs || []);
  const semTexto = itens.filter((x) => !x.palavras).length;
  const it = vslState.item;
  const cards = itens.map((x) => `<button type="button" class="vsl-ex ${x.refId === vslState.ex.sel ? 'active' : ''}" onclick="vslExOpen('${escHtml(x.refId)}')">
      <div class="vsl-ex-thumb">${x.thumbUrl ? `<img src="${escHtml(x.thumbUrl)}" alt="" loading="lazy">` : ''}<span>${vslMin(x.duracao)}</span></div>
      <b>${escHtml(x.titulo)}</b>
      <small>${escHtml(x.autor || x.plataforma || '')}${x.palavras ? ` · ${x.palavras} palavras` : ' · sem transcrição'}</small>
      <span class="vsl-ex-tags">${x.tags.map((t) => `<i>${escHtml(t)}</i>`).join('')}</span>
    </button>`).join('');
  const usados = new Set(it?.briefing?.exemplos || []);
  const detalhe = sel ? `<div class="vsl-ex-det">
      <div class="rt-head"><h3>${escHtml(sel.titulo)}</h3>
        <div class="btn-row">
          <button type="button" class="sm primary" onclick="vslExPick('${escHtml(sel.refId)}')" ${usados.has(sel.refId) ? 'disabled' : ''}>${usados.has(sel.refId) ? 'Já está na VSL' : it ? `Usar em "${escHtml(it.titulo)}"` : 'Usar numa VSL'}</button>
          ${sel.url ? `<a class="btn-link sm" href="${escHtml(sel.url)}" target="_blank" rel="noopener">Original ↗</a>` : ''}
          <button type="button" class="sm ghost danger" onclick="vslExRemove('${escHtml(sel.refId)}')">Remover</button>
        </div></div>
      <p class="cs-hint">${escHtml(sel.autor || '')} · ${vslMin(sel.duracao)} · ${escHtml(sel.plataforma || '')}${sel.idioma ? ' · ' + escHtml(sel.idioma) : ''}. Vídeo de terceiros: só para estudar a estrutura. Não republique nem copie falas.</p>
      ${sel.videoUrl ? `<video src="${escHtml(sel.videoUrl)}" controls preload="metadata" class="vsl-ex-video"></video>` : ''}
      ${vslMapaHtml(sel)}
      <h4>Transcrição</h4>
      <div class="vsl-ex-text">${vslState.ex.det ? (vslState.ex.det.transcricao ? escHtml(vslState.ex.det.transcricao) : 'Ainda sem transcrição.') : '<span class="spinner"></span>'}</div>
    </div>` : '';

  pane.innerHTML = `<div class="ch-view">
    <section class="ch-side">
      ${vslModeTabs()}
      <div class="vsl-ex-add">
        <b>Adicionar exemplos</b>
        <textarea id="vslExLinks" rows="4" placeholder="Links do YouTube ou do Instagram, um por linha" oninput="vslState.ex.links=this.value">${escHtml(vslState.ex.links)}</textarea>
        <input id="vslExTags" placeholder="Tags: carreira, emagrecimento..." value="${escHtml(vslState.ex.tags)}" oninput="vslState.ex.tags=this.value">
        <button type="button" class="primary sm" onclick="vslExAdd()" ${vslState.ex.enviando ? 'disabled' : ''}>${vslState.ex.enviando ? '<span class="spinner"></span>' : 'Baixar e guardar'}</button>
        <small class="cs-hint">Baixa em 480p e transcreve no computador. Instagram privado usa a sessão do Chrome.</small>
      </div>
      ${jobs.map((j) => `<div class="vsl-job ${j.status}"><b>${j.status === 'running' ? '<span class="spinner"></span> ' : j.status === 'done' ? '✓ ' : '⚠ '}${escHtml(j.label.replace('vsl-exemplos:', '') === 'transcrever' ? 'Transcrição' : 'Download de ' + j.label.replace('vsl-exemplos:', '') + ' link(s)')}</b>${j.log.map((l) => `<small>${escHtml(l)}</small>`).join('')}</div>`).join('')}
      ${it ? `<p class="cs-hint">VSL aberta: <b>${escHtml(it.titulo)}</b></p>` : ''}
    </section>
    <section class="ch-main">
      <div class="vsl-ex-bar">
        <input type="search" placeholder="Buscar nos exemplos e nas transcrições" value="${escHtml(vslState.ex.q)}" oninput="vslExSearch(this.value)">
        <button type="button" class="cmd-chip ${!vslState.ex.tag ? 'active' : ''}" onclick="vslState.ex.tag='';vslExLoad()">todas</button>
        ${(d?.tags || []).map((t) => `<button type="button" class="cmd-chip ${vslState.ex.tag === t ? 'active' : ''}" onclick="vslState.ex.tag='${escHtml(t)}';vslExLoad()">${escHtml(t)}</button>`).join('')}
        ${semTexto && d?.transcricaoLocal ? `<button type="button" class="sm ghost" onclick="vslExTranscribe()">Transcrever ${semTexto} sem texto</button>` : ''}
      </div>
      ${!d ? '<p class="cs-hint"><span class="spinner"></span> Carregando exemplos...</p>' : ''}
      ${detalhe}
      <div class="vsl-ex-grid">${cards || (d ? '<p class="cs-hint">Nenhum exemplo ainda. Cole links ao lado.</p>' : '')}</div>
    </section>
  </div>`;
}

/* ---------- Ferramentas da VSL: pesquisa, revisão, produção, anúncios, player e retenção ---------- */
const vslPost = (sub, body = {}) => api('/api/vsl/' + encodeURIComponent(vslState.item.id) + sub, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch((e) => ({ ok: false, error: e.message }));
vslState.busy = '';
vslState.form = { pesqLinks: '', pesqBusca: '', modo: 'storyboard', formatos: ['narrada'], leads: [], renderizar: false, csv: '' };

async function vslReload() {
  const r = await api('/api/vsl/' + encodeURIComponent(vslState.item.id)).catch(() => null);
  if (r?.vsl) vslState.item = r.vsl;
  vslWatch();
  renderVslView();
}
async function vslTask(tarefa, msg) {
  if (vslState.dirty) { showToast('Salve o roteiro antes.'); return; }
  vslState.busy = tarefa; renderVslView();
  const r = await vslPost('/tarefa/' + tarefa, { providerId: selectedAiProvider });
  vslState.busy = '';
  if (!r.ok) { showToast(r.error || 'A IA não respondeu.'); renderVslView(); return; }
  vslState.item = r.vsl; showToast(msg); renderVslView();
}
async function vslStartJob(sub, body, msg) {
  const r = await vslPost(sub, body);
  if (!r.ok) { showToast(r.error || 'Não foi possível iniciar.'); return; }
  showToast(msg);
  await vslReload();
}
function vslJobsHtml(prefix) {
  const jobs = (vslState.item?.jobs || []).filter((j) => j.label.startsWith(prefix)).slice(-2);
  return jobs.map((j) => `<div class="vsl-job ${j.status}"><b>${j.status === 'running' ? '<span class="spinner"></span> Rodando' : j.status === 'done' ? '✓ Concluído' : '⚠ Falhou'}</b>${j.log.map((l) => `<small>${escHtml(l)}</small>`).join('')}</div>`).join('');
}
const vslBusyBtn = (id, label, onclick, cls = 'primary sm') => `<button type="button" class="${cls}" onclick="${onclick}" ${vslState.busy ? 'disabled' : ''}>${vslState.busy === id ? '<span class="spinner"></span> Trabalhando...' : label}</button>`;
const vslNeedScript = (it) => (!it.secoes?.length ? '<p class="cs-hint">Gere o roteiro da VSL primeiro.</p>' : '');

/* Pesquisa da linguagem do público */
function vslPesquisaHtml(it) {
  const p = it.pesquisa;
  const f = vslState.form;
  const lista = (nome, arr) => (arr?.length ? `<div class="vsl-pq"><h4>${nome}</h4>${arr.map((x) => `<div class="vsl-pq-item"><b>${escHtml(x.frase)}</b>${x.vezes ? ` <small>${x.vezes}x</small>` : ''}${x.citacao ? `<q>${escHtml(x.citacao)}</q>` : ''}</div>`).join('')}</div>` : '');
  return `<div class="vsl-tool">
    <p class="cs-hint">Lê os comentários de vídeos do YouTube sobre o nicho (sem baixar os vídeos) e separa as palavras que o público usa para dor, desejo e objeção. A IA usa isso no plano e no roteiro. Comentários do Instagram não são lidos.</p>
    <div class="vsl-form">
      <label>Termo de busca no YouTube<input placeholder="ex.: transição de carreira depois dos 30" value="${escHtml(f.pesqBusca || it.briefing.nicho || '')}" oninput="vslState.form.pesqBusca=this.value"></label>
      <label>Links do YouTube (opcional, um por linha)<textarea rows="3" oninput="vslState.form.pesqLinks=this.value" placeholder="Vídeos de concorrentes ou do nicho com muitos comentários">${escHtml(f.pesqLinks)}</textarea></label>
      <small class="cs-hint">Os exemplos de VSL ligados a esta VSL também entram.</small>
      <div class="btn-row"><button type="button" class="primary sm" onclick="vslStartJob('/pesquisa',{busca:vslState.form.pesqBusca||vslState.item.briefing.nicho||'',links:vslState.form.pesqLinks,providerId:selectedAiProvider},'Pesquisa iniciada. Leva alguns minutos.')">Pesquisar comentários</button></div>
    </div>
    ${vslJobsHtml('vsl-pesquisa')}
    ${p ? `<div class="vsl-pq-res">
      <p class="cs-hint">${p.comentariosUsados} comentários de ${p.videos.length} vídeo(s), em ${new Date(p.feitaEm).toLocaleDateString('pt-BR')}. ${escHtml(p.resumoPublico || '')}</p>
      <div class="btn-row"><button type="button" class="sm" onclick="vslApplyResearch()">Aplicar ao briefing</button></div>
      ${lista('Dores', p.dores)}${lista('Desejos', p.desejos)}${lista('Objeções', p.objecoes)}${lista('Crenças', p.crencas)}${lista('Já tentaram', p.tentativas)}
      ${p.palavras?.length ? `<div class="vsl-pq"><h4>Palavras do público</h4><p>${p.palavras.map((w) => `<span class="micro-tag">${escHtml(w)}</span>`).join(' ')}</p></div>` : ''}
    </div>` : ''}
  </div>`;
}
async function vslApplyResearch() {
  const it = vslState.item, p = it.pesquisa;
  if (!p) return;
  const junta = (atual, arr) => [atual, ...(arr || []).slice(0, 6).map((x) => `"${x.frase}"`)].filter(Boolean).join('\n').slice(0, 1500);
  const b = { ...it.briefing, dores: junta(it.briefing.dores, p.dores), desejos: junta(it.briefing.desejos, p.desejos), objecoes: junta(it.briefing.objecoes, p.objecoes) };
  const r = await api('/api/vsl/' + encodeURIComponent(it.id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ briefing: b }) }).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Não foi possível salvar.'); return; }
  showToast('Dores, desejos e objeções do público adicionados ao briefing.');
  vslState.aba = 'briefing'; await vslReload();
}

/* Revisão de políticas de anúncio */
function vslRevisaoHtml(it) {
  const pol = it.politicas;
  const cor = { alta: 'danger', media: 'warn', baixa: '' };
  return vslNeedScript(it) || `<div class="vsl-tool">
    <p class="cs-hint">A IA lê o roteiro como um revisor de anúncios da Meta, do Google e do YouTube e aponta trechos que costumam reprovar anúncio ou derrubar conta, com uma reescrita segura. É uma triagem: as regras de cada plataforma mudam e a decisão final é sua.</p>
    <div class="btn-row">${vslBusyBtn('politicas', pol ? 'Revisar de novo' : 'Revisar o roteiro', "vslTask('politicas','Revisão pronta.')")}</div>
    ${pol ? `<p class="cs-hint">${escHtml(pol.resumo || '')} (${pol.itens.length} ponto(s), ${new Date(pol.revisadoEm).toLocaleDateString('pt-BR')})</p>
      ${pol.itens.map((x, i) => `<div class="vsl-pol ${cor[x.gravidade] || ''}">
        <div class="vsl-pol-head"><span class="micro-tag">${escHtml(x.gravidade)}</span><b>${escHtml(x.risco)}</b></div>
        <q>${escHtml(x.trecho)}</q>
        ${x.sugestao ? `<p><b>Sugestão:</b> ${escHtml(x.sugestao)}</p>` : ''}
        <div class="btn-row">${x.sugestao ? `<button type="button" class="sm" onclick="vslApplyFix(${i})">Trocar no roteiro</button>` : ''}</div>
      </div>`).join('') || '<p class="cs-hint">Nenhum ponto de risco encontrado.</p>'}` : ''}
  </div>`;
}
function vslApplyFix(i) {
  const it = vslState.item, x = it.politicas?.itens?.[i];
  if (!x) return;
  for (const s of it.secoes) for (const b of s.blocos) {
    if (b.fala.includes(x.trecho)) {
      b.fala = b.fala.replace(x.trecho, x.sugestao);
      vslState.dirty = true; it.politicas.itens.splice(i, 1);
      showToast('Trecho trocado. Salve o roteiro na aba Roteiro.');
      renderVslView(); return;
    }
  }
  vslCopy(x.sugestao, 'Não achei o trecho exato no roteiro. A sugestão foi copiada para você colar.');
}

/* Leads em teste, formatos e provas */
function vslProducaoHtml(it) {
  if (!it.secoes?.length) return vslNeedScript(it);
  const f = vslState.form, caps = capabilities || {};
  const provas = it.provasLista || [];
  const leads = it.plano?.leads || [];
  const v = it.variantes;
  const modoOpt = (id, nome, ok = true) => `<option value="${id}" ${f.modo === id ? 'selected' : ''} ${ok ? '' : 'disabled'}>${nome}</option>`;
  const chk = (arr, val, label) => `<label class="vsl-chk"><input type="checkbox" ${f[arr].includes(val) ? 'checked' : ''} onchange="vslToggle('${arr}',${JSON.stringify(val).replace(/"/g, '&quot;')},this.checked)"> ${label}</label>`;
  return `<div class="vsl-tool">
    <h4>Provas no vídeo</h4>
    <p class="cs-hint">Cada marcador de prova do roteiro pode receber um print (depoimento, resultado, matéria). Na montagem ele entra como cena no momento em que a fala chega ali. Use só provas reais e com autorização.</p>
    ${provas.length ? `<div class="vsl-provas">${provas.map((p) => `<div class="vsl-prova">
      ${p.arquivo ? `<img src="/api/vsl/${encodeURIComponent(it.id)}/prova/${encodeURIComponent(p.arquivo)}?t=${Date.now()}" alt="">` : '<div class="vsl-prova-vazia">sem imagem</div>'}
      <small>${escHtml(p.secao)}</small><b>${escHtml(p.marcador)}</b>
      <label class="sm cr-file">${p.arquivo ? 'Trocar' : 'Enviar print'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onchange="vslUploadProof(${p.idx},this)"></label>
    </div>`).join('')}</div>` : '<p class="cs-hint">O roteiro não tem marcadores [PROVA: ...].</p>'}

    <h4>Montar sem gravar</h4>
    <div class="vsl-form">
      <label>Voz<select onchange="vslState.form.modo=this.value">${modoOpt('storyboard', 'Rascunho sem voz')}${modoOpt('voice-kokoro', 'Kokoro (local)', caps.kokoroConfigured)}${modoOpt('voice-gemini', 'Gemini', caps.geminiTtsConfigured)}</select></label>
      <label class="vsl-chk"><input type="checkbox" ${f.renderizar ? 'checked' : ''} onchange="vslState.form.renderizar=this.checked"> Renderizar os MP4 no fim (demora)</label>
    </div>
    <div class="vsl-cards">
      <div class="vsl-card"><b>Mesmo roteiro em outros formatos</b><p>Narrada com cenas animadas, ou "texto na tela" (frase a frase, estilo ugly VSL), para testar qual converte melhor no seu público.</p>
        ${chk('formatos', 'narrada', 'Narrada com cenas')}${chk('formatos', 'texto', 'Texto na tela')}
        <button type="button" class="primary sm" onclick="vslProduce('formatos')">Montar formatos</button></div>
      <div class="vsl-card"><b>Testar leads</b><p>O corpo é montado uma vez; cada lead vira uma abertura própria. Com render, sai um MP4 completo por lead para subir no player e comparar a retenção.</p>
        ${leads.map((l, i) => chk('leads', i, `Lead ${i + 1}: ${escHtml(l.angulo)}`)).join('') || '<small class="cs-hint">O plano não tem leads.</small>'}
        <button type="button" class="primary sm" onclick="vslProduce('variantes')" ${leads.length ? '' : 'disabled'}>Montar variantes</button></div>
    </div>
    ${vslJobsHtml('vsl-producao')}
    ${v?.itens?.length ? `<h4>Variantes</h4><div class="vsl-var">${v.itens.map((x) => `<div><b>Lead ${x.lead + 1}</b> · ${escHtml(x.angulo)} · <a href="#" onclick="event.preventDefault();currentSlug='${escHtml(x.slug)}';setAppView('editor')">abrir abertura</a>${x.arquivo ? ` · <a href="/api/vsl/${encodeURIComponent(it.id)}/variante/${encodeURIComponent(x.arquivo)}" download>baixar MP4</a>` : ''}</div>`).join('')}</div>` : ''}
    ${it.projetos?.length ? `<h4>Projetos desta VSL</h4><div class="vsl-var">${it.projetos.map((p) => `<div><span class="micro-tag">${escHtml(p.papel)}</span> <a href="#" onclick="event.preventDefault();currentSlug='${escHtml(p.slug)}';setAppView('editor')">${escHtml(p.slug)}</a></div>`).join('')}</div>` : ''}
  </div>`;
}
function vslToggle(arr, val, on) {
  const a = vslState.form[arr].filter((x) => x !== val);
  if (on) a.push(val);
  vslState.form[arr] = a;
}
function vslProduce(acao) {
  if (vslState.dirty) { showToast('Salve o roteiro antes.'); return; }
  const f = vslState.form;
  if (acao === 'formatos' && !f.formatos.length) { showToast('Escolha pelo menos um formato.'); return; }
  if (acao === 'variantes' && !f.leads.length) { showToast('Escolha pelo menos uma lead.'); return; }
  vslStartJob('/producao', { acao, modo: f.modo, formatos: f.formatos, leads: f.leads, renderizar: f.renderizar }, 'Montagem iniciada. Acompanhe aqui; os projetos aparecem no Editor.');
}
async function vslUploadProof(idx, input) {
  const file = input.files?.[0];
  if (!file) return;
  const r = await fetch('/api/vsl/' + encodeURIComponent(vslState.item.id) + '/prova/' + idx, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': encodeURIComponent(file.name) }, body: file }).then((x) => x.json()).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Falha no envio.'); return; }
  vslState.item = r.vsl; showToast('Prova guardada.'); renderVslView();
}

/* Anúncios a partir das leads */
function vslAnunciosHtml(it) {
  const ads = it.anuncios || [];
  return vslNeedScript(it) || `<div class="vsl-tool">
    <p class="cs-hint">Anúncios curtos (20 a 35 s) que levam para esta VSL, cada um nascido de uma lead do plano, com a mesma promessa e as mesmas palavras da abertura. Quem clica já chega aquecido.</p>
    <div class="btn-row">${vslBusyBtn('anuncios', ads.length ? 'Escrever de novo' : 'Escrever anúncios', "vslTask('anuncios','Anúncios prontos.')")}</div>
    <div class="vsl-ads">${ads.map((a, i) => `<div class="vsl-ad">
      <b>${escHtml(a.titulo)}</b><small>da lead ${a.lead + 1}</small>
      ${a.ganchos.length ? `<p class="cs-hint">Ganchos para testar:</p><ul>${a.ganchos.map((g) => `<li>${escHtml(g)}</li>`).join('')}</ul>` : ''}
      ${a.blocos.map((b) => `<p>${escHtml(b.fala)}${b.visual ? `<br><small class="cs-hint">Tela: ${escHtml(b.visual)}</small>` : ''}</p>`).join('')}
      ${a.cta ? `<p><b>${escHtml(a.cta)}</b></p>` : ''}
      <div class="btn-row"><button type="button" class="sm primary" onclick="vslAdToCreate(${i})">Abrir no Criar vídeo</button><button type="button" class="sm ghost" onclick="vslCopy(vslState.item.anuncios[${i}].blocos.map((b)=>b.fala).join('\\n'),'Anúncio copiado.')">Copiar</button></div>
    </div>`).join('')}</div>
  </div>`;
}
function vslAdToCreate(i) {
  const it = vslState.item, a = it.anuncios?.[i];
  if (!a) return;
  if (!createState.tipoId && !createState.inspiracaoSlug) createState.tipoId = 'tipografia';
  createState.tema = a.titulo; createState.titulo = `${it.titulo} anuncio ${i + 1}`.slice(0, 60);
  createState.roteiro = { titulo: a.titulo, blocos: a.blocos.map((b) => ({ ...b })), revisar: ['Anúncio gerado no Estúdio de VSL: confira promessa e regras da plataforma.'] };
  createState.check = null; createState.iniciado = false; createState.erro = '';
  createState.marca = it.briefing.marca || createState.marca;
  setAppView('home');
  showToast('Anúncio aberto no Criar vídeo. Escolha o tipo e a voz e confirme.');
}

/* Kit do player */
function vslPlayerHtml(it) {
  const k = it.kit || {};
  const t = k.textos;
  const img = (nome, label) => (k.arquivos?.[nome] ? `<figure><img src="/api/vsl/${encodeURIComponent(it.id)}/kit/${nome}.png?t=${encodeURIComponent(k.montadoEm || '')}" alt="${label}"><figcaption>${label} · <a href="/api/vsl/${encodeURIComponent(it.id)}/kit/${nome}.png" download>baixar</a></figcaption></figure>` : '');
  const pitch = it.mapaTempo?.secoes?.find((s) => s.id === 'oferta')?.inicio;
  return vslNeedScript(it) || `<div class="vsl-tool">
    <p class="cs-hint">O que configurar no player (VTurb, Panda ou outro): headline acima do vídeo, miniaturas de recuperação quando a pessoa pausa e o segundo em que o botão de compra deve aparecer.</p>
    <div class="vsl-kv"><span>Botão aparece em</span><b>${pitch != null ? vslMin(pitch) : '?'}</b><small class="cs-hint">${escHtml(it.mapaTempo?.fonte || '')}${it.mapaTempo?.slug ? '' : '. Monte ou grave a VSL para ter o tempo real.'}</small></div>
    <div class="btn-row">${vslBusyBtn('kit', t ? 'Escrever textos de novo' : 'Escrever textos do player', "vslTask('kit','Textos do player prontos.')")}
      ${t ? `<button type="button" class="sm" onclick="vslBuildKit()">${k.arquivos ? 'Refazer miniaturas' : 'Gerar miniaturas'}</button>` : ''}
      ${k.arquivos ? `<a class="btn-link sm" href="/api/vsl/${encodeURIComponent(it.id)}/kit/kit.json" download>kit.json</a>` : ''}</div>
    ${t ? `<div class="vsl-kit">${[['headline', 'Headline acima do player'], ['thumbInicio', 'Miniatura antes do play'], ['thumbPausa', 'Miniatura ao pausar antes do pitch'], ['thumbPosPitch', 'Miniatura ao pausar depois do pitch'], ['textoBotao', 'Texto do botão']].map(([id, nome]) => `<div class="vsl-kv"><span>${nome}</span><b>${escHtml(t[id] || '')}</b><button type="button" class="ghost sm" onclick="vslCopy(vslState.item.kit.textos['${id}']||'')">copiar</button></div>`).join('')}</div>` : ''}
    <div class="vsl-thumbs">${img('thumbInicio', 'Antes do play')}${img('thumbPausa', 'Pausa antes do pitch')}${img('thumbPosPitch', 'Pausa depois do pitch')}</div>
  </div>`;
}
async function vslBuildKit() {
  const r = await vslPost('/kit');
  if (!r.ok) { showToast(r.error || 'Falha ao gerar.'); return; }
  vslState.item = r.vsl; showToast('Miniaturas geradas.'); renderVslView();
}

/* Retenção */
function vslRetencaoHtml(it) {
  const rt = it.retencao;
  const a = rt?.analise;
  let grafico = '';
  if (rt?.pontos?.length) {
    const pts = rt.pontos, W = 720, H = 180, tMax = Math.max(...pts.map((p) => p.t)) || 1;
    const x = (t) => (t / tMax) * W, y = (r) => H - (Math.max(0, Math.min(100, r)) / 100) * H;
    const linha = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.r).toFixed(1)}`).join(' ');
    const secoes = (it.mapaTempo?.secoes || []).map((s) => `<line x1="${x(s.inicio)}" x2="${x(s.inicio)}" y1="0" y2="${H}" class="sec"/><text x="${x(s.inicio) + 3}" y="12">${escHtml(s.nome.split(' ')[0])}</text>`).join('');
    const quedas = (a?.quedas || []).map((q) => `<rect x="${x(q.de)}" width="${Math.max(2, x(q.ate) - x(q.de))}" y="0" height="${H}" class="drop"/>`).join('');
    grafico = `<svg class="vsl-ret" viewBox="0 0 ${W} ${H + 4}" role="img" aria-label="Curva de retenção">${quedas}${secoes}<path d="${linha}"/></svg>`;
  }
  return vslNeedScript(it) || `<div class="vsl-tool">
    <p class="cs-hint">Cole o CSV de retenção do player (VTurb, Panda, YouTube Studio ou planilha) com duas colunas: tempo (segundos ou mm:ss) e % de pessoas assistindo. O estúdio marca as maiores quedas e mostra qual parte do roteiro estava sendo falada. Os tempos vêm das legendas do projeto montado desta VSL ou, sem ele, de uma estimativa.</p>
    <div class="vsl-form"><textarea rows="5" placeholder="tempo;retencao&#10;0;100&#10;0:15;82&#10;0:30;71" oninput="vslState.form.csv=this.value">${escHtml(vslState.form.csv)}</textarea>
      <div class="btn-row"><label class="sm cr-file">Abrir arquivo CSV<input type="file" accept=".csv,text/csv,text/plain" hidden onchange="vslCsvFile(this)"></label><button type="button" class="primary sm" onclick="vslRetention()">Analisar retenção</button></div></div>
    ${a ? `<div class="vsl-kit">
      <div class="vsl-kv"><span>Retenção no 1º minuto</span><b>${a.primeiroMinuto}%</b></div>
      ${a.noPitch != null ? `<div class="vsl-kv"><span>Chegaram ao pitch (${vslMin(a.pitchSeg)})</span><b>${a.noPitch}%</b></div>` : ''}
      <small class="cs-hint">Tempos: ${escHtml(rt.fonteTempo)}. Compare com as Réguas.</small></div>
      ${grafico}
      <h4>Maiores quedas</h4>
      ${a.quedas.map((q) => {
        const s = it.secoes.find((x) => x.id === q.secaoId);
        const b = s?.blocos?.[q.bloco];
        return `<div class="vsl-pol warn"><div class="vsl-pol-head"><span class="micro-tag">-${q.queda} pts</span><b>${vslMin(q.de)} a ${vslMin(q.ate)} · ${escHtml(q.secao || '')}, bloco ${q.bloco + 1}</b></div>
          ${b ? `<q>${escHtml(b.fala.slice(0, 280))}</q>` : ''}
          <div class="btn-row"><button type="button" class="sm" onclick="vslRewriteDrop('${q.secaoId}',${q.bloco})">Reescrever para segurar</button></div></div>`;
      }).join('') || '<p class="cs-hint">Nenhuma queda forte.</p>'}` : ''}
  </div>`;
}
function vslCsvFile(input) {
  const f = input.files?.[0];
  if (!f) return;
  f.text().then((t) => { vslState.form.csv = t; renderVslView(); });
}
async function vslRetention() {
  if (!vslState.form.csv.trim()) { showToast('Cole o CSV primeiro.'); return; }
  const r = await vslPost('/retencao', { csv: vslState.form.csv });
  if (!r.ok) { showToast(r.error || 'Não foi possível ler o CSV.'); return; }
  vslState.item = r.vsl; renderVslView();
}
function vslRewriteDrop(secId, bloco) {
  vslState.ajustes[secId] = `Muita gente sai no bloco ${bloco + 1} desta seção. Reescreva esse trecho para segurar a atenção: mais curto, abra um loop ou antecipe o que vem, sem mudar a promessa.`;
  vslState.aba = 'roteiro';
  renderVslView();
  vslRewrite(secId);
}

/* Mapa de estrutura dos exemplos */
function vslMapaHtml(sel) {
  const det = vslState.ex.det;
  if (!det) return '';
  const m = det.mapa;
  if (!m) return `<div class="btn-row"><button type="button" class="sm" onclick="vslExMap('${escHtml(sel.refId)}')" ${vslState.busy === 'mapa' || !det.transcricao ? 'disabled' : ''}>${vslState.busy === 'mapa' ? '<span class="spinner"></span> Mapeando...' : 'Mapear estrutura com IA'}</button>${det.transcricao ? '' : '<small class="cs-hint">Transcreva antes.</small>'}</div>`;
  const dur = m.duracao || 1;
  return `<div class="vsl-mapa">
    <h4>Estrutura mapeada</h4>
    <div class="vsl-bar">${m.blocos.map((b, i) => { const fim = m.blocos[i + 1]?.inicio ?? dur; return `<i style="flex:${Math.max(1, fim - b.inicio)}" class="${['oferta', 'fechamento', 'pos-pitch'].includes(b.secao) ? 'pitch' : ''}" title="${vslMin(b.inicio)} ${escHtml(b.secao)}: ${escHtml(b.resumo)}"></i>`; }).join('')}</div>
    <p class="cs-hint">Pitch em ${m.pitchPct ?? '?'}% (${m.pitchSeg != null ? vslMin(m.pitchSeg) : '?'}) · ${m.palavrasPorMin ?? '?'} palavras/min · lead ${escHtml(m.tipoLead || '?')} · ${escHtml(m.formato || '')}</p>
    <ol class="vsl-mapa-list">${m.blocos.map((b) => `<li><b>${vslMin(b.inicio)} ${escHtml(b.secao)}</b> ${escHtml(b.resumo)}</li>`).join('')}</ol>
    ${m.oferta?.length ? `<p><b>Oferta:</b> ${m.oferta.map(escHtml).join(' › ')}</p>` : ''}
    ${m.licoes?.length ? `<p><b>Para modelar:</b> ${m.licoes.map(escHtml).join('; ')}</p>` : ''}
    <button type="button" class="ghost sm" onclick="vslExMap('${escHtml(sel.refId)}')">Mapear de novo</button>
  </div>`;
}
async function vslExMap(refId) {
  vslState.busy = 'mapa'; renderVslExamples();
  const r = await api('/api/vsl-exemplos/' + encodeURIComponent(refId) + '/mapa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ providerId: selectedAiProvider }) }).catch((e) => ({ ok: false, error: e.message }));
  vslState.busy = '';
  if (!r.ok) { showToast(r.error || 'Não foi possível mapear.'); renderVslExamples(); return; }
  if (vslState.ex.det && vslState.ex.sel === refId) vslState.ex.det.mapa = r.mapa;
  showToast('Estrutura mapeada. Ela entra no plano das VSLs que usam este exemplo.');
  renderVslExamples();
}
