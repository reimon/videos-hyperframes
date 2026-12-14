const ICONS = {
  clone: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1"/></svg>',
  video: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/></svg>',
  script: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l5 5v13H6z"/><path d="M14 3v5h5"/><line x1="9" y1="13" x2="16" y2="13"/><line x1="9" y1="17" x2="14" y2="17"/></svg>',
  avatar: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/></svg>',
  mic: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><line x1="12" y1="18" x2="12" y2="21"/><line x1="9" y1="21" x2="15" y2="21"/></svg>',
  layers: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 21 8 12 13 3 8 12 3"/><polyline points="3 13 12 18 21 13"/><polyline points="3 17 12 22 21 17"/></svg>',
  upload: '<svg class="ico-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 20h16"/></svg>',
  play: '<svg class="ico-sm" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
  pause: '<svg class="ico-sm" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
  loop: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
  volOn: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  volOff: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>',
  skipBack: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="5" x2="5" y2="19"/><polygon points="19 5 9 12 19 19 19 5"/></svg>',
  skipFwd: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="5" x2="19" y2="19"/><polygon points="5 5 15 12 5 19 5 5"/></svg>',
  stepPrev: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',
  stepNext: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
  magnet: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15V5a2 2 0 0 1 2-2h1v8a3 3 0 0 0 6 0V3h1a2 2 0 0 1 2 2v10a6 6 0 0 1-12 0z"/></svg>',
  scissors: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>',
  expand: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
  eye: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19"/><line x1="2" y1="2" x2="22" y2="22"/></svg>',
  zoomIn: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>',
  zoomOut: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/><line x1="8" y1="11" x2="14" y2="11"/></svg>',
  send: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>',
  check: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  refresh: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
  arrowRight: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
  alert: '<svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
};

const SCENE_COLORS = {
  hook: '#38bdf8', statement: '#94a3b8', list: '#34d399', flow: '#60a5fa',
  swap: '#d9913b', paths: '#a884d8', cta: '#df6c7d', chart: '#6395d8',
  tree: '#4cc38a', stat: '#dfb84b', media: '#8b92a1', 'person-kinetic': '#db8956',
  'broll-full': '#7b87d6', 'pip-demo': '#4cb5aa', 'floating-overlay': '#c97bc9',
  'stage-3d': '#58a6d8', 'stage-3d-full': '#3f8fc4', 'cutout-layer': '#d6749e', 'virtual-studio-3d': '#a884d8', 'live-cursor': '#e5c158', 'clone-row': '#34d399', 'orbit-ring': '#f3e5ab', 'code-body': '#22c55e', codigo: '#f59e0b'
};

let appView = 'home'; // 'home' | 'clone' | 'editor'
let projects = [], brands = [], sharedLibrary = [], editorialData = { scripts: [], radarItems: [] }, doctorData = null, capabilities = null;
let currentSlug = null, currentDetail = null, newSelectedFile = null, newCreateMode = 'recording';
let activeTab = 'scenes', leftMode = 'chat', chatBySlug = {}, selectedAiProvider = '', activeFilter = 'all', activeBrandFilter = 'all', sidebarGroupBy = 'category', selectedExport = null, playerMode = 'exports', studioUp = false, busy = false, jobProgress = 0, logText = 'Nenhuma ação executada ainda.', consoleOpen = false;
let draftScenes = [], draftPunchIns = [], selectedSceneIdx = 0, scenesDirty = false;
let draftCaptions = [], draftCapStyle = {}, captionsDirty = false;
let playheadSec = 0, timelineZoom = 1, isScrubbing = false;
let nleLoop = false, nleMuted = false, nleSpeed = 1, nleStageScale = 'fit', nleVolume = 1;
let snapEnabled = true, inOutEnabled = false, inPoint = 0, outPoint = 0;
let hiddenTracks = { scenes: false, video: false, captions: false, person: false, audio: false, endcard: false };

// Estado do assistente Clonar Vídeo
let cloneState = {
  refUrl: '',
  language: 'auto',
  analyzing: false,
  analysis: null,
  skipRef: false,
  scriptText: '',
  translating: false,
  translateTarget: 'Português (Brasil)',
  aiProviderId: '',
  mode: 'avatar', // 'avatar' | 'voice' | 'storyboard'
  visualStyle: 'split', // 'split' | 'full' | 'studio3d'
  voiceEngine: 'voice-heygen', // 'voice-heygen' | 'voice-convert' | 'voice-gemini' | 'voice-kokoro' | 'voice-upload'
  geminiVoice: 'Charon',
  kokoroVoice: 'pf_dora',
  avatarId: '',
  speed: 1.0,
  brand: 'kaiketsu',
  projectTitle: '',
  uploadedAudioPath: '',
  uploadedAudioName: '',
  audioPreviewUrl: '',
  isRecordingMic: false,
  micSeconds: 0,
  generating: false,
  genJobId: '',
  genSlug: '',
  genMode: '',
  genStartedAt: 0,
  genProgress: 0,
  genLog: '',
  genError: '',
  genMotionPaused: false,
  genShowConsole: true,
  genInspectedStep: -1,
  genTickerIdx: 0,
  genReconnecting: false,
  createdSlug: null
};
let micRecorder = null, micChunks = [], micTimer = null;
let cloneLiveInterval = null, cloneActiveEs = null, cloneReconnectTimer = null;
const CLONE_JOB_STORAGE_KEY = 'dublo_active_clone_job_v1';

// Fallback de light-dismiss para <dialog closedby="any"> em Safari (modern-web-guidance)
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const isOutsideDialog = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutsideDialog(e, dialog); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && isOutsideDialog(e, dialog)) dialog.close(); });
  }
}

function escHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function slugifyLocal(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 38) || 'video-clonado';
}

function fmtTc(sec) {
  const s = Math.max(0, Number(sec || 0));
  const m = Math.floor(s / 60);
  const rem = (s % 60).toFixed(2).padStart(5, '0');
  return String(m).padStart(2, '0') + ':' + rem;
}

function getTimelineDuration() {
  return Math.max(1, Number(currentDetail?.video?.duration || 1));
}

function updateNavActive() {
  document.getElementById('navHome')?.classList.toggle('active', appView === 'home');
  document.getElementById('navClone')?.classList.toggle('active', appView === 'clone');
  document.getElementById('navLibrary')?.classList.toggle('active', appView === 'library');
  document.getElementById('navVoiceBrand')?.classList.toggle('active', appView === 'voicebrand');
  document.getElementById('navEditor')?.classList.toggle('active', appView === 'editor');
  document.getElementById('sbBtnHome')?.classList.toggle('active', appView === 'home');
  document.getElementById('sbBtnClone')?.classList.toggle('active', appView === 'clone');
  document.getElementById('sbBtnLibrary')?.classList.toggle('active', appView === 'library');
  document.getElementById('sbBtnVoiceBrand')?.classList.toggle('active', appView === 'voicebrand');
  for (const [id, v] of [['navCanais', 'canais'], ['sbBtnCanais', 'canais'], ['navRoteiros', 'roteiros'], ['sbBtnRoteiros', 'roteiros'], ['navVsl', 'vsl'], ['sbBtnVsl', 'vsl']]) document.getElementById(id)?.classList.toggle('active', appView === v);
}

async function setAppView(view) {
  // O plano de estilo só segue para o Clonar quando vem do Criar vídeo (caminho "minha voz").
  if (view === 'clone' && !createState.levarEstilo) cloneState.estilo = null;
  createState.levarEstilo = false;
  appView = view;
  updateNavActive();
  if (view === 'editor' && !currentDetail && projects.length) {
    await selectProject(currentSlug || projects[0].slug, true);
    return;
  }
  if (view === 'voicebrand' && !vbState.session) {
    await loadVoiceBrandSession();
    return;
  }
  if (view === 'library') {
    await loadReferenceLibrary();
    return;
  }
  if (view === 'canais') { renderActiveView(); await loadChannels(); return; }
  if (view === 'roteiros') { renderActiveView(); await loadScripts(); return; }
  if (view === 'vsl') { renderActiveView(); await loadVsls(); return; }
  if (view === 'clone' && !libraryState.loaded) {
    loadReferenceLibrary({ silent: true });
  }
  renderActiveView();
}

function renderActiveView() {
  updateNavActive();
  if (appView === 'home') renderHomeView();
  else if (appView === 'clone') renderCloneView();
  else if (appView === 'library') renderLibraryView();
  else if (appView === 'voicebrand') renderVoiceBrandView();
  else if (appView === 'canais') renderChannelsView();
  else if (appView === 'roteiros') renderScriptsView();
  else if (appView === 'vsl') renderVslView();
  else renderDetail();
}

/* ==================== BIBLIOTECA DE REFERÊNCIAS ==================== */
let libraryState = {
  loaded: false,
  loading: false,
  items: [],
  totalCount: 0,
  totalBytes: 0,
  platforms: [],
  languages: [],
  tags: [],
  q: '',
  platform: 'all',
  used: 'all',
  favorite: false,
  tag: '',
  selectedId: null,
  detailTab: 'transcript',
  savingMeta: false,
  addUrl: '',
  addLang: 'auto',
  adding: false,
  addError: '',
  deletingId: null,
};

function formatBytesMb(bytes) {
  const n = Number(bytes || 0);
  if (!n) return '0 MB';
  if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
  return (n / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatShortDate(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
  } catch {
    return '';
  }
}

function updateLibrarySidebarBadge() {
  const el = document.getElementById('sbLibCount');
  if (!el) return;
  if (libraryState.totalCount > 0) {
    el.style.display = 'inline-flex';
    el.textContent = String(libraryState.totalCount);
  } else {
    el.style.display = 'none';
  }
}

async function loadReferenceLibrary({ silent = false } = {}) {
  if (!silent) {
    libraryState.loading = true;
    if (appView === 'library') renderLibraryView();
  }
  try {
    const qs = new URLSearchParams();
    if (libraryState.q.trim()) qs.set('q', libraryState.q.trim());
    if (libraryState.platform && libraryState.platform !== 'all') qs.set('platform', libraryState.platform);
    if (libraryState.used && libraryState.used !== 'all') qs.set('used', libraryState.used);
    if (libraryState.favorite) qs.set('favorite', '1');
    if (libraryState.tag) qs.set('tag', libraryState.tag);
    const res = await api('/api/library/references' + (qs.toString() ? '?' + qs.toString() : ''));
    if (res && res.ok) {
      libraryState.items = res.items || [];
      libraryState.totalCount = Number(res.totalCount || 0);
      libraryState.totalBytes = Number(res.totalBytes || 0);
      libraryState.platforms = res.platforms || [];
      libraryState.languages = res.languages || [];
      libraryState.tags = res.tags || [];
      libraryState.loaded = true;
      updateLibrarySidebarBadge();
    }
  } catch (err) {
    if (!silent) showToast('Erro ao carregar biblioteca: ' + err.message);
  } finally {
    libraryState.loading = false;
    if (appView === 'library') renderLibraryView();
    else if (appView === 'clone' && !cloneState.analysis) renderCloneView();
  }
}

let libSearchTimer = null;
function onLibrarySearchInput(val) {
  libraryState.q = val;
  clearTimeout(libSearchTimer);
  libSearchTimer = setTimeout(() => loadReferenceLibrary({ silent: true }), 180);
}

function openLibraryDetail(refId) {
  libraryState.selectedId = libraryState.selectedId === refId ? null : refId;
  libraryState.detailTab = 'transcript';
  renderLibraryView();
}

async function toggleLibraryFavorite(refId, ev) {
  if (ev) ev.stopPropagation();
  const item = libraryState.items.find((x) => x.refId === refId);
  if (!item) return;
  const next = !item.favorite;
  item.favorite = next;
  renderLibraryView();
  try {
    await api('/api/library/references/' + encodeURIComponent(refId), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ favorite: next })
    });
    if (libraryState.favorite && !next) await loadReferenceLibrary({ silent: true });
  } catch {
    item.favorite = !next;
    renderLibraryView();
  }
}

async function saveLibraryItemMeta(refId) {
  const titleEl = document.getElementById('libEditTitle');
  const tagsEl = document.getElementById('libEditTags');
  const notesEl = document.getElementById('libEditNotes');
  const title = (titleEl?.value || '').trim();
  const tags = (tagsEl?.value || '').split(',').map((s) => s.trim()).filter(Boolean);
  const notes = notesEl?.value || '';
  libraryState.savingMeta = true;
  renderLibraryView();
  try {
    const res = await api('/api/library/references/' + encodeURIComponent(refId), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, tags, notes })
    });
    if (res.ok && res.item) {
      showToast('Informações salvas na biblioteca.');
      await loadReferenceLibrary({ silent: true });
    }
  } catch (err) {
    showToast('Erro ao salvar: ' + err.message);
  } finally {
    libraryState.savingMeta = false;
    renderLibraryView();
  }
}

async function deleteLibraryItem(refId, ev) {
  if (ev) ev.stopPropagation();
  const item = libraryState.items.find((x) => x.refId === refId);
  const label = item?.title || refId;
  if (!confirm(`Apagar definitivamente "${label}"?\n\nO vídeo MP4, a miniatura, a transcrição e os metadados serão excluídos permanentemente de library/references/. Projetos já criados não serão afetados.`)) return;
  libraryState.deletingId = refId;
  renderLibraryView();
  try {
    const res = await api('/api/library/references/' + encodeURIComponent(refId), { method: 'DELETE' });
    if (res.ok) {
      if (libraryState.selectedId === refId) libraryState.selectedId = null;
      showToast('Vídeo apagado definitivamente da biblioteca.');
      await loadReferenceLibrary({ silent: true });
    } else {
      showToast(res.error || 'Não foi possível apagar o vídeo.');
    }
  } catch (err) {
    showToast('Erro ao apagar: ' + err.message);
  } finally {
    libraryState.deletingId = null;
    if (appView === 'library') renderLibraryView();
  }
}

async function libraryAnalyzeUrl() {
  const url = String(libraryState.addUrl || '').trim();
  if (!url) {
    showToast('Cole o link do vídeo que deseja baixar.');
    document.getElementById('libAddUrlInput')?.focus();
    return;
  }
  libraryState.adding = true;
  libraryState.addError = '';
  renderLibraryView();
  try {
    const res = await api('/api/clone/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, language: libraryState.addLang || 'auto' }),
    });
    if (!res.ok) throw new Error(res.error || 'Falha ao baixar e transcrever o vídeo.');
    libraryState.addUrl = '';
    libraryState.selectedId = res.refId || null;
    libraryState.detailTab = 'transcript';
    showToast(res.fromLibrary ? 'Este vídeo já estava na biblioteca e foi aberto.' : 'Vídeo baixado, transcrito e salvo na biblioteca.');
    await loadReferenceLibrary({ silent: true });
  } catch (err) {
    libraryState.addError = err.message || 'Não foi possível baixar o vídeo.';
    showToast(libraryState.addError);
  } finally {
    libraryState.adding = false;
    if (appView === 'library') renderLibraryView();
  }
}

async function libraryAnalyzeUpload(input) {
  const f = input?.files?.[0];
  if (!f) return;
  libraryState.adding = true;
  libraryState.addError = '';
  renderLibraryView();
  try {
    const r = await fetch('/api/clone/analyze-upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Filename': encodeURIComponent(f.name),
        'X-Language': encodeURIComponent(libraryState.addLang || 'auto'),
      },
      body: f,
    });
    const res = await r.json().catch(() => ({ ok: false, error: 'Resposta inválida ao enviar arquivo.' }));
    if (!r.ok || !res.ok) throw new Error(res.error || 'Falha ao enviar o vídeo.');
    libraryState.selectedId = res.refId || null;
    libraryState.detailTab = 'transcript';
    showToast(res.fromLibrary ? 'Este arquivo já estava na biblioteca e foi aberto.' : 'Vídeo salvo e transcrito na biblioteca.');
    await loadReferenceLibrary({ silent: true });
  } catch (err) {
    libraryState.addError = err.message || 'Erro ao enviar arquivo.';
    showToast(libraryState.addError);
  } finally {
    libraryState.adding = false;
    if (input) input.value = '';
    if (appView === 'library') renderLibraryView();
  }
}

async function useLibraryReferenceInClone(refId, { useTranslationIndex = -1, usePostCaption = false } = {}) {
  let item = libraryState.items.find((x) => x.refId === refId);
  if (!item) {
    try {
      const res = await api('/api/library/references/' + encodeURIComponent(refId));
      if (res.ok) item = res.item;
    } catch {}
  }
  if (!item) {
    showToast('Referência não encontrada na biblioteca.');
    return;
  }
  const analysisObj = {
    ok: true,
    fromLibrary: true,
    ...item,
    thumbnail: item.thumbUrl || null,
  };
  cloneState.analysis = analysisObj;
  cloneState.skipRef = false;
  cloneState.refUrl = item.sourceUrl || '';
  cloneState.createdSlug = null;
  if (usePostCaption && item.postCaption) {
    cloneState.scriptText = item.postCaption;
  } else if (useTranslationIndex >= 0 && item.savedTranslations?.[useTranslationIndex]?.text) {
    cloneState.scriptText = item.savedTranslations[useTranslationIndex].text;
  } else {
    cloneState.scriptText = item.transcript || item.postCaption || '';
  }
  cloneState.projectTitle = item.suggestedSlug || slugifyLocal(item.title || 'video-clonado');
  appView = 'clone';
  updateNavActive();
  renderCloneView();
  showToast('Carregado da biblioteca com 1 clique: ' + (item.title || item.refId));
  // Atualiza lastUsedAt em segundo plano
  api('/api/library/references/' + encodeURIComponent(refId), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ touchLastUsed: true })
  }).catch(() => {});
}

async function copyLibraryVideoPath(refId) {
  const item = (libraryState.items || []).find((x) => x.refId === refId);
  const filePath = item?.videoPath || '';
  if (!filePath) { showToast('Caminho do arquivo indisponível.'); return; }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(filePath);
    } else {
      const ta = document.createElement('textarea');
      ta.value = filePath;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast('Caminho copiado: ' + filePath);
  } catch {
    showToast('Não foi possível copiar o caminho.');
  }
}

function renderLibraryView() {
  const pane = document.getElementById('detailPane');
  const items = libraryState.items || [];
  const selected = libraryState.selectedId ? items.find((x) => x.refId === libraryState.selectedId) : null;

  const detailHtml = selected ? `
    <section class="lib-detail-panel">
      <div class="lib-video-box">
        ${selected.videoUrl
          ? `<video controls preload="metadata" src="${escHtml(selected.videoUrl)}" ${selected.thumbUrl ? `poster="${escHtml(selected.thumbUrl)}"` : ''}></video>`
          : `<div class="empty">Vídeo indisponível</div>`}
        <div style="padding:10px 12px;display:flex;flex-direction:column;gap:6px;border-top:1px solid var(--border)">
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <span class="pill num">${Number(selected.duration || 0).toFixed(1)}s</span>
            ${selected.width ? `<span class="pill num">${selected.width}×${selected.height}</span>` : ''}
            <span class="pill num">${formatBytesMb(selected.fileSizeBytes)}</span>
            <span class="pill">${escHtml(selected.language || 'auto')}</span>
          </div>
          <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">
            ${selected.sourceUrl ? `<a href="${escHtml(selected.sourceUrl)}" target="_blank" rel="noopener" style="font-size:12px;color:var(--accent);word-break:break-all">Abrir link original ↗</a>` : ''}
            ${selected.videoUrl ? `<a href="${escHtml(selected.videoUrl)}" download="${escHtml((selected.suggestedSlug || selected.refId) + '.mp4')}" style="font-size:12px;color:var(--fg-2)">Baixar MP4 ↓</a>` : ''}
          </div>
          ${selected.videoPath ? `
          <div style="display:flex;align-items:center;gap:6px;margin-top:2px;padding-top:8px;border-top:1px solid var(--border)">
            <code title="${escHtml(selected.videoPath)}" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:var(--muted);background:var(--bg-deep);padding:4px 7px;border-radius:6px;border:1px solid var(--border)">${escHtml(selected.videoPath)}</code>
            <button type="button" class="sm" onclick="copyLibraryVideoPath('${escHtml(selected.refId)}')" title="Copiar caminho do arquivo no disco" style="flex-shrink:0">Copiar caminho</button>
          </div>` : ''}
        </div>
      </div>

      <div class="lib-detail-col">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span class="lib-badge">${escHtml(selected.platform || 'upload')}</span>
              ${selected.author ? `<span style="font-size:13px;color:var(--fg-2)">${escHtml(selected.author)}${selected.authorHandle ? ' (@' + escHtml(selected.authorHandle) + ')' : ''}</span>` : ''}
              ${selected.uploadDate ? `<span style="font-size:12px;color:var(--muted)">Postado em ${escHtml(selected.uploadDate)}</span>` : ''}
            </div>
            <h3 style="margin:6px 0 0;font-size:17px">${escHtml(selected.title || selected.refId)}</h3>
            ${(selected.metrics && (selected.metrics.likes != null || selected.metrics.comments != null || selected.metrics.views != null)) ? `
              <div style="display:flex;gap:12px;margin-top:6px;font-size:12px;color:var(--muted)">
                ${selected.metrics.views != null ? `<span>${Number(selected.metrics.views).toLocaleString('pt-BR')} views</span>` : ''}
                ${selected.metrics.likes != null ? `<span>${Number(selected.metrics.likes).toLocaleString('pt-BR')} curtidas</span>` : ''}
                ${selected.metrics.comments != null ? `<span>${Number(selected.metrics.comments).toLocaleString('pt-BR')} comentários</span>` : ''}
              </div>` : ''}
          </div>
          <div class="btn-row">
            <button type="button" class="primary" onclick="useLibraryReferenceInClone('${escHtml(selected.refId)}')">Usar em novo vídeo</button>
            <button type="button" class="ghost sm danger" onclick="deleteLibraryItem('${escHtml(selected.refId)}')" ${libraryState.deletingId === selected.refId ? 'disabled' : ''}>${libraryState.deletingId === selected.refId ? 'Apagando...' : 'Apagar definitivo'}</button>
            <button type="button" class="ghost sm" onclick="libraryState.selectedId=null;renderLibraryView()">Fechar</button>
          </div>
        </div>

        <div class="btn-row" style="border-bottom:1px solid var(--border);padding-bottom:8px">
          <button type="button" class="${libraryState.detailTab==='transcript'?'primary sm':'ghost sm'}" onclick="libraryState.detailTab='transcript';renderLibraryView()">Transcrição (${selected.wordCount || 0} palavras)</button>
          ${selected.postCaption ? `<button type="button" class="${libraryState.detailTab==='caption'?'primary sm':'ghost sm'}" onclick="libraryState.detailTab='caption';renderLibraryView()">Legenda original</button>` : ''}
          ${(selected.savedTranslations || []).length ? `<button type="button" class="${libraryState.detailTab==='translations'?'primary sm':'ghost sm'}" onclick="libraryState.detailTab='translations';renderLibraryView()">Traduções (${selected.savedTranslations.length})</button>` : ''}
          <button type="button" class="${libraryState.detailTab==='projects'?'primary sm':'ghost sm'}" onclick="libraryState.detailTab='projects';renderLibraryView()">Projetos (${(selected.usedInProjects || []).length})</button>
          <button type="button" class="${libraryState.detailTab==='edit'?'primary sm':'ghost sm'}" onclick="libraryState.detailTab='edit';renderLibraryView()">Tags e notas</button>
        </div>

        ${libraryState.detailTab === 'transcript' ? `
          <div class="lib-text-box">${escHtml(selected.transcript || 'Sem transcrição registrada.')}</div>
        ` : libraryState.detailTab === 'caption' ? `
          <div class="lib-text-box">${escHtml(selected.postCaption || '')}</div>
          <div>
            <button type="button" class="ghost sm" onclick="useLibraryReferenceInClone('${escHtml(selected.refId)}', { usePostCaption: true })">Usar esta legenda original em novo vídeo</button>
          </div>
        ` : libraryState.detailTab === 'translations' ? `
          <div style="display:flex;flex-direction:column;gap:10px">
            ${(selected.savedTranslations || []).map((tr, idx) => `
              <div class="ref-caption-box">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                  <strong style="font-size:12.5px">${escHtml(tr.language)} · ${formatShortDate(tr.savedAt)}</strong>
                  <button type="button" class="ghost sm" onclick="useLibraryReferenceInClone('${escHtml(selected.refId)}', { useTranslationIndex: ${idx} })">Usar esta tradução</button>
                </div>
                <div style="font-size:12.5px;color:var(--fg-2);white-space:pre-wrap">${escHtml(tr.text)}</div>
              </div>`).join('')}
          </div>
        ` : libraryState.detailTab === 'projects' ? `
          ${(selected.usedInProjects || []).length ? `
            <div class="lib-used-list">
              ${selected.usedInProjects.map((u) => `
                <div class="lib-used-row">
                  <div>
                    <strong style="font-size:13px">${escHtml(u.slug)}</strong>
                    <div style="font-size:11.5px;color:var(--muted)">${escHtml(u.brand || 'sem marca')} · ${escHtml(u.mode || 'clone')} · ${formatShortDate(u.createdAt)}</div>
                  </div>
                  <button type="button" class="ghost sm" onclick="openProjectInEditor('${escHtml(u.slug)}')">Abrir no Editor</button>
                </div>`).join('')}
            </div>` : `<div class="empty">Nenhum vídeo foi criado a partir desta referência ainda.</div>`}
        ` : `
          <div style="display:flex;flex-direction:column;gap:10px">
            <div class="field">
              <label for="libEditTitle">Título na biblioteca</label>
              <input id="libEditTitle" type="text" value="${escHtml(selected.title || '')}">
            </div>
            <div class="field">
              <label for="libEditTags">Tags (separadas por vírgula)</label>
              <input id="libEditTags" type="text" value="${escHtml((selected.tags || []).join(', '))}" placeholder="ex.: ia, landing page, gancho forte">
            </div>
            <div class="field">
              <label for="libEditNotes">Notas pessoais</label>
              <textarea id="libEditNotes" rows="3" placeholder="Por que salvou este vídeo, ideias de adaptação...">${escHtml(selected.notes || '')}</textarea>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <button type="button" class="primary sm" onclick="saveLibraryItemMeta('${escHtml(selected.refId)}')" ${libraryState.savingMeta ? 'disabled' : ''}>${libraryState.savingMeta ? 'Salvando...' : 'Salvar alterações'}</button>
              <button type="button" class="ghost sm danger" onclick="deleteLibraryItem('${escHtml(selected.refId)}')" ${libraryState.deletingId === selected.refId ? 'disabled' : ''}>${libraryState.deletingId === selected.refId ? 'Apagando...' : 'Apagar definitivo'}</button>
            </div>
          </div>
        `}
      </div>
    </section>` : '';

  const cardsHtml = libraryState.loading
    ? `<div class="empty"><span class="spinner"></span> Carregando biblioteca...</div>`
    : items.length
      ? `<div class="lib-grid">
          ${items.map((it) => {
            const usedCount = (it.usedInProjects || []).length;
            const excerpt = it.transcript || it.postCaption || 'Sem transcrição extraída.';
            return `
            <article class="lib-card">
              <div class="lib-card-media" onclick="openLibraryDetail('${escHtml(it.refId)}')">
                ${it.thumbUrl ? `<img src="${escHtml(it.thumbUrl)}" alt="${escHtml(it.title || '')}" loading="lazy">` : ICONS.video}
                <div class="lib-play-overlay">
                  <div class="lib-card-top-badges">
                    <span class="lib-badge">${escHtml(it.platform || 'upload')}</span>
                    <button type="button" class="lib-fav-btn ${it.favorite ? 'active' : ''}" title="${it.favorite ? 'Remover dos favoritos' : 'Favoritar'}" onclick="toggleLibraryFavorite('${escHtml(it.refId)}', event)">${it.favorite ? '★' : '☆'}</button>
                  </div>
                  <div class="lib-card-bot-badges">
                    ${usedCount ? `<span class="lib-badge used">Usado em ${usedCount} projeto${usedCount > 1 ? 's' : ''}</span>` : '<span></span>'}
                    <span class="lib-badge num">${Number(it.duration || 0).toFixed(1)}s</span>
                  </div>
                </div>
              </div>
              <div class="lib-card-body">
                <div class="lib-card-title" onclick="openLibraryDetail('${escHtml(it.refId)}')">${escHtml(it.title || it.refId)}</div>
                <div class="lib-card-author">
                  ${it.authorHandle ? `<span>@${escHtml(it.authorHandle)}</span>` : it.author ? `<span>${escHtml(it.author)}</span>` : '<span>Arquivo local</span>'}
                  <span>·</span>
                  <span>${escHtml(it.language || 'auto')}</span>
                  <span>·</span>
                  <span>${formatShortDate(it.savedAt)}</span>
                </div>
                <div class="lib-card-excerpt">${escHtml(excerpt)}</div>
                ${(it.tags || []).length ? `<div class="lib-card-tags">${it.tags.slice(0, 4).map((t) => `<span class="lib-tag">#${escHtml(t)}</span>`).join('')}</div>` : ''}
                <div class="lib-card-actions">
                  <button type="button" class="sm lib-use-btn" onclick="useLibraryReferenceInClone('${escHtml(it.refId)}')">Usar em novo vídeo</button>
                  <button type="button" class="sm" onclick="openLibraryDetail('${escHtml(it.refId)}')">Detalhes</button>
                  <button type="button" class="lib-del-btn" title="Apagar definitivo da biblioteca" aria-label="Apagar definitivo" onclick="deleteLibraryItem('${escHtml(it.refId)}', event)" ${libraryState.deletingId === it.refId ? 'disabled' : ''}>
                    <svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                  </button>
                </div>
              </div>
            </article>`;
          }).join('')}
        </div>`
      : `<div class="empty">Nenhum vídeo encontrado com esses filtros. Baixe um link em <strong>Clonar Vídeo</strong> para começar sua biblioteca.</div>`;

  pane.innerHTML = `
    <div class="page-scroll">
      <div class="page-inner" style="display:flex;flex-direction:column;gap:16px">
        <div class="hub-head">
          <div>
            <h2>Biblioteca de referências</h2>
            <p>Todos os vídeos baixados ou enviados ficam salvos aqui. Links repetidos são reaproveitados na hora sem baixar nem transcrever de novo.</p>
          </div>
          <div class="btn-row">
            <span class="pill num">${libraryState.totalCount} vídeo${libraryState.totalCount === 1 ? '' : 's'}</span>
            <span class="pill num">${formatBytesMb(libraryState.totalBytes)}</span>
          </div>
        </div>

        <section class="lib-add-box" aria-label="Baixar novo vídeo para a biblioteca">
          <div class="lib-add-row">
            <input id="libAddUrlInput" type="url" value="${escHtml(libraryState.addUrl)}" placeholder="Cole o link do Reels, TikTok ou YouTube Shorts para baixar e transcrever..." oninput="libraryState.addUrl=this.value" onkeydown="if(event.key==='Enter')libraryAnalyzeUrl()" ${libraryState.adding ? 'disabled' : ''}>
            <select onchange="libraryState.addLang=this.value" title="Idioma da fala" ${libraryState.adding ? 'disabled' : ''}>
              <option value="auto" ${libraryState.addLang==='auto'?'selected':''}>Idioma: Automático</option>
              <option value="Portuguese" ${libraryState.addLang==='Portuguese'?'selected':''}>Português (BR)</option>
              <option value="English" ${libraryState.addLang==='English'?'selected':''}>Inglês</option>
              <option value="Spanish" ${libraryState.addLang==='Spanish'?'selected':''}>Espanhol</option>
            </select>
            <button type="button" class="accent-btn" onclick="libraryAnalyzeUrl()" ${libraryState.adding ? 'disabled' : ''}>${libraryState.adding ? '<span class="spinner"></span> Baixando e transcrevendo...' : 'Baixar para biblioteca'}</button>
            <label class="lib-file-btn ${libraryState.adding ? 'disabled' : ''}" title="Enviar arquivo MP4/MOV do computador">
              Enviar arquivo
              <input type="file" accept="video/*" hidden onchange="libraryAnalyzeUpload(this)" ${libraryState.adding ? 'disabled' : ''}>
            </label>
          </div>
          ${libraryState.addError ? `<div class="cs-error" style="margin-top:6px">${escHtml(libraryState.addError)}</div>` : ''}
        </section>

        <div class="lib-toolbar">
          <input type="search" value="${escHtml(libraryState.q)}" placeholder="Buscar por título, @autor, fala transcrita, legenda ou tag..." oninput="onLibrarySearchInput(this.value)">
          <select onchange="libraryState.platform=this.value;loadReferenceLibrary({silent:true})" title="Filtrar por plataforma">
            <option value="all" ${libraryState.platform==='all'?'selected':''}>Todas plataformas</option>
            ${(libraryState.platforms || []).map((pl) => `<option value="${escHtml(pl)}" ${libraryState.platform===pl?'selected':''}>${escHtml(pl)}</option>`).join('')}
          </select>
          <select onchange="libraryState.used=this.value;loadReferenceLibrary({silent:true})" title="Filtrar por uso">
            <option value="all" ${libraryState.used==='all'?'selected':''}>Todos os status</option>
            <option value="unused" ${libraryState.used==='unused'?'selected':''}>Ainda não usados</option>
            <option value="used" ${libraryState.used==='used'?'selected':''}>Já usados em projetos</option>
          </select>
          ${(libraryState.tags || []).length ? `
          <select onchange="libraryState.tag=this.value;loadReferenceLibrary({silent:true})" title="Filtrar por tag">
            <option value="" ${!libraryState.tag?'selected':''}>Todas as tags</option>
            ${libraryState.tags.map((t) => `<option value="${escHtml(t)}" ${libraryState.tag===t?'selected':''}>#${escHtml(t)}</option>`).join('')}
          </select>` : ''}
          <button type="button" class="${libraryState.favorite?'accent-btn sm':'sm'}" onclick="libraryState.favorite=!libraryState.favorite;loadReferenceLibrary({silent:true})">★ Favoritos</button>
        </div>

        ${detailHtml}
        ${cardsHtml}
      </div>
    </div>`;
}

/* ==================== CRIAR VÍDEO (tipo + assunto → roteiro → "posso criar?") ==================== */
let createState = {
  tipos: null, carregando: false, tipoId: '', inspiracaoSlug: '', inspiracaoAutor: '', verTodos: false,
  assuntoModo: 'tema', tema: '', refUrl: '', referencia: null, analisando: false,
  duracao: 30, marca: '', voz: 'storyboard', titulo: '',
  roteiro: null, check: null, provider: '', escrevendo: false, ajuste: '', mostrarAjuste: false, erro: '',
  iniciado: false, gravando: false, gravacaoSlug: '', layout: '', uso: [], custo: null, custoSlug: '',
  estruturaBase: '', roteiroBaseId: '',
};

async function loadCreateTypes() {
  if (createState.carregando) return;
  createState.carregando = true;
  try { createState.tipos = await api('/api/tipos-video'); } catch { createState.tipos = { tipos: [], catalogo: false }; }
  createState.carregando = false;
  if (appView === 'home') renderHomeView();
  if (createState.tipos && !createState.tipos.catalogo && !createState.autoSyncTried && !inspState.syncing) {
    createState.autoSyncTried = true;
    inspSync();
  }
}
function focusCreateAssistant() {
  setTimeout(() => {
    const asst = document.querySelector('.cr-assistant');
    const tema = document.getElementById('crTema');
    if (asst) {
      const r = asst.getBoundingClientRect();
      if (r.top > window.innerHeight * 0.65 || r.bottom < 0) {
        asst.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
    tema?.focus({ preventScroll: true });
  }, 40);
}
function createTipoAtual() {
  if (createState.tipoId) return (createState.tipos?.tipos || []).find((t) => t.id === createState.tipoId) || null;
  if (createState.inspiracaoSlug) return { id: '', nome: 'Estilo de @' + createState.inspiracaoAutor, resumo: 'Inspiração escolhida no catálogo completo.', exemplos: [], combinaCom: [] };
  return null;
}
function createPickType(id) {
  createState.tipoId = id; createState.inspiracaoSlug = ''; createState.inspiracaoAutor = '';
  createState.roteiro = null; createState.check = null; createState.erro = '';
  renderHomeView();
  focusCreateAssistant();
}
function createPickInspiration(slug, autor) {
  createState.tipoId = ''; createState.inspiracaoSlug = slug; createState.inspiracaoAutor = autor || slug;
  createState.verTodos = false; createState.roteiro = null; createState.check = null;
  renderHomeView();
  focusCreateAssistant();
}
function createToggleAll(v) {
  createState.verTodos = v;
  if (v && !inspState.data && !inspState.loading) inspLoad(true);
  renderHomeView();
}
function pickBestTypeForTopic(text) {
  const tipos = createState.tipos?.tipos || [];
  if (!tipos.length) return '';
  const has = (id) => tipos.some((t) => t.id === id);
  const q = String(text || '').toLowerCase();
  if (/(dado|gr[aá]fico|m[eé]trica|n[uú]mero|cresc|faturamento|porcent)/.test(q) && has('dados')) return 'dados';
  if (/(antes|depois|compar|diferen[cç]a|jeito errado|jeito certo)/.test(q) && has('antes-depois')) return 'antes-depois';
  if (/(passo|etapa|linha do tempo|hist[oó]ria|evolu[cç][aã]o|cronolog)/.test(q) && has('linha-do-tempo')) return 'linha-do-tempo';
  if (/(papel|colagem|recort)/.test(q) && has('papel')) return 'papel';
  if (/(part[ií]cula|[oó]rbita|rede|conex[aã]o|sistema)/.test(q) && has('particulas')) return 'particulas';
  if (/(tipografia|palavra|frase|manifesto|impacto)/.test(q) && has('tipografia')) return 'tipografia';
  if (/(lan[cç]amento|an[uú]ncio|clipe|promo|produto)/.test(q) && has('clipe')) return 'clipe';
  return has('lousa') ? 'lousa' : tipos[0].id;
}
function createQuickStart() {
  if (!createState.tema.trim() && !createState.referencia?.texto) {
    showToast('Conte sobre o que é o vídeo primeiro.');
    document.getElementById('crTema')?.focus();
    return;
  }
  if (!createTipoAtual()) {
    const chosen = pickBestTypeForTopic(createState.tema);
    if (chosen) createState.tipoId = chosen;
  }
  createWriteScript();
}
function createResetType() { createState.tipoId = ''; createState.inspiracaoSlug = ''; createState.roteiro = null; createState.check = null; renderHomeView(); }
function createSet(field, value, rerender = false) { createState[field] = value; if (rerender) renderHomeView(); }

async function createAnalyzeUrl() {
  const url = createState.refUrl.trim();
  if (!url) { showToast('Cole o link do vídeo de exemplo.'); return; }
  createState.analisando = true; createState.erro = ''; renderHomeView();
  const res = await api('/api/clone/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url, language: 'auto' }) }).catch((e) => ({ ok: false, error: String(e.message || e) }));
  createApplyAnalysis(res);
}
async function createAnalyzeFile(input) {
  const f = input.files?.[0];
  if (!f) return;
  createState.analisando = true; createState.erro = ''; renderHomeView();
  const r = await fetch('/api/clone/analyze-upload', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': encodeURIComponent(f.name), 'X-Language': 'auto' }, body: f }).catch((e) => null);
  createApplyAnalysis(r ? await r.json().catch(() => ({ ok: false })) : { ok: false, error: 'Falha ao enviar o arquivo.' });
}
function createApplyAnalysis(res) {
  createState.analisando = false;
  const text = String(res?.transcript || res?.postCaption || '').trim();
  if (res?.ok === false || !res) { createState.erro = res?.error || 'Não foi possível analisar o vídeo.'; }
  else if (!text) { createState.erro = 'O vídeo foi lido, mas não deu para extrair a fala (a transcrição automática não está instalada aqui). Escreva o assunto no campo de tema.'; createState.referencia = { titulo: res.title || 'Vídeo de exemplo', texto: '' }; }
  else createState.referencia = { titulo: res.title || 'Vídeo de exemplo', texto: text, palavras: text.split(/\s+/).length };
  renderHomeView();
}

async function createWriteScript(ajuste = '') {
  if (!createTipoAtual()) { showToast('Escolha um tipo de vídeo primeiro.'); return; }
  if (!ajuste && !createState.tema.trim() && !createState.referencia?.texto) { showToast('Diga sobre o que é o vídeo ou envie um vídeo de exemplo.'); document.getElementById('crTema')?.focus(); return; }
  createState.escrevendo = true; createState.erro = ''; renderHomeView();
  const res = await api('/api/roteiro', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tipoId: createState.tipoId, inspiracaoSlug: createState.inspiracaoSlug,
      tema: createState.tema, referencia: createState.referencia?.texto || '', estruturaBase: createState.estruturaBase || '',
      duracao: createState.duracao, marca: createState.marca,
      ajuste, roteiroAtual: ajuste ? createState.roteiro : null, providerId: selectedAiProvider,
    }),
  }).catch((e) => ({ ok: false, error: String(e.message || e) }));
  createState.escrevendo = false;
  if (!res.ok) { createState.erro = res.error || 'A IA não conseguiu escrever o roteiro.'; renderHomeView(); return; }
  createState.roteiro = res.roteiro; createState.check = res.check; createState.provider = res.provider || '';
  createState.uso = (createState.uso || []).concat(res.uso || []).slice(-6);
  createState.titulo = res.roteiro.titulo; createState.ajuste = ''; createState.mostrarAjuste = false;
  renderHomeView();
  setTimeout(() => document.getElementById('crRoteiro')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 40);
}
function createEditBlock(i, field, value) {
  if (!createState.roteiro?.blocos?.[i]) return;
  createState.roteiro.blocos[i][field] = value;
  const n = createState.roteiro.blocos.map((b) => b.fala).join(' ').trim().split(/\s+/).filter(Boolean).length;
  const el = document.getElementById('crCount');
  if (el) el.textContent = `${n} palavras · cerca de ${Math.round(n * 60 / 145)} s`;
}
function createRemoveBlock(i) { createState.roteiro.blocos.splice(i, 1); renderHomeView(); }

// Sem pessoa na tela, o padrão é tela cheia; com gravação ou avatar, tela dividida.
function createLayout() {
  if (createState.layout) return createState.layout;
  return ['gravo', 'avatar'].includes(createState.voz) ? 'dividida' : 'tela-cheia';
}
const usd = (v) => 'US$ ' + Number(v || 0).toFixed(2);
function custoHtml(c, titulo = 'Quanto custou') {
  if (!c) return '';
  const ia = c.ia || {};
  const etapas = Object.entries(ia.porEtapa || {}).map(([k, v]) => `<li><span>${escHtml(k)}</span><span>${v.chamadas}× · ${usd(v.custoUsd)}</span></li>`).join('');
  const assinatura = ia.cobranca === 'assinatura' || ia.cobranca === 'nenhuma';
  return `<div class="cost-card">
    <div class="cost-head"><b>${escHtml(titulo)}</b><span class="cost-big ${c.cobradoUsd > 0 ? 'warn' : 'ok'}">${usd(c.cobradoUsd)} cobrado</span></div>
    <ul class="cost-list">
      <li><span>IA (${ia.chamadas || 0} chamada${ia.chamadas === 1 ? '' : 's'}${ia.provedores?.length ? ', ' + escHtml(ia.provedores.join(', ')) : ''})</span><span>${usd(ia.custoUsd)} em preço de API</span></li>
      ${etapas ? `<li class="cost-sub"><ul>${etapas}</ul></li>` : ''}
      <li><span>APIs pagas (voz, avatar, imagem)</span><span>${usd(c.apisUsd)}</span></li>
      ${c.herdadoUsd ? `<li><span>Versão anterior (já contada lá)</span><span>${usd(c.herdadoUsd)}</span></li>` : ''}
    </ul>
    <p class="cs-hint">${assinatura ? 'A IA rodou pela sua assinatura (login na CLI): o valor em preço de API é só referência e não é cobrado à parte; ele consome o limite do plano.' : 'Parte da IA rodou com chave de API e foi cobrada por uso.'}${ia.chamadas ? ` Tokens: ${Number(ia.tokensEntrada || 0).toLocaleString('pt-BR')} de entrada, ${Number(ia.tokensSaida || 0).toLocaleString('pt-BR')} de saída.` : ''} Render, check e prévias rodam no computador, sem custo.</p>
  </div>`;
}
async function createLoadCost(slug) {
  if (createState.custoSlug === slug) return;
  createState.custoSlug = slug;
  const d = await api('/api/project/' + encodeURIComponent(slug)).catch(() => null);
  createState.custo = d?.custo || null;
  if (appView === 'home') renderHomeView();
}
const KOKORO_VOICES = [['pf_dora', 'Dora (feminina)'], ['pm_alex', 'Alex (masculina)'], ['pm_santa', 'Santa (masculina grave)']];
function kokoroVoiceSelect(id) {
  return `<select id="${id}" aria-label="Voz Kokoro" onchange="cloneState.kokoroVoice=this.value">${KOKORO_VOICES.map(([v, n]) => `<option value="${v}" ${cloneState.kokoroVoice === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
}
function createVoiceOptions() {
  const caps = capabilities || {};
  return [
    { id: 'storyboard', nome: 'Rascunho sem voz', desc: 'Monta cenas e legendas com tempos estimados. Você grava ou troca a voz depois.', ok: true },
    { id: 'gravo', nome: 'Eu gravo', desc: 'Tela dividida com você embaixo. O roteiro sai pronto para gravar e o estilo é aplicado quando a gravação chegar.', ok: true },
    { id: 'minha-voz', nome: 'Minha voz, sem aparecer', desc: 'Grave pelo microfone ou envie um áudio na próxima tela.', ok: true },
    { id: 'voice-gemini', nome: 'Voz IA (Gemini)', desc: caps.geminiTtsConfigured ? 'Narração natural gerada a partir do roteiro.' : 'Configure com npm run tts:configure.', ok: Boolean(caps.geminiTtsConfigured) },
    { id: 'voice-kokoro', nome: 'Voz IA local (Kokoro)', desc: caps.kokoroConfigured ? 'Narração gerada no computador, grátis e sem chave.' : 'Instale com npm run tts:kokoro:setup.', ok: Boolean(caps.kokoroConfigured) },
    { id: 'avatar', nome: 'Meu avatar (HeyGen)', desc: caps.heygenConfigured ? 'Seu avatar fala o roteiro.' : 'Precisa da chave do HeyGen.', ok: Boolean(caps.heygenConfigured) },
  ];
}

function createConfirm() {
  const r = createState.roteiro;
  if (!r?.blocos?.length) return;
  const texto = r.blocos.map((b) => b.fala.trim()).filter(Boolean).join('\n');
  const estilo = { tipoId: createState.tipoId, inspiracaoSlug: createState.inspiracaoSlug, roteiro: { ...r, titulo: createState.titulo || r.titulo }, layout: createLayout(), usoRoteiro: createState.uso || [], roteiroBaseId: createState.roteiroBaseId || '' };
  const titulo = createState.titulo || r.titulo || 'novo-video';
  if (createState.voz === 'gravo') { createState.iniciado = true; renderHomeView(); return; }
  // Os demais caminhos usam o motor do Clonar Vídeo, com o plano de estilo junto.
  cloneState.scriptText = texto;
  cloneState.projectTitle = titulo;
  cloneState.brand = createState.marca || cloneState.brand;
  cloneState.analysis = null; cloneState.skipRef = true;
  cloneState.estilo = estilo;
  cloneState.aiProviderId = selectedAiProvider;
  if (createState.voz === 'storyboard') cloneState.mode = 'storyboard';
  else if (createState.voz === 'avatar') { cloneState.mode = 'avatar'; cloneState.visualStyle = 'split'; }
  else { cloneState.mode = 'voice'; cloneState.voiceEngine = ['voice-gemini', 'voice-kokoro'].includes(createState.voz) ? createState.voz : 'voice-upload'; }
  if (createState.voz === 'minha-voz') {
    showToast('Grave ou envie sua voz e clique em gerar. O estilo escolhido vai junto.');
    createState.levarEstilo = true;
    setAppView('clone');
    return;
  }
  createState.iniciado = true;
  submitCloneVideo();
}

async function createUploadRecording(input) {
  const f = input.files?.[0];
  if (!f) return;
  const slug = slugifyLocal(createState.titulo || createState.roteiro?.titulo || 'minha-gravacao');
  createState.gravando = true; renderHomeView();
  const r = await fetch('/api/new-upload', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Slug': encodeURIComponent(slug), 'X-Brand': encodeURIComponent(createState.marca || ''), 'X-Filename': encodeURIComponent(f.name) }, body: f }).catch(() => null);
  const res = r ? await r.json().catch(() => ({ ok: false })) : { ok: false, error: 'Falha no envio.' };
  if (res.ok) {
    await api('/api/project/' + encodeURIComponent(slug) + '/plano-estilo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipoId: createState.tipoId, inspiracaoSlug: createState.inspiracaoSlug, roteiro: { ...createState.roteiro, titulo: createState.titulo || createState.roteiro.titulo } }) });
  }
  createState.gravando = false;
  if (!res.ok) { createState.erro = res.error || 'Não foi possível importar a gravação.'; renderHomeView(); return; }
  showToast('Gravação importada. Transcreva e aplique o estilo no Editor.');
  currentSlug = slug; appView = 'editor';
  await refreshAll();
}
function createStartOver() {
  Object.assign(createState, { roteiro: null, check: null, iniciado: false, erro: '', tema: '', referencia: null, refUrl: '', titulo: '', uso: [], custo: null, custoSlug: '', estruturaBase: '', roteiroBaseId: '' });
  cloneState.estilo = null;
  renderHomeView();
}

function crTypeCard(t) {
  const sel = createState.tipoId === t.id;
  const imgs = (t.exemplos || []).slice(0, 3).map((e) => `<div class="cr-thumb">${e.preview || e.poster ? inspImg(e, true) : '<div class="insp-noimg">baixe o catálogo</div>'}</div>`).join('');
  const autores = (t.exemplos || []).map((e) => e.autor).filter(Boolean).slice(0, 3).map((a) => '@' + escHtml(a)).join(', ');
  return `<button type="button" class="cr-type ${sel ? 'active' : ''}" onclick="createPickType('${escHtml(t.id)}')" aria-pressed="${sel}">
    <div class="cr-thumbs">${imgs}</div>
    <div class="cr-type-body">
      <div class="cr-type-name">${escHtml(t.nome)} ${sel ? '<span class="pill ok">escolhido</span>' : ''}</div>
      <div class="cr-type-desc">${escHtml(t.resumo)}</div>
      <div class="cr-type-meta">${t.combinaCom.includes('gravacao') ? '<span class="micro-tag">com sua gravação</span>' : ''}${t.combinaCom.includes('sem-rosto') ? '<span class="micro-tag">sem aparecer</span>' : ''}${autores ? `<span class="cr-credit">inspirado em ${autores}</span>` : ''}</div>
    </div>
  </button>`;
}

function crStepper() {
  const tipo = Boolean(createTipoAtual());
  const assunto = Boolean(createState.tema.trim() || createState.referencia?.texto);
  const steps = [['Tipo', tipo], ['Assunto', assunto && tipo], ['Roteiro', Boolean(createState.roteiro)], ['Criar', createState.iniciado]];
  const cur = !tipo ? 0 : !createState.roteiro ? 1 : !createState.iniciado ? 2 : 3;
  return `<ol class="cr-steps">${steps.map(([n, done], i) => `<li class="${i === cur ? 'cur' : ''} ${done && i !== cur ? 'done' : ''}"><span>${done && i !== cur ? '✓' : i + 1}</span>${n}</li>`).join('')}</ol>`;
}

function crAssistantHtml() {
  const tipo = createTipoAtual();
  const brandOpts = brands.map((b) => `<option value="${escHtml(b.id)}" ${createState.marca === b.id ? 'selected' : ''}>${escHtml(b.name)}</option>`).join('');
  const aiList = (capabilities?.aiProviders || []);
  const msg = (html, who = 'ia') => `<div class="cr-msg ${who}">${html}</div>`;
  let out = msg(tipo ? `Tipo de vídeo: <b>${escHtml(tipo.nome)}</b> <button type="button" class="ghost sm" onclick="createResetType()">trocar</button>` : 'Oi! <b>Que tipo de vídeo você quer?</b> Escolha um estilo ao lado ou já me conte o assunto abaixo:');
  if (!tipo) {
    return out + `<div class="cr-form">
      <textarea id="crTema" rows="3" placeholder="Conte o assunto aqui (ex.: 3 passos para organizar a semana). Enter envia." oninput="createSet('tema',this.value)" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();createQuickStart();}">${escHtml(createState.tema)}</textarea>
      <div class="cr-row">
        <div class="cr-field-grp">
          <label class="cs-label" for="crMarca">Marca</label>
          <select id="crMarca" onchange="createSet('marca',this.value)">${brandOpts}</select>
        </div>
        ${aiList.length > 1 ? `<div class="cr-field-grp"><label class="cs-label" for="crAiProv">IA</label><select id="crAiProv" onchange="setAiProvider(this.value)">${aiList.map((p) => `<option value="${escHtml(p.id)}" ${selectedAiProvider === p.id ? 'selected' : ''}>${escHtml(p.label)}</option>`).join('')}</select></div>` : ''}
      </div>
      <button type="button" class="accent-btn" onclick="createQuickStart()" ${createState.escrevendo ? 'disabled' : ''}>${createState.escrevendo ? '<span class="spinner"></span> Escrevendo o roteiro...' : 'Escrever roteiro com IA'}</button>
      ${!aiList.length ? '<p class="cs-error">Nenhuma IA conectada. Entre no Claude Code, Codex ou Gemini CLI para escrever o roteiro.</p>' : ''}
      ${createState.erro ? `<p class="cs-error">${escHtml(createState.erro)}</p>` : ''}
    </div>`;
  }

  if (createState.iniciado && createState.voz === 'gravo') {
    const r = createState.roteiro;
    return out + msg(`<b>Roteiro pronto para gravar.</b> Grave em pé, de frente para a câmera, com o celular na vertical. Depois envie o arquivo aqui: o estúdio enquadra, e no Editor você transcreve e aplica o estilo <b>${escHtml(tipo.nome)}</b>.`) +
      `<div class="cr-prompter">${r.blocos.map((b) => `<p>${escHtml(b.fala)}</p>`).join('')}</div>
      <label class="primary cr-file ${createState.gravando ? 'disabled' : ''}">${createState.gravando ? '<span class="spinner"></span> Importando...' : 'Enviar minha gravação'}<input type="file" accept="video/*" hidden onchange="createUploadRecording(this)" ${createState.gravando ? 'disabled' : ''}></label>
      <button type="button" class="ghost sm" onclick="createState.iniciado=false;renderHomeView()">Voltar ao roteiro</button>
      ${createState.erro ? `<p class="cs-error">${escHtml(createState.erro)}</p>` : ''}`;
  }
  if (createState.iniciado) {
    return out + msg(`Criando <b>${escHtml(createState.titulo || 'o vídeo')}</b> no estilo ${escHtml(tipo.nome)}. A IA desenha as cenas sob medida no final; pode levar alguns minutos.`) +
      `<div class="cr-progress">${renderCloneProgressStage()}</div>
      ${cloneState.createdSlug ? (createLoadCost(cloneState.createdSlug), custoHtml(createState.custo, 'Quanto custou este vídeo')) : ''}
      ${cloneState.createdSlug ? `<div class="btn-row"><button type="button" class="ghost" onclick="createStartOver()">Criar outro vídeo</button></div>` : ''}
      ${cloneState.genError ? `<div class="btn-row"><button type="button" onclick="createState.iniciado=false;renderHomeView()">Voltar ao roteiro</button></div>` : ''}`;
  }

  out += msg('<b>Sobre o que vai ser o vídeo?</b> Conte o assunto ou mande um vídeo de exemplo para eu usar como base.');
  out += `<div class="cr-form">
    <div class="tabs cs-tabs" role="tablist">
      <button type="button" role="tab" class="tab ${createState.assuntoModo === 'tema' ? 'active' : ''}" onclick="createSet('assuntoModo','tema',true)">Falar de um tema</button>
      <button type="button" role="tab" class="tab ${createState.assuntoModo === 'exemplo' ? 'active' : ''}" onclick="createSet('assuntoModo','exemplo',true)">Usar um vídeo de exemplo</button>
    </div>
    ${createState.assuntoModo === 'tema'
      ? `<textarea id="crTema" rows="3" placeholder="Ex.: como organizar a semana em 3 passos (Enter envia)" oninput="createSet('tema',this.value)" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();createWriteScript();}">${escHtml(createState.tema)}</textarea>`
      : `<div class="insp-bar"><input type="url" placeholder="Link do Reels, TikTok ou Shorts" value="${escHtml(createState.refUrl)}" oninput="createSet('refUrl',this.value)"><button type="button" class="sm" onclick="createAnalyzeUrl()" ${createState.analisando ? 'disabled' : ''}>Ler</button></div>
         <label class="ghost sm cr-file">ou enviar um arquivo de vídeo<input type="file" accept="video/*" hidden onchange="createAnalyzeFile(this)"></label>
         ${createState.analisando ? '<p class="cs-hint"><span class="spinner"></span> Lendo o vídeo e extraindo a fala...</p>' : ''}
         ${createState.referencia ? `<p class="cs-hint">✓ ${escHtml(createState.referencia.titulo)}${createState.referencia.palavras ? ` · ${createState.referencia.palavras} palavras. A IA usa as ideias e reescreve com outras palavras.` : ''}</p>` : ''}
         <textarea id="crTema" rows="2" placeholder="Opcional: o que mudar ou focar" oninput="createSet('tema',this.value)">${escHtml(createState.tema)}</textarea>`}
    ${createState.estruturaBase ? `<p class="cs-hint">✓ Estrutura da Biblioteca de roteiros: ${escHtml(createState.estruturaBase)} <button type="button" class="linklike" onclick="createState.estruturaBase='';createState.roteiroBaseId='';renderHomeView()">tirar</button></p>` : ''}
    <div class="cr-row">
      <span class="cs-label">Duração</span>
      ${[15, 30, 45, 60].map((d) => `<button type="button" class="cmd-chip ${createState.duracao === d ? 'active' : ''}" onclick="createSet('duracao',${d},true)">${d} s</button>`).join('')}
    </div>
    <div class="cr-row">
      <div class="cr-field-grp">
        <label class="cs-label" for="crMarca">Marca</label>
        <select id="crMarca" onchange="createSet('marca',this.value)">${brandOpts}</select>
      </div>
      ${aiList.length > 1 ? `<div class="cr-field-grp"><label class="cs-label" for="crAiProv2">IA</label><select id="crAiProv2" onchange="setAiProvider(this.value)">${aiList.map((p) => `<option value="${escHtml(p.id)}" ${selectedAiProvider === p.id ? 'selected' : ''}>${escHtml(p.label)}</option>`).join('')}</select></div>` : ''}
    </div>
    <fieldset class="cr-voices"><legend class="cs-label">Como vai ter voz?</legend>
      ${createVoiceOptions().map((v) => `<label class="cr-voice ${createState.voz === v.id ? 'active' : ''} ${v.ok ? '' : 'off'}"><input type="radio" name="crVoz" value="${v.id}" ${createState.voz === v.id ? 'checked' : ''} ${v.ok ? '' : 'disabled'} onchange="createSet('voz','${v.id}',true)"><span><b>${escHtml(v.nome)}</b><small>${escHtml(v.desc)}</small></span></label>`).join('')}
      ${createState.voz === 'voice-kokoro' ? `<div class="cr-row"><span class="cs-label">Voz Kokoro</span>${kokoroVoiceSelect('crKokoroVoice')}</div>` : ''}
    </fieldset>
    <div class="cr-row"><span class="cs-label">Layout</span>
      ${[['tela-cheia', 'Tela cheia', 'Cenas no centro, sem faixa da pessoa'], ['dividida', 'Tela dividida', 'Cenas em cima, sua gravação embaixo']].map(([id, nome, desc]) => `<button type="button" class="cmd-chip ${createLayout() === id ? 'active' : ''}" title="${desc}" onclick="createSet('layout','${id}',true)">${nome}</button>`).join('')}
    </div>
    <button type="button" class="primary" onclick="createWriteScript()" ${createState.escrevendo ? 'disabled' : ''}>${createState.escrevendo ? '<span class="spinner"></span> Escrevendo o roteiro...' : (createState.roteiro ? 'Escrever de novo' : 'Escrever roteiro')}</button>
    ${!aiList.length ? '<p class="cs-error">Nenhuma IA conectada. Entre no Claude Code, Codex ou Gemini CLI para escrever o roteiro.</p>' : ''}
    ${createState.erro ? `<p class="cs-error">${escHtml(createState.erro)}</p>` : ''}
  </div>`;

  const r = createState.roteiro;
  if (r) {
    const n = r.blocos.map((b) => b.fala).join(' ').trim().split(/\s+/).filter(Boolean).length;
    out += `<div class="cr-script" id="crRoteiro">
      <div class="cr-script-head"><input class="cr-title" value="${escHtml(createState.titulo)}" aria-label="Título do vídeo" oninput="createSet('titulo',this.value)"><span class="cs-hint" id="crCount">${n} palavras · cerca de ${Math.round(n * 60 / 145)} s</span></div>
      ${createState.check && !createState.check.ok ? `<p class="insp-warn">${escHtml(createState.check.erros.join(' '))}</p>` : ''}
      ${r.blocos.map((b, i) => `<div class="cr-block">
        <div class="cr-block-n">${i === 0 ? 'Gancho' : i + 1}</div>
        <div class="cr-block-body">
          <textarea rows="2" aria-label="Fala do bloco ${i + 1}" oninput="createEditBlock(${i},'fala',this.value)">${escHtml(b.fala)}</textarea>
          <textarea class="cr-visual" rows="2" aria-label="O que aparece na tela no bloco ${i + 1}" oninput="createEditBlock(${i},'visual',this.value)" placeholder="O que aparece na tela">${escHtml(b.visual)}</textarea>
        </div>
        ${r.blocos.length > 2 ? `<button type="button" class="ghost sm" aria-label="Remover bloco ${i + 1}" onclick="createRemoveBlock(${i})">✕</button>` : ''}
      </div>`).join('')}
      ${r.revisar?.length ? `<div class="insp-warn"><b>Confira antes:</b> ${r.revisar.map(escHtml).join(' · ')}</div>` : ''}
      <p class="cs-hint">Escrito por ${escHtml(createState.provider || 'IA')}. A IA não inventa números nem histórias suas: revise os dados antes de publicar.</p>
    </div>`;
    out += msg(`<b>Posso criar o vídeo com este roteiro?</b> ${createState.voz === 'gravo' ? 'Vou preparar o roteiro para você gravar.' : createState.voz === 'storyboard' ? 'Vou montar as cenas no estilo escolhido com tempos estimados.' : 'Vou gerar a voz e montar as cenas no estilo escolhido.'}`);
    out += `<div class="cr-confirm">
      <button type="button" class="primary" onclick="createConfirm()">Sim, criar o vídeo</button>
      <button type="button" onclick="createSet('mostrarAjuste',${!createState.mostrarAjuste},true)">Ajustar</button>
      <button type="button" class="ghost" onclick="createWriteScript()" ${createState.escrevendo ? 'disabled' : ''}>Escrever de novo</button>
    </div>
    ${createState.mostrarAjuste ? `<div class="insp-bar"><input id="crAjuste" placeholder="Ex.: mais curto, tom mais leve, começar com uma pergunta" value="${escHtml(createState.ajuste)}" oninput="createSet('ajuste',this.value)" onkeydown="if(event.key==='Enter')createWriteScript(createState.ajuste)"><button type="button" class="sm" onclick="createWriteScript(createState.ajuste)" ${createState.escrevendo ? 'disabled' : ''}>Aplicar</button></div>` : ''}`;
  }
  return out;
}

function renderHomeView() {
  const pane = document.getElementById('detailPane');
  if (!createState.tipos && !createState.carregando) loadCreateTypes();
  if (!createState.marca && brands.length) createState.marca = brands[0].id;
  const data = createState.tipos;
  const left = createState.verTodos
    ? `<div class="section-bar"><h3>Todos os vídeos do catálogo</h3><button type="button" class="ghost sm" onclick="createToggleAll(false)">Voltar aos tipos</button></div>${renderInspirations()}`
    : `${data && !data.catalogo ? `<div class="insp-promo"><span>${inspState.syncing ? '<span class="spinner"></span> Baixando prévias do catálogo (cerca de 800 KB)...' : 'Baixe o catálogo de inspirações para ver as prévias reais de cada tipo de vídeo.'}${inspState.error ? ` <span class="cs-error">(${escHtml(inspState.error)})</span>` : ''}</span><button type="button" class="primary sm" onclick="inspSync()" ${inspState.syncing ? 'disabled' : ''}>${inspState.syncing ? 'Baixando...' : 'Baixar catálogo'}</button></div>` : ''}
       <div class="cr-types">${(data?.tipos || []).map(crTypeCard).join('') || '<div class="empty">Carregando tipos...</div>'}</div>
       <div class="cr-more">
         ${data?.catalogo ? `<button type="button" class="ghost" onclick="createToggleAll(true)">Ver todos os ${data.totalCatalogo} vídeos e escolher outro estilo</button>` : `<button type="button" class="primary sm" onclick="inspSync()" ${inspState.syncing ? 'disabled' : ''}>${inspState.syncing ? 'Baixando catálogo...' : 'Baixar o catálogo para ver as prévias (cerca de 800 KB)'}</button>`}
         <span class="cs-hint">Prévias: awesome-opus5-5-videos (MIT). Os vídeos pertencem aos autores; a IA usa só o estilo.</span>
       </div>`;
  const recent = projects.slice(0, 6).map((p) => `<button type="button" class="cr-recent" onclick="openProjectInEditor('${escHtml(p.slug)}')"><b>${escHtml(p.slug)}</b><span>${Number(p.duration || 0).toFixed(0)} s · ${p.sceneCount} cenas${p.exportsCount ? ' · MP4' : ''}</span></button>`).join('');
  pane.innerHTML = `
    <div class="page-scroll">
      <div class="page-inner cr-page">
        <div class="hub-head">
          <div>
            <h2>Criar vídeo</h2>
            <p>Escolha o estilo, conte o assunto e revise o roteiro antes de gerar.</p>
          </div>
          ${crStepper()}
        </div>
        <div class="cr-layout">
          <section class="cr-left" aria-label="Tipos de vídeo">${left}</section>
          <aside class="cr-assistant" aria-label="Assistente de criação" aria-live="polite">${crAssistantHtml()}</aside>
        </div>
        <div class="cr-other">
          <span class="cs-label">Outros caminhos</span>
          <button type="button" class="ghost sm" onclick="openNewModal('recording')">Editar uma gravação</button>
          <button type="button" class="ghost sm" onclick="setAppView('clone')">Clonar um vídeo</button>
          <button type="button" class="ghost sm" onclick="openNewModal('script')">Colar um roteiro pronto</button>
          <button type="button" class="ghost sm" onclick="setAppView('voicebrand')">Cadastrar marca por voz</button>
        </div>
        ${recent ? `<div class="section-bar"><h3>Projetos recentes</h3></div><div class="cr-recents">${recent}</div>` : ''}
      </div>
    </div>`;
}

function startCloneFromText() {
  cloneState.skipRef = true;
  setAppView('clone');
}

function openProjectInEditor(slug) {
  appView = 'editor';
  selectProject(slug);
}

/* ==================== CLONAR VÍDEO WORKFLOW ==================== */

function setCloneMode(mode) {
  cloneState.mode = mode;
  renderCloneView();
}
function setCloneVisualStyle(style) {
  cloneState.visualStyle = style;
  renderCloneView();
}
function setCloneVoiceEngine(eng) {
  cloneState.voiceEngine = eng;
  renderCloneView();
}
function setCloneBrand(brandId) {
  cloneState.brand = brandId;
  renderCloneView();
}
function updateCloneScript(val) {
  cloneState.scriptText = val;
  const words = val.trim() ? val.trim().split(/\s+/).length : 0;
  const estSec = Math.max(4, Math.round((words / 145) * 60));
  const el = document.getElementById('cloneScriptMeta');
  if (el) el.textContent = words + ' palavras · ~' + estSec + 's estimados';
}

async function translateCloneScript() {
  if (cloneState.translating) return;
  const text = (cloneState.scriptText || '').trim();
  if (!text) {
    showToast('Cole ou extraia um roteiro antes de traduzir.');
    return;
  }
  const provs = capabilities?.aiProviders || [];
  if (!provs.length) {
    showToast('Nenhuma IA configurada no computador. Configure Gemini, Claude ou Codex.');
    return;
  }
  const providerId = cloneState.aiProviderId || provs[0]?.id || '';
  cloneState.translating = true;
  renderCloneView();
  try {
    const res = await api('/api/clone/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        targetLanguage: cloneState.translateTarget || 'Português (Brasil)',
        providerId,
        refId: cloneState.analysis?.refId || ''
      })
    });
    if (!res.ok || !res.translatedText) {
      showToast('Erro ao traduzir: ' + (res.error || 'falha na IA'));
      return;
    }
    updateCloneScript(res.translatedText);
    showToast('Roteiro traduzido via ' + (res.providerLabel || 'IA') + '!');
  } catch (err) {
    showToast('Erro ao conectar com a IA para traduzir.');
  } finally {
    cloneState.translating = false;
    renderCloneView();
  }
}

function resetCloneReference() {
  cloneState.analysis = null;
  cloneState.skipRef = false;
  cloneState.refUrl = '';
  cloneState.createdSlug = null;
  renderCloneView();
}

async function analyzeCloneFile(file) {
  if (!file || cloneState.analyzing) return;
  cloneState.analyzing = true;
  cloneState.createdSlug = null;
  renderCloneView();
  try {
    const r = await fetch('/api/clone/analyze-upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Filename': encodeURIComponent(file.name),
        'X-Language': encodeURIComponent(cloneState.language || 'auto')
      },
      body: file
    });
    const res = await r.json();
    cloneState.analyzing = false;
    if (!res.ok) {
      showToast('Erro ao analisar vídeo: ' + (res.error || 'falha'));
      renderCloneView();
      return;
    }
    applyCloneAnalysis(res);
  } catch (err) {
    cloneState.analyzing = false;
    showToast('Erro ao enviar vídeo: ' + err.message);
    renderCloneView();
  }
}

async function analyzeCloneUrl(forceRefresh = false) {
  const url = (document.getElementById('cloneUrlInput')?.value || cloneState.refUrl || cloneState.analysis?.sourceUrl || '').trim();
  if (!url) { showToast('Cole um link de vídeo ou arraste um arquivo acima.'); return; }
  cloneState.refUrl = url;
  cloneState.analyzing = true;
  cloneState.createdSlug = null;
  renderCloneView();
  try {
    const res = await api('/api/clone/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, language: cloneState.language, forceRefresh: Boolean(forceRefresh) })
    });
    cloneState.analyzing = false;
    if (!res.ok) {
      showToast('Não foi possível baixar o link: ' + (res.error || 'tente enviar o arquivo'));
      renderCloneView();
      return;
    }
    applyCloneAnalysis(res);
  } catch (err) {
    cloneState.analyzing = false;
    showToast('Erro ao analisar link: ' + err.message);
    renderCloneView();
  }
}

function applyCloneAnalysis(res) {
  cloneState.analysis = res;
  cloneState.skipRef = false;
  cloneState.scriptText = res.transcript || res.postCaption || '';
  if (!cloneState.projectTitle) cloneState.projectTitle = res.suggestedSlug || 'video-clonado';
  showToast(
    res.fromLibrary
      ? 'Encontrado na biblioteca (sem baixar de novo): ' + res.duration + 's · ' + res.wordCount + ' palavras.'
      : 'Vídeo salvo na biblioteca: ' + res.duration + 's e ' + res.wordCount + ' palavras extraídas.'
  );
  loadReferenceLibrary({ silent: true });
  renderCloneView();
}

function handleCloneDrop(ev) {
  ev.preventDefault();
  ev.currentTarget.classList.remove('dragover');
  const f = ev.dataTransfer?.files?.[0];
  if (f) analyzeCloneFile(f);
}

async function uploadCloneVoiceFile(file) {
  if (!file) return;
  try {
    const r = await fetch('/api/clone/upload-audio', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Filename': encodeURIComponent(file.name)
      },
      body: file
    });
    const res = await r.json();
    if (!res.ok) { showToast('Erro ao enviar áudio: ' + (res.error || '')); return; }
    cloneState.uploadedAudioPath = res.audioPath;
    cloneState.uploadedAudioName = file.name;
    cloneState.audioPreviewUrl = URL.createObjectURL(file);
    showToast('Áudio pronto: ' + file.name);
    renderCloneView();
  } catch (err) {
    showToast('Erro ao enviar áudio: ' + err.message);
  }
}

async function toggleMicRecording() {
  if (cloneState.isRecordingMic) {
    if (micRecorder && micRecorder.state !== 'inactive') micRecorder.stop();
    clearInterval(micTimer);
    cloneState.isRecordingMic = false;
    renderCloneView();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast('Seu navegador não liberou gravação de microfone. Envie um arquivo de áudio.');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    micChunks = [];
    micRecorder = new MediaRecorder(stream);
    micRecorder.ondataavailable = (e) => { if (e.data?.size) micChunks.push(e.data); };
    micRecorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(micChunks, { type: micRecorder.mimeType || 'audio/webm' });
      const file = new File([blob], 'minha-voz-' + Date.now() + '.webm', { type: blob.type });
      await uploadCloneVoiceFile(file);
    };
    micRecorder.start();
    cloneState.isRecordingMic = true;
    cloneState.micSeconds = 0;
    micTimer = setInterval(() => {
      cloneState.micSeconds += 1;
      const el = document.getElementById('micTimerLabel');
      if (el) el.textContent = fmtTc(cloneState.micSeconds);
    }, 1000);
    renderCloneView();
  } catch (err) {
    showToast('Permissão de microfone negada: ' + err.message);
  }
}

function getClonePipelineStages(mode) {
  const base = getClonePipelineStagesBase(mode);
  if (!cloneState.estilo) return base;
  const out = base.filter((st) => st.id !== 'done').map((st) => ({ ...st, minPct: Math.min(st.minPct, 83), maxPct: Math.min(st.maxPct, 84) }));
  out.push({ id: 'estilo', name: 'Cenas no estilo', engine: 'IA local', minPct: 85, maxPct: 99, desc: 'A IA desenha as cenas sob medida no estilo escolhido.', activities: ['Desenhando cenas no estilo escolhido...', 'Conferindo os selos de qualidade de cada cena...', 'Encaixando as cenas nas batidas da fala...'] });
  out.push(base.find((st) => st.id === 'done'));
  return out.filter(Boolean);
}
function getClonePipelineStagesBase(mode) {
  if (mode === 'avatar') {
    return [
      { id: 'init', name: 'Preparo', engine: 'Estúdio', minPct: 0, maxPct: 14, desc: 'Validando roteiro, marca e parâmetros do projeto.', activities: ['Preparando pasta e metadados do projeto...', 'Validando configurações de identidade visual...'] },
      { id: 'avatar', name: 'Avatar HeyGen', engine: 'HeyGen API', minPct: 15, maxPct: 54, desc: 'Renderizando seu avatar falando o roteiro com lip-sync.', activities: ['Enviando roteiro para o motor HeyGen...', 'Renderizando expressão facial e sincronia labial...', 'Aguardando conclusão do vídeo em alta definição...'] },
      { id: 'frame', name: 'Enquadramento', engine: 'FFmpeg', minPct: 55, maxPct: 74, desc: 'Importando vídeo do avatar e calibrando o recorte editorial.', activities: ['Baixando arquivo renderizado do avatar...', 'Calibrando proporção vertical e enquadramento...', 'Preparando mídia base para a composição...'] },
      { id: 'subs', name: 'Transcrição', engine: 'Whisper IA', minPct: 75, maxPct: 87, desc: 'Transcrevendo a fala do avatar para alinhar cada palavra.', activities: ['Analisando faixa de áudio da fala...', 'Alinhando timestamps palavra por palavra...', 'Formatando legendas dinâmicas com destaques...'] },
      { id: 'scenes', name: 'Cenas Animadas', engine: 'HyperFrames', minPct: 88, maxPct: 99, desc: 'Montando cenas animadas e direção visual sincronizada.', activities: ['Estruturando batidas visuais do roteiro...', 'Aplicando paleta e tipografia da marca...', 'Finalizando composição editável do estúdio...'] },
      { id: 'done', name: 'Pronto', engine: 'Editor NLE', minPct: 100, maxPct: 100, desc: 'Projeto pronto para revisar e renderizar no Editor NLE.', activities: ['Projeto pronto no estúdio.'] }
    ];
  }
  if (mode === 'storyboard') {
    return [
      { id: 'init', name: 'Preparo', engine: 'Estúdio', minPct: 0, maxPct: 29, desc: 'Inicializando estrutura do projeto clonado.', activities: ['Preparando estrutura base do projeto...', 'Carregando ritmo e marca selecionada...'] },
      { id: 'struct', name: 'Estrutura', engine: 'FFmpeg', minPct: 30, maxPct: 74, desc: 'Montando base temporal, legendas e teleprompter.', activities: ['Criando trilha temporal de referência...', 'Distribuindo falas e blocos de legenda...', 'Organizando roteiro para teleprompter...'] },
      { id: 'scenes', name: 'Direção & Cenas', engine: 'HyperFrames', minPct: 75, maxPct: 99, desc: 'Gerando cenas variadas e direção visual.', activities: ['Selecionando variedade de cenas animadas...', 'Aplicando identidade visual da marca...'] },
      { id: 'done', name: 'Pronto', engine: 'Editor NLE', minPct: 100, maxPct: 100, desc: 'Storyboard pronto para gravar ou editar no estúdio.', activities: ['Storyboard pronto no estúdio.'] }
    ];
  }
  const voiceEngineName = mode === 'voice-heygen'
    ? 'HeyGen Voice'
    : mode === 'voice-convert'
      ? 'Voice Convert'
      : mode === 'voice-gemini'
        ? 'Gemini TTS'
        : mode === 'voice-kokoro'
          ? 'Kokoro local'
          : 'Áudio Local';
  return [
    { id: 'init', name: 'Preparo', engine: 'Estúdio', minPct: 0, maxPct: 19, desc: 'Inicializando pipeline e parâmetros do vídeo.', activities: ['Preparando pasta e configuração do projeto...', 'Carregando roteiro e identidade da marca...'] },
    { id: 'voice', name: 'Voz IA', engine: voiceEngineName, minPct: 20, maxPct: 44, desc: 'Gerando e processando a faixa de narração principal.', activities: ['Sintetizando narração com entonação natural...', 'Processando cadência e respiração da voz...', 'Salvando áudio de alta qualidade no projeto...'] },
    { id: 'pack', name: 'Base Visual', engine: 'FFmpeg', minPct: 45, maxPct: 64, desc: 'Empacotando áudio da narração na base visual vertical.', activities: ['Sincronizando duração do vídeo com a narração...', 'Codificando base visual vertical 1080×1920...', 'Validando faixas de áudio e vídeo...'] },
    { id: 'subs', name: 'Legendas', engine: 'Whisper IA', minPct: 65, maxPct: 81, desc: 'Sincronizando legendas palavra por palavra com a voz.', activities: ['Analisando fonemas e pausas da narração...', 'Alinhando timestamps palavra por palavra...', 'Agrupando legendas curtas de alta leitura...', 'Detectando palavras-chave para destaque visual...'] },
    { id: 'scenes', name: 'Cenas Animadas', engine: 'HyperFrames', minPct: 82, maxPct: 99, desc: 'Gerando cenas animadas e direção visual do roteiro.', activities: ['Criando sequência de cenas variadas...', 'Sincronizando transições com o ritmo da fala...', 'Aplicando tipografia e cores do Brand Kit...'] },
    { id: 'done', name: 'Pronto', engine: 'Editor NLE', minPct: 100, maxPct: 100, desc: 'Vídeo clonado montado e pronto no estúdio.', activities: ['Projeto clonado pronto no estúdio.'] }
  ];
}

function getActiveCloneStepIndex(stages, pct, isDone) {
  if (isDone || pct >= 100) return stages.length - 1;
  for (let i = stages.length - 1; i >= 0; i--) {
    if (pct >= stages[i].minPct) return i;
  }
  return 0;
}

function fmtElapsedSec(startedAt) {
  const sec = Math.max(0, Math.floor((Date.now() - (startedAt || Date.now())) / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function saveActiveCloneJob() {
  try {
    if (!cloneState.generating || !cloneState.genJobId) return;
    localStorage.setItem(CLONE_JOB_STORAGE_KEY, JSON.stringify({
      jobId: cloneState.genJobId,
      slug: cloneState.genSlug,
      mode: cloneState.genMode,
      startedAt: cloneState.genStartedAt,
      progress: cloneState.genProgress,
      genLog: cloneState.genLog
    }));
  } catch {}
}

function clearActiveCloneJob() {
  try { localStorage.removeItem(CLONE_JOB_STORAGE_KEY); } catch {}
}

function stopCloneLiveTimers() {
  if (cloneLiveInterval) { clearInterval(cloneLiveInterval); cloneLiveInterval = null; }
  if (cloneReconnectTimer) { clearTimeout(cloneReconnectTimer); cloneReconnectTimer = null; }
  if (cloneActiveEs) { try { cloneActiveEs.close(); } catch {} cloneActiveEs = null; }
}

function startCloneLiveTimers() {
  if (cloneLiveInterval) clearInterval(cloneLiveInterval);
  let ticks = 0;
  cloneLiveInterval = setInterval(() => {
    if (!cloneState.generating) {
      clearInterval(cloneLiveInterval);
      cloneLiveInterval = null;
      return;
    }
    ticks += 1;
    const elTime = document.getElementById('cloneElapsedVal');
    if (elTime) elTime.textContent = fmtElapsedSec(cloneState.genStartedAt);
    if (ticks % 3 === 0) {
      cloneState.genTickerIdx += 1;
      const stages = getClonePipelineStages(cloneState.genMode || 'voice-heygen');
      const activeIdx = getActiveCloneStepIndex(stages, cloneState.genProgress, false);
      const curStage = stages[activeIdx] || stages[0];
      const acts = curStage.activities || [curStage.desc];
      const msg = cloneState.genReconnecting
        ? 'Reconectando ao fluxo ao vivo do servidor...'
        : acts[cloneState.genTickerIdx % acts.length];
      const tEl = document.getElementById('cloneLiveTicker');
      if (tEl) tEl.textContent = msg;
    }
  }, 1000);
}

function toggleCloneMotion() {
  cloneState.genMotionPaused = !cloneState.genMotionPaused;
  const stage = document.getElementById('cloneLiveStage');
  if (stage) stage.classList.toggle('motion-paused', cloneState.genMotionPaused);
  const btn = document.getElementById('cloneMotionToggleBtn');
  if (btn) btn.textContent = cloneState.genMotionPaused ? 'Ativar efeitos' : 'Pausar efeitos';
}

function toggleCloneConsole() {
  cloneState.genShowConsole = !cloneState.genShowConsole;
  const wrap = document.getElementById('cloneFeedBody');
  if (wrap) wrap.style.display = cloneState.genShowConsole ? '' : 'none';
  const btn = document.getElementById('cloneConsoleToggleBtn');
  if (btn) btn.textContent = cloneState.genShowConsole ? 'Ocultar log' : 'Ver log';
}

function inspectCloneStep(idx) {
  cloneState.genInspectedStep = cloneState.genInspectedStep === idx ? -1 : idx;
  renderCloneView();
}

async function copyCloneGenLog() {
  try {
    await navigator.clipboard.writeText(cloneState.genLog || '');
    showToast('Log copiado para a área de transferência.');
  } catch {
    showToast('Não foi possível copiar o log.');
  }
}

function renderCloneFeedRowsHtml(logText, isGenerating) {
  const lines = String(logText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) {
    return '<div class="clone-feed-row is-latest is-active"><span class="clone-feed-bullet"></span><span>Aguardando resposta do motor de produção...</span></div>';
  }
  return lines.map((line, i) => {
    const isLatest = i === lines.length - 1;
    const isErr = /erro|falh|error|exception/i.test(line);
    const cls = [
      'clone-feed-row',
      isLatest ? 'is-latest' : '',
      isLatest && isGenerating ? 'is-active' : '',
      isErr ? 'is-err' : ''
    ].filter(Boolean).join(' ');
    return `<div class="${cls}"><span class="clone-feed-bullet" aria-hidden="true"></span><span>${escHtml(line)}</span></div>`;
  }).join('');
}

function syncCloneStageDom() {
  const stageEl = document.getElementById('cloneLiveStage');
  if (!stageEl) return;

  const pct = Math.max(0, Math.min(100, Number(cloneState.genProgress) || 0));
  const stages = getClonePipelineStages(cloneState.genMode || 'voice-heygen');
  const activeIdx = getActiveCloneStepIndex(stages, pct, Boolean(cloneState.createdSlug));
  const curStage = stages[activeIdx] || stages[0];

  const progEl = document.getElementById('cloneGenProgress');
  if (progEl) progEl.value = pct;
  const sparkEl = document.getElementById('cloneGenSpark');
  if (sparkEl) sparkEl.style.left = pct + '%';
  const pctEl = document.getElementById('clonePctBig');
  if (pctEl) pctEl.textContent = pct + '%';

  const titleEl = document.getElementById('cloneMainTitle');
  if (titleEl) {
    titleEl.textContent = cloneState.generating
      ? `${curStage.name}: ${curStage.desc}`
      : cloneState.createdSlug
        ? 'Projeto criado com sucesso e pronto no estúdio'
        : cloneState.genError
          ? 'A geração foi interrompida'
          : 'Log da última geração';
  }

  const liveRegion = document.getElementById('cloneStatusLive');
  if (liveRegion) {
    liveRegion.textContent = cloneState.generating
      ? `${curStage.name} (${pct}%)`
      : cloneState.createdSlug
        ? `Vídeo clonado concluído: ${cloneState.createdSlug}`
        : '';
  }

  const feedEl = document.getElementById('cloneGenLog');
  if (feedEl) {
    feedEl.innerHTML = renderCloneFeedRowsHtml(cloneState.genLog, cloneState.generating);
    feedEl.scrollTop = feedEl.scrollHeight;
  }

  const nodes = stageEl.querySelectorAll('.clone-step-node');
  nodes.forEach((node, i) => {
    const isDone = Boolean(cloneState.createdSlug) || i < activeIdx;
    const isActive = cloneState.generating && i === activeIdx;
    node.classList.toggle('done', isDone);
    node.classList.toggle('active', isActive);
    const dot = node.querySelector('.clone-step-dot');
    if (dot) dot.innerHTML = isDone ? '✓' : String(i + 1);
    const tag = node.querySelector('.clone-step-tag');
    if (tag) tag.textContent = isDone ? 'Concluído' : isActive ? 'Em curso' : 'Fila';
  });

  const submitBtn = document.getElementById('cloneSubmitBtn');
  if (submitBtn) {
    submitBtn.disabled = Boolean(cloneState.generating);
    submitBtn.setAttribute('aria-disabled', cloneState.generating ? 'true' : 'false');
    submitBtn.classList.toggle('is-generating', Boolean(cloneState.generating));
    submitBtn.innerHTML = cloneState.generating
      ? `<span class="spinner" aria-hidden="true"></span> Gerando vídeo... (${pct}%)`
      : 'Gerar vídeo clonado';
  }
}

function renderCloneProgressStage() {
  const isRunning = Boolean(cloneState.generating);
  const isDone = !isRunning && Boolean(cloneState.createdSlug);
  const isErr = !isRunning && !isDone && Boolean(cloneState.genError);
  const pct = Math.max(0, Math.min(100, Number(cloneState.genProgress) || 0));
  const stages = getClonePipelineStages(cloneState.genMode || (cloneState.mode === 'avatar' ? 'avatar' : cloneState.mode === 'voice' ? cloneState.voiceEngine : 'storyboard'));
  const activeIdx = getActiveCloneStepIndex(stages, pct, isDone);
  const curStage = stages[activeIdx] || stages[0];
  const inspectedIdx = cloneState.genInspectedStep >= 0 && cloneState.genInspectedStep < stages.length
    ? cloneState.genInspectedStep
    : activeIdx;
  const inspectedStage = stages[inspectedIdx] || curStage;
  const acts = curStage.activities || [curStage.desc];
  const tickerMsg = cloneState.genReconnecting
    ? 'Reconectando ao fluxo ao vivo do servidor...'
    : isRunning
      ? acts[cloneState.genTickerIdx % acts.length]
      : isDone
        ? `Projeto salvo em videos/${cloneState.createdSlug}`
        : cloneState.genError || 'Acompanhamento do processo de criação.';

  const stateCls = [
    'clone-stage',
    isRunning ? 'is-running' : '',
    isDone ? 'is-done' : '',
    isErr ? 'is-error' : '',
    cloneState.genMotionPaused ? 'motion-paused' : ''
  ].filter(Boolean).join(' ');

  const stepsHtml = stages.map((st, i) => {
    const stepDone = isDone || i < activeIdx;
    const stepActive = isRunning && i === activeIdx;
    const isInsp = cloneState.genInspectedStep === i;
    const cls = ['clone-step-node', stepDone ? 'done' : '', stepActive ? 'active' : '', isInsp ? 'inspected' : ''].filter(Boolean).join(' ');
    return `
      <button type="button" class="${cls}" onclick="inspectCloneStep(${i})" title="Clique para ver detalhes de ${escHtml(st.name)}">
        <div class="clone-step-top">
          <span class="clone-step-dot" aria-hidden="true">${stepDone ? '✓' : (i + 1)}</span>
          <span class="clone-step-tag">${stepDone ? 'Concluído' : stepActive ? 'Em curso' : 'Fila'}</span>
        </div>
        <div class="clone-step-name">${escHtml(st.name)}</div>
        <div class="clone-step-engine">${escHtml(st.engine)}</div>
      </button>`;
  }).join('');

  return `
    <section id="cloneLiveStage" class="${stateCls}" aria-label="Progresso da geração do vídeo">
      <div class="clone-stage-aurora" aria-hidden="true"></div>
      <div class="clone-stage-beam" aria-hidden="true"></div>
      <span id="cloneStatusLive" class="sr-only" role="status" aria-live="polite">${isRunning ? `${escHtml(curStage.name)} (${pct}%)` : isDone ? 'Vídeo clonado pronto' : ''}</span>

      <div class="clone-stage-head">
        <div class="clone-stage-title-wrap">
          ${isRunning
            ? '<progress class="loading-spinner" aria-label="Processando vídeo"></progress>'
            : `<span class="clone-stage-badge-ico" aria-hidden="true">${isDone ? ICONS.check : ICONS.alert}</span>`
          }
          <div class="clone-stage-heading">
            <div class="clone-stage-kicker">
              ${isRunning ? '<span class="clone-live-dot" aria-hidden="true"></span> AO VIVO · SISTEMA TRABALHANDO' : isDone ? 'CONCLUÍDO · PRONTO PARA EDITAR' : isErr ? 'ERRO NA GERAÇÃO' : 'HISTÓRICO DA GERAÇÃO'}
            </div>
            <div id="cloneMainTitle" class="clone-stage-main-title">
              ${isRunning ? `${escHtml(curStage.name)}: ${escHtml(curStage.desc)}` : isDone ? 'Projeto criado com sucesso e pronto no estúdio' : isErr ? 'A geração encontrou um erro' : 'Log da última geração'}
            </div>
            <div class="clone-stage-ticker">
              ${isRunning ? `
              <span class="clone-eq" aria-hidden="true">
                <span class="clone-eq-bar"></span><span class="clone-eq-bar"></span><span class="clone-eq-bar"></span><span class="clone-eq-bar"></span>
                <span class="clone-eq-bar"></span><span class="clone-eq-bar"></span><span class="clone-eq-bar"></span><span class="clone-eq-bar"></span>
              </span>` : ''}
              <span id="cloneLiveTicker">${escHtml(tickerMsg)}</span>
            </div>
          </div>
        </div>

        <div class="clone-stage-metrics">
          ${cloneState.genStartedAt ? `
            <span class="clone-metric-chip" title="Tempo decorrido">
              <span aria-hidden="true">⏱</span>
              <span id="cloneElapsedVal">${fmtElapsedSec(cloneState.genStartedAt)}</span>
            </span>` : ''}
          ${isRunning ? `
            <button type="button" id="cloneMotionToggleBtn" class="ghost sm" onclick="toggleCloneMotion()">
              ${cloneState.genMotionPaused ? 'Ativar efeitos' : 'Pausar efeitos'}
            </button>` : ''}
          <span id="clonePctBig" class="clone-pct-big">${pct}%</span>
        </div>
      </div>

      <div class="clone-prog-shell">
        <progress id="cloneGenProgress" class="clone-native-progress" max="100" value="${pct}" aria-label="Progresso da geração do vídeo"></progress>
        <div class="clone-prog-overlay" aria-hidden="true">
          <div class="clone-prog-shimmer"></div>
        </div>
        <div id="cloneGenSpark" class="clone-prog-spark" style="left:${pct}%" aria-hidden="true"></div>
      </div>

      <div id="clonePipeline" class="clone-pipeline">${stepsHtml}</div>

      <div class="clone-stage-inspector">
        <div class="clone-stage-inspector-info">
          <span class="pill ${inspectedIdx < activeIdx || isDone ? 'ok' : inspectedIdx === activeIdx && isRunning ? 'warn' : ''}" style="font-size:11px;padding:2px 8px">
            Etapa ${inspectedIdx + 1}/${stages.length} · ${escHtml(inspectedStage.engine)}
          </span>
          <span><b>${escHtml(inspectedStage.name)}:</b> ${escHtml(inspectedStage.desc)}</span>
        </div>
        <div class="btn-row" style="gap:6px">
          <button type="button" id="cloneConsoleToggleBtn" class="ghost sm" onclick="toggleCloneConsole()">${cloneState.genShowConsole ? 'Ocultar log' : 'Ver log'}</button>
          <button type="button" class="ghost sm" onclick="copyCloneGenLog()">Copiar log</button>
        </div>
      </div>

      <div class="clone-feed-wrap" id="cloneFeedBody" style="${cloneState.genShowConsole ? '' : 'display:none'}">
        <div class="clone-feed-bar">
          <span>Atividade em tempo real do motor</span>
          <span class="meta-num">${escHtml(cloneState.genSlug ? 'videos/' + cloneState.genSlug : '')}</span>
        </div>
        <div class="clone-feed-list" id="cloneGenLog">${renderCloneFeedRowsHtml(cloneState.genLog, isRunning)}</div>
      </div>

      ${isDone ? `
      <div class="btn-row" style="position:relative;z-index:1;margin-top:2px">
        <button type="button" class="accent-btn" onclick="openProjectInEditor('${escHtml(cloneState.createdSlug)}')">Abrir no Editor NLE ${ICONS.arrowRight}</button>
        <button type="button" class="sm" onclick="cloneState.createdSlug=null;cloneState.genLog='';cloneState.genProgress=0;renderCloneView()">Limpar painel</button>
      </div>` : ''}
    </section>`;
}

function attachCloneJobStream(jobId, fallbackSlug) {
  if (!jobId) return Promise.resolve();
  stopCloneLiveTimers();
  cloneState.generating = true;
  cloneState.genJobId = jobId;
  cloneState.genSlug = fallbackSlug || cloneState.genSlug || 'video-clonado';
  cloneState.genError = '';
  if (!cloneState.genStartedAt) cloneState.genStartedAt = Date.now();
  saveActiveCloneJob();
  startCloneLiveTimers();
  renderCloneView();

  return new Promise((resolve) => {
    let resultSlug = cloneState.genSlug;
    let settled = false;
    let consecutiveQuickErrors = 0;

    const finish = async (ok, errMsg = '') => {
      if (settled) return;
      settled = true;
      stopCloneLiveTimers();
      cloneState.generating = false;
      cloneState.genReconnecting = false;
      cloneState.genJobId = '';
      clearActiveCloneJob();
      if (ok) {
        cloneState.genProgress = 100;
        cloneState.createdSlug = resultSlug;
        cloneState.genError = '';
        showToast('Vídeo clonado pronto: ' + resultSlug);
        await refreshAll();
        renderCloneView();
      } else {
        cloneState.genError = errMsg || 'A geração falhou. Veja o log para mais detalhes.';
        showToast('A clonagem falhou. Veja os detalhes no painel.');
        renderCloneView();
      }
      resolve();
    };

    const openStream = (isReconnect = false) => {
      if (settled) return;
      if (cloneActiveEs) { try { cloneActiveEs.close(); } catch {} }
      const openedAt = Date.now();
      let receivedAnyEvent = false;
      let replayLog = '';

      const es = new EventSource('/api/jobs/' + encodeURIComponent(jobId) + '/stream');
      cloneActiveEs = es;

      es.onopen = () => {
        consecutiveQuickErrors = 0;
        cloneState.genReconnecting = false;
        syncCloneStageDom();
      };

      es.addEventListener('log', (ev) => {
        receivedAnyEvent = true;
        consecutiveQuickErrors = 0;
        const data = JSON.parse(ev.data);
        const text = String(data.text || '');
        const m = text.match(/CLONE_RESULT=(\{.*\})/);
        if (m) {
          try {
            const parsed = JSON.parse(m[1]);
            if (parsed.slug) resultSlug = parsed.slug;
          } catch {}
        } else if (isReconnect) {
          replayLog += text;
          cloneState.genLog = replayLog;
        } else {
          cloneState.genLog += text;
        }
        if (typeof data.progress === 'number' && data.progress >= cloneState.genProgress) {
          cloneState.genProgress = data.progress;
        }
        saveActiveCloneJob();
        syncCloneStageDom();
      });

      es.addEventListener('progress', (ev) => {
        receivedAnyEvent = true;
        const data = JSON.parse(ev.data);
        if (typeof data.progress === 'number' && data.progress >= cloneState.genProgress) {
          cloneState.genProgress = data.progress;
          saveActiveCloneJob();
          syncCloneStageDom();
        }
      });

      es.addEventListener('done', async (ev) => {
        const data = JSON.parse(ev.data);
        await finish(Boolean(data.ok), data.ok ? '' : 'O processo retornou erro (código ' + (data.exitCode ?? 1) + ').');
      });

      es.onerror = async () => {
        try { es.close(); } catch {}
        if (settled) return;
        const elapsedMs = Date.now() - openedAt;
        if (!receivedAnyEvent && elapsedMs < 1500) {
          consecutiveQuickErrors += 1;
        } else {
          consecutiveQuickErrors = 0;
        }
        if (consecutiveQuickErrors >= 3) {
          try {
            const ac = new AbortController();
            const probe = await fetch('/api/jobs/' + encodeURIComponent(jobId) + '/stream', { signal: ac.signal });
            ac.abort();
            if (probe.status === 404) {
              // Job já não existe na memória do servidor
              await finish(false, 'A sessão da geração não foi encontrada no servidor.');
              return;
            }
          } catch {}
        }
        // Mantém cloneState.generating = true e reconecta automaticamente sem liberar o botão!
        cloneState.genReconnecting = true;
        syncCloneStageDom();
        cloneReconnectTimer = setTimeout(() => openStream(true), 2000);
      };
    };

    openStream(false);
  });
}

function restoreActiveCloneJob() {
  try {
    const raw = localStorage.getItem(CLONE_JOB_STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || !saved.jobId) return;
    // Ignorar jobs com mais de 45 minutos
    if (saved.startedAt && Date.now() - saved.startedAt > 45 * 60 * 1000) {
      clearActiveCloneJob();
      return;
    }
    cloneState.generating = true;
    cloneState.genJobId = saved.jobId;
    cloneState.genSlug = saved.slug || 'video-clonado';
    cloneState.genMode = saved.mode || 'voice-heygen';
    cloneState.genStartedAt = saved.startedAt || Date.now();
    cloneState.genProgress = Number(saved.progress) || 10;
    cloneState.genLog = saved.genLog || 'Reconectando ao vídeo em geração...\n';
    attachCloneJobStream(saved.jobId, saved.slug);
  } catch {
    clearActiveCloneJob();
  }
}

async function submitCloneVideo() {
  if (cloneState.generating) return;
  const resolvedMode = cloneState.mode === 'avatar'
    ? 'avatar'
    : cloneState.mode === 'voice'
      ? cloneState.voiceEngine
      : 'storyboard';

  const scriptText = (cloneState.scriptText || '').trim();
  if (!scriptText && resolvedMode !== 'voice-convert' && resolvedMode !== 'voice-upload') {
    showToast('Revise ou cole o roteiro no Passo 1 antes de gerar.');
    return;
  }
  if (resolvedMode === 'voice-upload' && !cloneState.uploadedAudioPath) {
    showToast('Grave sua voz ou envie um arquivo de áudio no Passo 2.');
    return;
  }
  if (resolvedMode === 'voice-convert' && !cloneState.analysis?.refId) {
    showToast('Envie um vídeo de referência no Passo 1 para usar a conversão direta de voz.');
    return;
  }

  const slug = slugifyLocal(cloneState.projectTitle || cloneState.analysis?.suggestedSlug || 'video-clonado');
  cloneState.generating = true;
  cloneState.genSlug = slug;
  cloneState.genMode = resolvedMode;
  cloneState.genStartedAt = Date.now();
  cloneState.genProgress = 8;
  cloneState.genLog = 'Iniciando criação do vídeo clonado...\n';
  cloneState.genError = '';
  cloneState.genInspectedStep = -1;
  cloneState.genTickerIdx = 0;
  cloneState.genReconnecting = false;
  cloneState.createdSlug = null;
  renderCloneView();
  startCloneLiveTimers();

  try {
    const startRes = await api('/api/clone/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug,
        refId: cloneState.analysis?.refId || '',
        scriptText,
        mode: resolvedMode,
        brand: cloneState.brand || 'kaiketsu',
        visualStyle: cloneState.visualStyle,
        voice: resolvedMode === 'voice-kokoro' ? cloneState.kokoroVoice : cloneState.geminiVoice,
        avatarId: cloneState.avatarId || '',
        speed: cloneState.speed,
        uploadedAudioPath: cloneState.uploadedAudioPath || '',
        estilo: cloneState.estilo || null,
        aiProviderId: cloneState.aiProviderId || ''
      })
    });
    if (!startRes.ok || !startRes.jobId) {
      stopCloneLiveTimers();
      cloneState.generating = false;
      cloneState.genError = startRes.error || 'não foi possível iniciar';
      cloneState.genLog += 'Erro: ' + cloneState.genError + '\n';
      showToast('Erro ao iniciar clonagem: ' + (startRes.error || ''));
      renderCloneView();
      return;
    }

    await attachCloneJobStream(startRes.jobId, slug);
  } catch (err) {
    stopCloneLiveTimers();
    cloneState.generating = false;
    cloneState.genError = err.message;
    cloneState.genLog += 'Erro: ' + err.message + '\n';
    clearActiveCloneJob();
    renderCloneView();
  }
}

function renderCloneView() {
  // A tela Criar vídeo usa o mesmo motor; enquanto ela está aberta, o progresso aparece nela.
  if (appView === 'home') { renderHomeView(); return; }
  if (appView !== 'clone') return;
  const pane = document.getElementById('detailPane');
  const caps = capabilities || {};
  const hasRef = Boolean(cloneState.analysis);
  const step1Done = hasRef || Boolean(cloneState.scriptText.trim());
  const words = cloneState.scriptText.trim() ? cloneState.scriptText.trim().split(/\s+/).length : 0;
  const estSec = words ? Math.max(4, Math.round((words / 145) * 60)) : (cloneState.analysis?.duration || 0);
  const computedSlug = slugifyLocal(cloneState.projectTitle || cloneState.analysis?.suggestedSlug || 'video-clonado');

  // Garantir defaults coerentes de voz conforme integrações reais
  if (cloneState.voiceEngine === 'voice-heygen' && !caps.heygenVoiceId && caps.geminiTtsConfigured) {
    cloneState.voiceEngine = 'voice-gemini';
  }

  const modeSummary = cloneState.mode === 'avatar'
    ? 'Seu Avatar HeyGen (' + (cloneState.visualStyle === 'split' ? 'Tela dividida' : cloneState.visualStyle === 'studio3d' ? 'Estúdio 3D' : 'Tela cheia') + ')'
    : cloneState.mode === 'voice'
      ? ({
          'voice-heygen': 'Só sua voz clonada (HeyGen), sem aparecer',
          'voice-convert': 'Áudio original convertido para sua voz, sem aparecer',
          'voice-gemini': 'Narração natural Gemini (' + cloneState.geminiVoice + '), sem aparecer',
          'voice-kokoro': 'Narração local Kokoro (' + cloneState.kokoroVoice + '), sem aparecer',
          'voice-upload': 'Seu áudio gravado, sem aparecer'
        }[cloneState.voiceEngine] || 'Só voz, sem aparecer')
      : 'Roteiro e cenas editáveis (Storyboard instantâneo)';

  const brandName = (brands.find((b) => b.id === cloneState.brand)?.name) || cloneState.brand;

  let step1Body = '';
  if (cloneState.analyzing) {
    step1Body = `
      <div class="clone-progress-box">
        <div style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:500">
          <span class="spinner"></span> Analisando vídeo de referência e extraindo a fala...
        </div>
        <div style="font-size:12.5px;color:var(--muted)">Baixando ou lendo mídia, medindo duração e rodando Whisper local para capturar o roteiro.</div>
      </div>`;
  } else if (hasRef || cloneState.skipRef) {
    const a = cloneState.analysis;
    step1Body = `
      ${a ? `
      <div class="ref-summary-box">
        <div class="ref-thumb">
          ${a.thumbnail ? `<img src="${a.thumbnail}" alt="Miniatura da referência">` : ICONS.video}
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;min-width:0">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <strong style="font-size:14px;color:var(--fg)">${escHtml(a.title || 'Vídeo de referência')}</strong>
              ${a.fromLibrary ? `<span class="pill ok">Da biblioteca</span>` : ''}
            </div>
            <div class="btn-row">
              ${a.sourceUrl ? `<button type="button" class="ghost sm" onclick="analyzeCloneUrl(true)" title="Baixar e transcrever novamente">Reanalisar</button>` : ''}
              <button type="button" class="ghost sm" onclick="resetCloneReference()">Trocar vídeo</button>
            </div>
          </div>
          <div class="ref-stats">
            ${a.platform ? `<span class="pill" style="text-transform:capitalize">${escHtml(a.platform)}</span>` : ''}
            ${a.authorHandle ? `<span class="pill">@${escHtml(a.authorHandle)}</span>` : a.author ? `<span class="pill">${escHtml(a.author)}</span>` : ''}
            <span class="pill num">${a.duration}s</span>
            ${a.width ? `<span class="pill num">${a.width} × ${a.height}</span>` : ''}
            <span class="pill num">${a.wordCount} palavras</span>
            <span class="pill">~${a.estimatedScenes} cenas sugeridas</span>
          </div>
          ${a.whisperWarning ? `<div class="pill warn" style="width:fit-content">Transcrição automática indisponível: cole ou edite a fala abaixo</div>` : ''}
          <div style="font-size:12.5px;color:var(--fg-2)">Revise o texto abaixo. Você pode adaptar termos para a sua marca ou traduzir antes de gerar o seu vídeo.</div>
        </div>
      </div>` : `
      <div class="ed-row" style="justify-content:space-between">
        <span style="font-size:13px;color:var(--fg-2)">Modo direto por roteiro. Quer usar um vídeo de referência?</span>
        <button type="button" class="ghost sm" onclick="resetCloneReference()">Enviar vídeo de referência</button>
      </div>`}
      <div class="field">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <label for="cloneScriptInput">Roteiro que será falado no novo vídeo</label>
          <span id="cloneScriptMeta" class="field-hint num">${words} palavras · ~${Math.round(estSec)}s estimados</span>
        </div>
        <textarea id="cloneScriptInput" rows="6" placeholder="Cole ou revise aqui o texto do vídeo..." oninput="updateCloneScript(this.value)">${escHtml(cloneState.scriptText)}</textarea>
        ${(() => {
          const provs = caps.aiProviders || [];
          const activeProv = cloneState.aiProviderId || provs[0]?.id || '';
          const hasAi = provs.length > 0;
          return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:8px">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <select onchange="cloneState.translateTarget=this.value" title="Idioma de destino" style="width:auto;height:32px;font-size:12.5px">
                <option value="Português (Brasil)" ${cloneState.translateTarget==='Português (Brasil)'?'selected':''}>Português (Brasil)</option>
                <option value="Inglês" ${cloneState.translateTarget==='Inglês'?'selected':''}>Inglês</option>
                <option value="Espanhol" ${cloneState.translateTarget==='Espanhol'?'selected':''}>Espanhol</option>
              </select>
              ${hasAi ? `
              <select onchange="cloneState.aiProviderId=this.value" title="Sua IA para traduzir" style="width:auto;height:32px;font-size:12.5px">
                ${provs.map((p) => `<option value="${escHtml(p.id)}" ${activeProv===p.id?'selected':''}>${escHtml(p.label)}</option>`).join('')}
              </select>` : `<span class="field-hint">Nenhuma IA detectada (configure Gemini, Claude ou Codex)</span>`}
              <button type="button" class="ghost sm" onclick="translateCloneScript()" ${!hasAi || cloneState.translating ? 'disabled' : ''}>
                ${cloneState.translating ? 'Traduzindo...' : 'Traduzir com IA'}
              </button>
              ${(a?.savedTranslations || []).map((tr, idx) => `
                <button type="button" class="ghost sm" onclick="updateCloneScript(cloneState.analysis.savedTranslations[${idx}].text);renderCloneView()" title="Aplicar tradução salva na biblioteca">
                  Usar tradução salva (${escHtml(tr.language)})
                </button>`).join('')}
            </div>
          </div>`;
        })()}
      </div>
      ${a?.postCaption ? `
      <details class="ref-caption-box">
        <summary style="cursor:pointer;font-size:12.5px;font-weight:600;color:var(--fg-2);display:flex;align-items:center;justify-content:space-between;gap:8px">
          <span>Legenda original da publicação (útil para conferir nomes de ferramentas e CTAs)</span>
        </summary>
        <div style="font-size:12.5px;color:var(--fg-2);white-space:pre-wrap;line-height:1.45;margin-top:6px">${escHtml(a.postCaption)}</div>
        <div>
          <button type="button" class="ghost sm" onclick="updateCloneScript(cloneState.analysis.postCaption);renderCloneView()">Usar legenda original no roteiro</button>
        </div>
      </details>` : ''}`;
  } else {
    const recentLib = (libraryState.items || []).slice(0, 4);
    step1Body = `
      <div class="dropzone" onclick="document.getElementById('cloneFileInput').click()" ondragover="event.preventDefault();this.classList.add('dragover')" ondragleave="this.classList.remove('dragover')" ondrop="handleCloneDrop(event)">
        ${ICONS.upload}
        <span class="dropzone-title">Arraste o vídeo de referência aqui ou clique para escolher</span>
        <span class="dropzone-hint">Aceita MP4, MOV ou WebM. Extraímos o áudio e o texto automaticamente.</span>
        <input id="cloneFileInput" type="file" accept="video/*,.mp4,.mov,.webm" style="display:none" onchange="analyzeCloneFile(this.files[0])">
      </div>
      <div class="or-divider">ou cole o link de um vídeo</div>
      <div class="url-bar">
        <input id="cloneUrlInput" type="url" value="${escHtml(cloneState.refUrl)}" placeholder="Cole o link do Instagram Reels, TikTok ou YouTube Shorts" oninput="cloneState.refUrl=this.value" onkeydown="if(event.key==='Enter')analyzeCloneUrl()">
        <select onchange="cloneState.language=this.value" title="Idioma do vídeo original">
          <option value="auto" ${cloneState.language==='auto'?'selected':''}>Detectar idioma</option>
          <option value="Portuguese" ${cloneState.language==='Portuguese'?'selected':''}>Português</option>
          <option value="English" ${cloneState.language==='English'?'selected':''}>Inglês</option>
          <option value="Spanish" ${cloneState.language==='Spanish'?'selected':''}>Espanhol</option>
        </select>
        <button type="button" class="primary" onclick="analyzeCloneUrl()">Analisar link</button>
      </div>
      ${recentLib.length ? `
      <div class="clone-lib-strip">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <span style="font-size:12.5px;font-weight:600;color:var(--fg-2)">Ou reutilize da sua biblioteca com 1 clique (${libraryState.totalCount})</span>
          <button type="button" class="ghost sm" onclick="setAppView('library')">Abrir biblioteca completa</button>
        </div>
        <div class="clone-lib-mini-grid">
          ${recentLib.map((it) => `
            <button type="button" class="clone-lib-mini" onclick="useLibraryReferenceInClone('${escHtml(it.refId)}')">
              <span class="clone-lib-mini-thumb">
                ${it.thumbUrl ? `<img src="${escHtml(it.thumbUrl)}" alt="">` : ICONS.video}
              </span>
              <span style="min-width:0;display:flex;flex-direction:column;gap:3px">
                <strong style="font-size:12.5px;color:var(--fg);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(it.title || it.refId)}</strong>
                <span style="font-size:11.5px;color:var(--muted)">${escHtml(it.authorHandle ? '@' + it.authorHandle : (it.platform || 'upload'))} · ${Number(it.duration || 0).toFixed(0)}s</span>
                ${(it.usedInProjects || []).length ? `<span style="font-size:10.5px;color:#8be9a8">Usado em ${it.usedInProjects.length} projeto(s)</span>` : `<span style="font-size:10.5px;color:var(--accent)">Usar agora →</span>`}
              </span>
            </button>`).join('')}
        </div>
      </div>` : ''}
      <div style="display:flex;justify-content:flex-end">
        <button type="button" class="ghost sm" onclick="cloneState.skipRef=true;renderCloneView()">Já tenho o texto pronto (pular envio)</button>
      </div>`;
  }

  // Painel contextual do Passo 2
  let modeConfigHtml = '';
  if (cloneState.mode === 'avatar') {
    modeConfigHtml = `
      <div class="subopts-panel">
        <div class="subopts-title">Como o seu avatar aparece no vídeo</div>
        <div class="visual-style-grid">
          <button type="button" class="vstyle-btn ${cloneState.visualStyle==='split'?'selected':''}" onclick="setCloneVisualStyle('split')">
            <span class="vstyle-mini"><span class="top-half"></span><span class="bot-half"></span></span>
            <span>
              <div style="font-size:13px;font-weight:600;color:var(--fg)">Tela dividida</div>
              <div style="font-size:11.5px;color:var(--muted)">Animações em cima, avatar embaixo</div>
            </span>
          </button>
          <button type="button" class="vstyle-btn ${cloneState.visualStyle==='full'?'selected':''}" onclick="setCloneVisualStyle('full')">
            <span class="vstyle-mini"><span class="full-cam"></span></span>
            <span>
              <div style="font-size:13px;font-weight:600;color:var(--fg)">Avatar em tela cheia</div>
              <div style="font-size:11.5px;color:var(--muted)">Você em destaque com texto cinético</div>
            </span>
          </button>
          <button type="button" class="vstyle-btn ${cloneState.visualStyle==='studio3d'?'selected':''}" onclick="setCloneVisualStyle('studio3d')">
            <span class="vstyle-mini"><span class="full-3d"></span></span>
            <span>
              <div style="font-size:13px;font-weight:600;color:var(--fg)">Estúdio 3D</div>
              <div style="font-size:11.5px;color:var(--muted)">Fundo recortado em cenário 3D</div>
            </span>
          </button>
        </div>
        <div class="ed-grid">
          <div class="field">
            <label>Velocidade da fala: <span id="cloneSpeedValue" class="num">${Number(cloneState.speed).toFixed(2)}x</span></label>
            <input type="range" min="0.85" max="1.15" step="0.05" value="${cloneState.speed}" oninput="cloneState.speed=Number(this.value);const el=document.getElementById('cloneSpeedValue');if(el)el.textContent=Number(this.value).toFixed(2)+'x'">
          </div>
          <div class="field">
            <label>Avatar padrão detectado</label>
            <input type="text" value="${escHtml(cloneState.avatarId || caps.heygenAvatarId || '')}" placeholder="ID do avatar HeyGen (usa padrão do heygen.env)" oninput="cloneState.avatarId=this.value">
          </div>
        </div>
      </div>`;
  } else if (cloneState.mode === 'voice') {
    modeConfigHtml = `
      <div class="subopts-panel">
        <div class="subopts-title">Escolha qual voz vai narrar este vídeo (sem aparecer na câmera)</div>
        <div class="voice-choice-grid">
          <button type="button" class="voice-opt ${cloneState.voiceEngine==='voice-heygen'?'selected':''}" onclick="setCloneVoiceEngine('voice-heygen')">
            <div class="voice-opt-title">
              <span>Minha voz clonada (HeyGen)</span>
              <span class="micro-tag ${caps.heygenVoiceId ? 'mp4' : ''}">${caps.heygenVoiceId ? 'Pronta' : 'Configurar'}</span>
            </div>
            <div class="voice-opt-desc">Lê o roteiro acima usando a sua voz clonada cadastrada no HeyGen. Ideal quando você editou ou traduziu o texto.</div>
          </button>

          <button type="button" class="voice-opt ${cloneState.voiceEngine==='voice-convert'?'selected':''}" onclick="setCloneVoiceEngine('voice-convert')">
            <div class="voice-opt-title">
              <span>Manter o ritmo original com minha voz</span>
              <span class="micro-tag ${hasRef && caps.heygenVoiceId ? 'mp4' : ''}">${hasRef ? 'Voice-to-Voice' : 'Requer vídeo'}</span>
            </div>
            <div class="voice-opt-desc">Troca apenas o timbre do áudio original pela sua voz do HeyGen, preservando pausas e entonação exatas.</div>
          </button>

          <button type="button" class="voice-opt ${cloneState.voiceEngine==='voice-gemini'?'selected':''}" onclick="setCloneVoiceEngine('voice-gemini')">
            <div class="voice-opt-title">
              <span>Voz natural IA (Gemini TTS)</span>
              <span class="micro-tag ${caps.geminiTtsConfigured ? 'mp4' : ''}">${caps.geminiTtsConfigured ? 'Pronta' : 'Configurar'}</span>
            </div>
            <div class="voice-opt-desc">Gera narração em português natural escolhendo o timbre (Charon, Aoede, Fenrir ou Kore).</div>
          </button>

          <button type="button" class="voice-opt ${cloneState.voiceEngine==='voice-kokoro'?'selected':''}" onclick="setCloneVoiceEngine('voice-kokoro')">
            <div class="voice-opt-title">
              <span>Voz IA local (Kokoro)</span>
              <span class="micro-tag ${caps.kokoroConfigured ? 'mp4' : ''}">${caps.kokoroConfigured ? 'Grátis e local' : 'Instalar'}</span>
            </div>
            <div class="voice-opt-desc">${caps.kokoroConfigured ? 'Gera a narração no próprio computador, sem chave de API (Dora, Alex ou Santa).' : 'Rode npm run tts:kokoro:setup para instalar a voz local.'}</div>
          </button>

          <button type="button" class="voice-opt ${cloneState.voiceEngine==='voice-upload'?'selected':''}" onclick="setCloneVoiceEngine('voice-upload')">
            <div class="voice-opt-title">
              <span>Gravar agora ou enviar meu áudio</span>
              <span class="micro-tag mp4">Grátis e local</span>
            </div>
            <div class="voice-opt-desc">Você grava só a voz pelo microfone (sem câmera) ou sobe um áudio pronto (.mp3, .wav, .m4a).</div>
          </button>
        </div>

        ${cloneState.voiceEngine === 'voice-gemini' ? `
        <div class="field" style="max-width:300px">
          <label for="cloneGeminiVoiceSel">Timbre da voz Gemini</label>
          <select id="cloneGeminiVoiceSel" onchange="cloneState.geminiVoice=this.value">
            <option value="Charon" ${cloneState.geminiVoice==='Charon'?'selected':''}>Charon (masculina natural)</option>
            <option value="Aoede" ${cloneState.geminiVoice==='Aoede'?'selected':''}>Aoede (feminina natural)</option>
            <option value="Fenrir" ${cloneState.geminiVoice==='Fenrir'?'selected':''}>Fenrir (firme)</option>
            <option value="Kore" ${cloneState.geminiVoice==='Kore'?'selected':''}>Kore (clara)</option>
          </select>
        </div>` : ''}

        ${cloneState.voiceEngine === 'voice-kokoro' ? `
        <div class="field" style="max-width:300px">
          <label for="cloneKokoroVoiceSel">Voz Kokoro</label>
          ${kokoroVoiceSelect('cloneKokoroVoiceSel')}
        </div>` : ''}

        ${cloneState.voiceEngine === 'voice-upload' ? `
        <div class="mic-box">
          <button type="button" class="${cloneState.isRecordingMic ? 'accent-btn' : 'primary'}" onclick="toggleMicRecording()">
            ${cloneState.isRecordingMic ? '<span class="rec-dot"></span> Parar gravação (<span id="micTimerLabel" class="num">' + fmtTc(cloneState.micSeconds) + '</span>)' : ICONS.mic + ' Gravar minha voz agora'}
          </button>
          <button type="button" onclick="document.getElementById('cloneVoiceFileInput').click()">Enviar arquivo de áudio</button>
          <input id="cloneVoiceFileInput" type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm" style="display:none" onchange="uploadCloneVoiceFile(this.files[0])">
          ${cloneState.uploadedAudioName ? `<span class="pill ok">${ICONS.check} ${escHtml(cloneState.uploadedAudioName)}</span>` : '<span class="field-hint">Nenhum áudio gravado ou enviado ainda.</span>'}
          ${cloneState.audioPreviewUrl ? `<audio controls src="${cloneState.audioPreviewUrl}" style="height:32px;max-width:260px"></audio>` : ''}
        </div>` : ''}
      </div>`;
  } else {
    modeConfigHtml = `
      <div class="subopts-panel">
        <div class="subopts-title">Storyboard pronto para gravar ou editar depois</div>
        <div style="font-size:13px;color:var(--fg-2)">O estúdio cria o projeto em segundos com todas as cenas, tempos, legendas e roteiro salvos sem gastar créditos de API. Depois você pode gravar, trocar o áudio ou gerar o avatar quando quiser.</div>
      </div>`;
  }

  const brandCardsHtml = brands.map((b) => {
    const logoSrc = b.logoFile
      ? '/api/brands/logos/' + encodeURIComponent(b.logoFile.split('/').pop())
      : (b.logoUrl || '');
    return `
    <button type="button" class="brand-card ${cloneState.brand===b.id?'selected':''}" onclick="setCloneBrand('${escHtml(b.id)}')">
      ${logoSrc ? `<img src="${escHtml(logoSrc)}" alt="" style="width:24px;height:24px;object-fit:contain;border-radius:5px;background:rgba(255,255,255,0.04);flex-shrink:0" onerror="this.remove()">` : ''}
      <span class="brand-swatches">
        <span class="brand-sw" style="background:${escHtml(b.theme.background)}"></span>
        <span class="brand-sw" style="background:${escHtml(b.theme.accent)}"></span>
        <span class="brand-sw" style="background:${escHtml(b.theme.secondary)}"></span>
      </span>
      <span class="brand-info">
        <div class="brand-info-name">${escHtml(b.name)}</div>
        <div class="brand-info-sub">${escHtml(b.audioPreset)}</div>
      </span>
    </button>`;
  }).join('');

  pane.innerHTML = `
    <div class="page-scroll">
      <div class="page-inner">
        <div class="clone-header">
          <div>
            <h2>Clonar vídeo</h2>
            <p>Coloque um vídeo de referência e escolha se quer refazer com seu avatar ou só com sua voz, sem aparecer.</p>
          </div>
          <button type="button" class="ghost" onclick="setAppView('home')">Voltar ao início</button>
        </div>

        <div class="clone-stepper">
          <div class="cstep ${step1Done ? 'done' : 'active'}">
            <span class="cstep-badge">${step1Done ? ICONS.check : '1'}</span>
            <div>
              <div class="cstep-label">Vídeo de referência</div>
              <div class="cstep-sub">${hasRef ? cloneState.analysis.duration + 's analisados' : 'Envie arquivo ou cole link'}</div>
            </div>
          </div>
          <div class="cstep ${step1Done ? 'active' : ''}">
            <span class="cstep-badge">2</span>
            <div>
              <div class="cstep-label">Avatar ou só voz</div>
              <div class="cstep-sub">${cloneState.mode === 'avatar' ? 'Com meu avatar' : cloneState.mode === 'voice' ? 'Só minha voz' : 'Só roteiro e cenas'}</div>
            </div>
          </div>
          <div class="cstep">
            <span class="cstep-badge">3</span>
            <div>
              <div class="cstep-label">Marca e gerar</div>
              <div class="cstep-sub">${escHtml(brandName)}</div>
            </div>
          </div>
        </div>

        <div class="clone-section">
          <div class="clone-section-head">
            <div>
              <h3>1. Coloque aqui o vídeo que você quer clonar</h3>
              <p>O estúdio extrai o texto falado para você revisar e adaptar antes de produzir a sua versão.</p>
            </div>
          </div>
          ${step1Body}
        </div>

        <div class="clone-section">
          <div class="clone-section-head">
            <div>
              <h3>2. Como você quer refazer este vídeo</h3>
              <p>Compare as opções abaixo e escolha a que faz mais sentido para este conteúdo.</p>
            </div>
          </div>

          <div class="mode-grid" role="radiogroup" aria-label="Formato de clonagem">
            <button type="button" class="mode-card ${cloneState.mode==='avatar'?'selected':''}" role="radio" aria-checked="${cloneState.mode==='avatar'}" onclick="setCloneMode('avatar')">
              <div style="width:100%;display:flex;flex-direction:column;gap:10px">
                <div class="mode-card-head">
                  <span class="mode-card-icon">${ICONS.avatar}</span>
                  <span class="pill ${caps.heygenConfigured ? 'ok' : 'warn'}">${caps.heygenConfigured ? 'HeyGen pronto' : 'Sem chave'}</span>
                </div>
                <div>
                  <div class="mode-card-title">Com meu Avatar</div>
                  <div class="mode-card-sub">Você aparece falando, sem precisar gravar</div>
                </div>
                <ul class="mode-bullets">
                  <li>Seu avatar HeyGen fala o roteiro com sincronia labial</li>
                  <li>Animações editoriais, tela dividida ou estúdio 3D</li>
                  <li>Legendas sincronizadas automaticamente</li>
                </ul>
              </div>
            </button>

            <button type="button" class="mode-card ${cloneState.mode==='voice'?'selected':''}" role="radio" aria-checked="${cloneState.mode==='voice'}" onclick="setCloneMode('voice')">
              <div style="width:100%;display:flex;flex-direction:column;gap:10px">
                <div class="mode-card-head">
                  <span class="mode-card-icon">${ICONS.mic}</span>
                  <span class="pill ok">Sem câmera</span>
                </div>
                <div>
                  <div class="mode-card-title">Só minha voz (sem aparecer)</div>
                  <div class="mode-card-sub">Vídeo narrado guiado por cenas e legendas</div>
                </div>
                <ul class="mode-bullets">
                  <li>Ninguém aparece na tela, foco total no visual</li>
                  <li>Use sua voz clonada, voz IA ou grave no microfone</li>
                  <li>Cenas animadas e legendas prontas para B-Roll</li>
                </ul>
              </div>
            </button>

            <button type="button" class="mode-card ${cloneState.mode==='storyboard'?'selected':''}" role="radio" aria-checked="${cloneState.mode==='storyboard'}" onclick="setCloneMode('storyboard')">
              <div style="width:100%;display:flex;flex-direction:column;gap:10px">
                <div class="mode-card-head">
                  <span class="mode-card-icon">${ICONS.layers}</span>
                  <span class="pill">Instantâneo</span>
                </div>
                <div>
                  <div class="mode-card-title">Só estrutura e roteiro</div>
                  <div class="mode-card-sub">Clona o ritmo e cenas para gravar depois</div>
                </div>
                <ul class="mode-bullets">
                  <li>Cria em poucos segundos, sem créditos de API</li>
                  <li>Monta cenas, tempos e legendas do vídeo original</li>
                  <li>Roteiro salvo pronto para teleprompter</li>
                </ul>
              </div>
            </button>
          </div>

          ${modeConfigHtml}
        </div>

        <div class="clone-section">
          <div class="clone-section-head">
            <div>
              <h3>3. Identidade visual e nome do vídeo</h3>
              <p>Escolha o visual da marca e clique para montar o projeto no estúdio.</p>
            </div>
            <div class="btn-row" style="gap:6px">
              <button type="button" class="sm" onclick="openBrandModal(cloneState.brand)">Editar selecionada</button>
              <button type="button" class="sm" onclick="openBrandModal()">+ Novo Brand Kit</button>
            </div>
          </div>

          <div class="brand-grid">${brandCardsHtml}</div>

          <div class="field" style="max-width:460px">
            <label for="cloneProjectTitle">Nome do novo vídeo</label>
            <input id="cloneProjectTitle" type="text" value="${escHtml(cloneState.projectTitle || cloneState.analysis?.suggestedSlug || '')}" placeholder="ex.: video-clonado-ia" oninput="cloneState.projectTitle=this.value;document.getElementById('cloneSlugHint').textContent='Pasta do projeto: videos/' + slugifyLocal(this.value)">
            <span id="cloneSlugHint" class="field-hint">Pasta do projeto: videos/${escHtml(computedSlug)}</span>
          </div>

          ${cloneState.generating || cloneState.genLog ? renderCloneProgressStage() : ''}

          <div class="clone-footer">
            <div class="clone-summary-line">
              Resumo: <b>${escHtml(modeSummary)}</b> · Marca <b>${escHtml(brandName)}</b>${estSec ? ' · ~' + Math.round(estSec) + 's' : ''}
            </div>
            <button
              type="button"
              id="cloneSubmitBtn"
              class="accent-btn ${cloneState.generating ? 'is-generating' : ''}"
              onclick="submitCloneVideo()"
              ${cloneState.generating ? 'disabled aria-disabled="true" title="Uma geração já está em andamento. Aguarde concluir."' : ''}
            >
              ${cloneState.generating ? `<span class="spinner" aria-hidden="true"></span> Gerando vídeo... (${cloneState.genProgress}%)` : 'Gerar vídeo clonado'}
            </button>
          </div>
        </div>
      </div>
    </div>`;
}

/* ==================== CADASTRO DA EMPRESA POR VOZ ==================== */

let vbState = {
  session: null,
  caps: null,
  providerId: '',
  voiceStatus: 'idle', // 'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking'
  continuous: false,
  speakReplies: true,
  vadAuto: true,
  stream: null,
  recorder: null,
  chunks: [],
  audioCtx: null,
  analyser: null,
  rafId: 0,
  ttsAudio: null,
  lastSpeechAt: 0,
  spokeInTurn: false,
  turnStartedAt: 0,
};

async function loadVoiceBrandSession(sessionId = '') {
  try {
    const q = sessionId ? '?id=' + encodeURIComponent(sessionId) : '';
    const res = await api('/api/brand-voice/session' + q);
    if (res.ok) {
      vbState.session = res.session;
      vbState.caps = res.capabilities || {};
      if (!vbState.providerId) {
        const provs = vbState.caps.aiProviders || [];
        const fastApi = provs.find((p) => p.id === 'gemini-api');
        vbState.providerId = fastApi?.id || (vbState.caps.ollamaAvailable ? 'ollama' : '') || provs[0]?.id || 'local';
      }
    }
  } catch {}
  renderActiveView();
}

async function startNewVoiceSession() {
  stopVoiceLoop(true);
  const res = await api('/api/brand-voice/session/new', { method: 'POST' });
  if (res.ok) {
    vbState.session = res.session;
    renderVoiceBrandView();
    showToast('Nova conversa iniciada.');
  }
}

function stopSpeakingNow() {
  if (vbState.ttsAudio) {
    try { vbState.ttsAudio.pause(); vbState.ttsAudio.src = ''; } catch {}
    vbState.ttsAudio = null;
  }
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
}

function stopVoiceLoop(silent = false) {
  vbState.continuous = false;
  cancelAnimationFrame(vbState.rafId);
  if (vbState.recorder && vbState.recorder.state === 'recording') {
    try { vbState.recorder.stop(); } catch {}
  }
  if (vbState.stream) {
    vbState.stream.getTracks().forEach((t) => t.stop());
    vbState.stream = null;
  }
  if (vbState.audioCtx) {
    try { vbState.audioCtx.close(); } catch {}
    vbState.audioCtx = null;
  }
  vbState.voiceStatus = 'idle';
  if (!silent) renderVoiceBrandView();
}

async function speakReplyLocal(text) {
  if (!vbState.speakReplies || !text) return;
  stopSpeakingNow();
  vbState.voiceStatus = 'speaking';
  updateVoiceStatusPill();
  try {
    const r = await fetch('/api/brand-voice/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice: 'Luciana' })
    });
    if (r.ok) {
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      vbState.ttsAudio = audio;
      await new Promise((resolve) => {
        audio.onended = () => { URL.revokeObjectURL(url); resolve(); };
        audio.onerror = () => { URL.revokeObjectURL(url); resolve(); };
        audio.play().catch(() => resolve());
      });
      vbState.ttsAudio = null;
    } else if ('speechSynthesis' in window) {
      await new Promise((resolve) => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'pt-BR';
        u.onend = resolve;
        u.onerror = resolve;
        window.speechSynthesis.speak(u);
      });
    }
  } catch {}
  if (vbState.continuous) {
    startListeningTurn();
  } else {
    vbState.voiceStatus = 'idle';
    updateVoiceStatusPill();
  }
}

function updateVoiceStatusPill() {
  const pill = document.getElementById('vbStatusPill');
  if (!pill) return;
  const map = {
    idle: ['Pronto', ''],
    listening: ['Ouvindo sua fala...', 'ok'],
    transcribing: ['Transcrevendo...', 'warn'],
    thinking: ['Pensando na resposta...', 'warn'],
    speaking: ['Falando resposta...', 'ok']
  };
  const [label, cls] = map[vbState.voiceStatus] || ['Pronto', ''];
  pill.className = 'pill ' + cls;
  pill.textContent = label;
}

async function startListeningTurn() {
  if (!vbState.stream) return;
  stopSpeakingNow();
  vbState.voiceStatus = 'listening';
  vbState.chunks = [];
  vbState.spokeInTurn = false;
  vbState.turnStartedAt = Date.now();
  vbState.lastSpeechAt = Date.now();
  updateVoiceStatusPill();

  const rec = new MediaRecorder(vbState.stream);
  vbState.recorder = rec;
  rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) vbState.chunks.push(e.data); };
  rec.onstop = async () => {
    cancelAnimationFrame(vbState.rafId);
    const blob = new Blob(vbState.chunks, { type: rec.mimeType || 'audio/webm' });
    vbState.chunks = [];
    if (!blob.size || !vbState.spokeInTurn) {
      if (vbState.continuous) startListeningTurn();
      else { vbState.voiceStatus = 'idle'; updateVoiceStatusPill(); }
      return;
    }
    vbState.voiceStatus = 'transcribing';
    updateVoiceStatusPill();
    try {
      const r = await fetch('/api/brand-voice/stt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': 'mic.webm' },
        body: blob
      });
      const stt = await r.json();
      if (stt.ok && stt.text) {
        await sendVoiceTextTurn(stt.text, true);
      } else {
        showToast(stt.error || 'Não entendi a fala, tente novamente.');
        if (vbState.continuous) startListeningTurn();
        else { vbState.voiceStatus = 'idle'; updateVoiceStatusPill(); }
      }
    } catch {
      if (vbState.continuous) startListeningTurn();
      else { vbState.voiceStatus = 'idle'; updateVoiceStatusPill(); }
    }
  };
  rec.start(250);

  if (vbState.analyser) {
    const data = new Uint8Array(vbState.analyser.fftSize);
    const tick = () => {
      if (vbState.voiceStatus !== 'listening' || !vbState.analyser) return;
      vbState.analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      const meter = document.getElementById('vbMeterFill');
      if (meter) meter.style.width = Math.min(100, Math.round(rms * 420)) + '%';

      const now = Date.now();
      if (rms > 0.028) {
        vbState.spokeInTurn = true;
        vbState.lastSpeechAt = now;
      }
      const elapsed = now - vbState.turnStartedAt;
      if (vbState.vadAuto && vbState.spokeInTurn && (now - vbState.lastSpeechAt > 1350 || elapsed > 20000)) {
        if (vbState.recorder && vbState.recorder.state === 'recording') {
          vbState.recorder.stop();
          return;
        }
      }
      vbState.rafId = requestAnimationFrame(tick);
    };
    vbState.rafId = requestAnimationFrame(tick);
  }
}

async function toggleVoiceConversation() {
  if (vbState.continuous) {
    stopVoiceLoop(false);
    stopSpeakingNow();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('Microfone não disponível neste navegador.');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    vbState.stream = stream;
    vbState.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = vbState.audioCtx.createMediaStreamSource(stream);
    vbState.analyser = vbState.audioCtx.createAnalyser();
    vbState.analyser.fftSize = 512;
    src.connect(vbState.analyser);
    vbState.continuous = true;
    renderVoiceBrandView();
    startListeningTurn();
  } catch (err) {
    showToast('Permita o uso do microfone para conversar por voz.');
  }
}

function interruptAndSpeak() {
  stopSpeakingNow();
  if (vbState.continuous) {
    if (vbState.recorder && vbState.recorder.state === 'recording') {
      vbState.spokeInTurn = true;
      vbState.recorder.stop();
    } else {
      startListeningTurn();
    }
  } else {
    toggleVoiceConversation();
  }
}

async function sendVoiceTextTurn(textOverride = null, fromVoice = false) {
  const input = document.getElementById('vbTextInput');
  const msg = String(textOverride !== null ? textOverride : (input ? input.value : '')).trim();
  if (!msg || !vbState.session) return;
  if (textOverride === null && input) input.value = '';
  stopSpeakingNow();
  vbState.voiceStatus = 'thinking';
  updateVoiceStatusPill();

  try {
    const res = await api('/api/brand-voice/turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: vbState.session.id,
        message: msg,
        providerId: vbState.providerId
      })
    });
    if (res.ok && res.session) {
      vbState.session = res.session;
      renderVoiceBrandView();
      if (fromVoice || vbState.speakReplies) {
        await speakReplyLocal(res.reply);
      } else {
        vbState.voiceStatus = 'idle';
        updateVoiceStatusPill();
      }
    } else {
      showToast('Erro: ' + (res.error || 'falha ao processar turno'));
      vbState.voiceStatus = 'idle';
      updateVoiceStatusPill();
    }
  } catch {
    vbState.voiceStatus = 'idle';
    updateVoiceStatusPill();
  }
}

async function attachVoiceFile(file) {
  if (!file || !vbState.session) return;
  showToast('Processando anexo ' + file.name + '...');
  const r = await fetch('/api/brand-voice/attach', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-Session-Id': encodeURIComponent(vbState.session.id),
      'X-Filename': encodeURIComponent(file.name)
    },
    body: file
  });
  const res = await r.json();
  if (res.ok && res.session) {
    vbState.session = res.session;
    renderVoiceBrandView();
    showToast('Anexo "' + file.name + '" adicionado à conversa.');
  } else {
    showToast('Erro no anexo: ' + (res.error || 'formato inválido'));
  }
}

async function syncVoiceBrandDraft(patch) {
  if (!vbState.session) return;
  vbState.session.brandDraft = { ...vbState.session.brandDraft, ...patch };
  await api('/api/brand-voice/brand', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId: vbState.session.id, brandDraft: vbState.session.brandDraft })
  });
}

async function saveVoiceBrandNow() {
  if (!vbState.session) return null;
  const res = await api('/api/brand-voice/save-brand', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId: vbState.session.id, brandDraft: vbState.session.brandDraft })
  });
  if (res.ok && res.brand) {
    brands = res.brands || brands;
    vbState.session = res.session;
    renderFilters();
    renderVoiceBrandView();
    showToast('Brand Kit "' + res.brand.name + '" salvo!');
    return res.brand;
  }
  showToast('Erro ao salvar Brand Kit: ' + (res.error || 'verifique os campos'));
  return null;
}

async function createFirstVideoFromVoice() {
  const saved = await saveVoiceBrandNow();
  if (!saved) return;
  const rec = vbState.session?.recommendation;
  stopVoiceLoop(true);
  stopSpeakingNow();
  cloneState.brand = saved.id;
  cloneState.skipRef = true;
  cloneState.scriptText = rec?.fullScript || rec?.openingLine || '';
  cloneState.projectTitle = saved.id + '-primeiro-video';
  setAppView('clone');
  showToast('Brand Kit e roteiro carregados em Clonar Vídeo!');
}

function renderVoiceBrandView() {
  const pane = document.getElementById('detailPane');
  if (!vbState.session) {
    pane.innerHTML = '<div class="empty">Carregando sessão de cadastro por voz...</div>';
    return;
  }
  const s = vbState.session;
  const b = s.brandDraft || {};
  const caps = vbState.caps || {};
  const provs = caps.aiProviders || [];
  const provOpts = [
    ...provs.map((p) => `<option value="${escHtml(p.id)}" ${vbState.providerId===p.id?'selected':''}>${escHtml(p.label)}</option>`),
    ...(caps.ollamaAvailable ? [`<option value="ollama" ${vbState.providerId==='ollama'?'selected':''}>Ollama Local</option>`] : []),
    `<option value="local" ${vbState.providerId==='local'?'selected':''}>Assistente Local</option>`
  ].join('');

  const msgsHtml = (s.messages || []).map((m) => `
    <div class="vb-msg ${m.role === 'user' ? 'user' : 'assistant'}">
      <div class="vb-msg-meta">${m.role === 'user' ? 'Você' : 'Dublo'}${m.providerLabel ? ' · ' + escHtml(m.providerLabel) : ''}</div>
      <div>${escHtml(m.text)}</div>
    </div>`).join('');

  const attHtml = (s.attachments || []).map((a) => `
    <span class="pill" title="${escHtml(a.summary || a.name)}">
      ${escHtml(a.kind.toUpperCase())} · ${escHtml(a.name)}
    </span>`).join('');

  const rec = s.recommendation;
  const recHtml = rec ? `
    <div class="vb-rec-card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <span class="pill ok">Recomendação pronta para gravar</span>
        <button type="button" class="ghost sm" onclick="speakReplyLocal(vbState.session.recommendation.whyFirst + ' ' + vbState.session.recommendation.openingLine)">Ouvir resumo</button>
      </div>
      <h4>${escHtml(rec.title || 'Primeiro vídeo sugerido')}</h4>
      ${rec.whyFirst ? `<p><strong>Por que começar por ele:</strong> ${escHtml(rec.whyFirst)}</p>` : ''}
      ${rec.openingLine ? `<p><strong>Abertura sugerida:</strong> "${escHtml(rec.openingLine)}"</p>` : ''}
      ${Array.isArray(rec.checklist) && rec.checklist.length ? `<ul style="margin:0;padding-left:18px;font-size:12.5px;color:var(--fg-2)">${rec.checklist.map((i) => `<li>${escHtml(i)}</li>`).join('')}</ul>` : ''}
      <div class="btn-row" style="margin-top:4px">
        <button type="button" class="accent-btn" onclick="createFirstVideoFromVoice()">Criar este primeiro vídeo agora ${ICONS.arrowRight}</button>
      </div>
    </div>` : '';

  const logoSrc = b.logoFile
    ? '/api/brands/logos/' + encodeURIComponent(b.logoFile.split('/').pop())
    : (b.logoUrl || '');

  pane.innerHTML = `
    <div class="page-scroll">
      <div class="page-inner" style="max-width:1180px">
        <div class="vb-shell">
          <div class="vb-card">
            <div class="vb-head">
              <div>
                <h2 style="margin:0;font-size:17px">Cadastro da empresa por voz</h2>
                <div style="font-size:12px;color:var(--muted)">Converse em português, anexe materiais ou cole o link do seu site.</div>
              </div>
              <div class="btn-row" style="gap:6px">
                <select onchange="vbState.providerId=this.value" title="Motor de IA">${provOpts}</select>
                <button type="button" class="ghost sm" onclick="startNewVoiceSession()">Nova conversa</button>
              </div>
            </div>

            <div class="vb-voice-bar">
              <div class="btn-row" style="gap:8px">
                <button type="button" class="${vbState.continuous ? 'primary' : 'accent-btn'} sm" onclick="toggleVoiceConversation()">
                  ${ICONS.mic} ${vbState.continuous ? 'Parar microfone' : 'Iniciar conversa por voz'}
                </button>
                <button type="button" class="sm" onclick="interruptAndSpeak()" title="Interromper resposta e falar agora">
                  Interromper e falar
                </button>
                <div class="vb-meter" title="Nível do microfone"><div id="vbMeterFill" class="vb-meter-fill"></div></div>
                <span id="vbStatusPill" class="pill">Pronto</span>
              </div>
              <div class="btn-row" style="gap:10px;font-size:12px;color:var(--fg-2)">
                <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer">
                  <input type="checkbox" ${vbState.speakReplies ? 'checked' : ''} onchange="vbState.speakReplies=this.checked"> Voz nas respostas
                </label>
                <span class="pill num" title="Recursos locais no Mac">${caps.sttAvailable ? 'Whisper ativo' : 'STT indisponível'} · ${caps.ttsAvailable ? 'Voz macOS ativa' : 'TTS navegador'}</span>
              </div>
            </div>

            <div id="vbFeed" class="vb-feed">
              ${msgsHtml}
              ${recHtml}
            </div>

            ${attHtml ? `<div class="vb-attach-strip">${attHtml}</div>` : ''}

            <div class="vb-composer">
              <button type="button" class="sm" onclick="document.getElementById('vbAttachInput').click()" title="Anexar PDF, imagem ou vídeo">Anexar</button>
              <input id="vbAttachInput" type="file" accept=".pdf,image/*,video/*,.mp4,.mov,.webm" style="display:none" onchange="attachVoiceFile(this.files[0]);this.value=''">
              <input id="vbTextInput" type="text" placeholder="Fale no microfone, escreva aqui ou cole um link do seu site/vídeo..." onkeydown="if(event.key==='Enter')sendVoiceTextTurn()">
              <button type="button" class="primary sm" onclick="sendVoiceTextTurn()">Enviar</button>
            </div>
          </div>

          <div class="vb-card">
            <div class="vb-head">
              <div>
                <h3 style="margin:0;font-size:15px">Brand Kit ao vivo</h3>
                <div style="font-size:12px;color:var(--muted)">Qualquer edição aqui é considerada no próximo turno.</div>
              </div>
              <button type="button" class="accent-btn sm" onclick="saveVoiceBrandNow()">Salvar Brand Kit</button>
            </div>
            <div class="vb-brand-body">
              <div style="display:flex;align-items:center;gap:10px">
                <div class="brand-logo-thumb">${logoSrc ? `<img src="${escHtml(logoSrc)}" alt="">` : '<span style="font-size:10px;color:var(--muted)">Logo</span>'}</div>
                <div class="field" style="flex:1">
                  <label>Nome da empresa / marca</label>
                  <input type="text" value="${escHtml(b.name || '')}" placeholder="ex.: Minha Empresa" onchange="syncVoiceBrandDraft({name:this.value, id: vbState.session.brandDraft.id || slugifyLocal(this.value)})">
                </div>
              </div>
              <div class="ed-grid">
                <div class="field">
                  <label>Identificador (slug)</label>
                  <input type="text" value="${escHtml(b.id || '')}" placeholder="ex.: minha-empresa" onchange="syncVoiceBrandDraft({id:slugifyLocal(this.value)})">
                </div>
                <div class="field">
                  <label>Etiqueta (badge)</label>
                  <input type="text" value="${escHtml(b.badge || '')}" placeholder="ex.: MINHA MARCA" onchange="syncVoiceBrandDraft({badge:this.value})">
                </div>
              </div>
              <div class="field">
                <label>O que a empresa faz (oferta)</label>
                <textarea rows="3" placeholder="Resumo do produto, serviço e diferencial..." onchange="syncVoiceBrandDraft({businessSummary:this.value})">${escHtml(b.businessSummary || '')}</textarea>
              </div>
              <div class="ed-grid">
                <div class="field">
                  <label>Público-alvo</label>
                  <input type="text" value="${escHtml(b.audience || '')}" placeholder="Para quem você vende" onchange="syncVoiceBrandDraft({audience:this.value})">
                </div>
                <div class="field">
                  <label>Tom de voz</label>
                  <input type="text" value="${escHtml(b.tone || '')}" placeholder="Direto, técnico, próximo..." onchange="syncVoiceBrandDraft({tone:this.value})">
                </div>
              </div>
              <div class="field">
                <label>Palavras-chave</label>
                <input type="text" value="${escHtml(Array.isArray(b.keywords) ? b.keywords.join(', ') : '')}" placeholder="separadas por vírgula" onchange="syncVoiceBrandDraft({keywords:this.value.split(',').map(x=>x.trim()).filter(Boolean)})">
              </div>
              <div class="brand-color-grid">
                <div class="field">
                  <label>Fundo</label>
                  <div class="color-pair">
                    <input type="color" value="${escHtml(b.theme?.background || '#0d1117')}" onchange="syncVoiceBrandDraft({theme:{...vbState.session.brandDraft.theme, background:this.value}})">
                    <input type="text" value="${escHtml(b.theme?.background || '#0d1117')}" onchange="syncVoiceBrandDraft({theme:{...vbState.session.brandDraft.theme, background:this.value}})">
                  </div>
                </div>
                <div class="field">
                  <label>Destaque</label>
                  <div class="color-pair">
                    <input type="color" value="${escHtml(b.theme?.accent || '#38bdf8')}" onchange="syncVoiceBrandDraft({theme:{...vbState.session.brandDraft.theme, accent:this.value}})">
                    <input type="text" value="${escHtml(b.theme?.accent || '#38bdf8')}" onchange="syncVoiceBrandDraft({theme:{...vbState.session.brandDraft.theme, accent:this.value}})">
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>`;

  const feed = document.getElementById('vbFeed');
  if (feed) feed.scrollTop = feed.scrollHeight;
  updateVoiceStatusPill();
}

/* ==================== NLE PLAYER & TIMELINE ==================== */

function updatePlayheadDom() {
  const dur = getTimelineDuration();
  const pct = Math.max(0, Math.min(100, (playheadSec / dur) * 100));
  const ph = document.getElementById('nlePlayhead');
  if (ph) ph.style.left = pct + '%';
  const tc = document.getElementById('nleTimecode');
  if (tc) tc.textContent = fmtTc(playheadSec);
  const fr = document.getElementById('nleFrames');
  if (fr) fr.textContent = String(Math.round(playheadSec * 30)) + 'f';
  const capEl = document.getElementById('nleActiveCap');
  if (capEl) {
    const caps = draftCaptions.length ? draftCaptions : (currentDetail?.captions || []);
    const activeCap = caps.find((c) => {
      const cs = Number(c.start ?? c.words?.[0]?.start ?? 0);
      const ce = Number(c.end ?? c.words?.[c.words.length - 1]?.end ?? cs + 0.5);
      return playheadSec >= cs && playheadSec <= ce;
    });
    capEl.textContent = activeCap ? (activeCap.words || []).map((w) => w.word).join(' ') : 'Sem legenda';
  }
}

function seekTo(sec, syncVideo = true) {
  const dur = getTimelineDuration();
  playheadSec = Math.max(0, Math.min(dur, Number(sec || 0)));
  updatePlayheadDom();
  codeLabSync();
  if (syncVideo) {
    const vid = document.getElementById('nleVideo');
    if (vid && Number.isFinite(vid.duration || dur)) {
      try { vid.currentTime = Math.min(playheadSec, vid.duration || dur); } catch {}
    }
  }
}

function toggleNlePlay() {
  const vid = document.getElementById('nleVideo');
  if (!vid) return;
  if (vid.paused) vid.play().catch(() => {});
  else vid.pause();
}

function applyNleVideoSettings() {
  const vid = document.getElementById('nleVideo');
  if (!vid) return;
  vid.loop = Boolean(nleLoop);
  vid.muted = Boolean(nleMuted);
  vid.playbackRate = Number(nleSpeed || 1);
  vid.volume = Math.max(0, Math.min(1, Number(nleVolume)));
  vid.style.maxHeight = '100%';
  if (nleStageScale === 'fit' || nleStageScale === '1') {
    vid.style.transform = '';
  } else {
    vid.style.transform = 'scale(' + Number(nleStageScale || 1) + ')';
  }
}

function toggleNleLoop() {
  nleLoop = !nleLoop;
  applyNleVideoSettings();
  document.getElementById('nleLoopBtn')?.classList.toggle('active', nleLoop);
}
function toggleNleMute() {
  nleMuted = !nleMuted;
  applyNleVideoSettings();
  const btn = document.getElementById('nleMuteBtn');
  if (btn) {
    btn.classList.toggle('active', nleMuted);
    btn.innerHTML = nleMuted ? ICONS.volOff : ICONS.volOn;
  }
}
function setNleSpeed(val) { nleSpeed = Number(val || 1); applyNleVideoSettings(); }
function setNleStageScale(val) { nleStageScale = val || 'fit'; applyNleVideoSettings(); }
function setNleVolume(val) {
  nleVolume = Math.max(0, Math.min(1, Number(val)));
  applyNleVideoSettings();
  const lbl = document.getElementById('nleVolVal');
  if (lbl) lbl.textContent = nleVolume.toFixed(2);
}
function toggleSnap() {
  snapEnabled = !snapEnabled;
  document.getElementById('nleSnapBtn')?.classList.toggle('active', snapEnabled);
  showToast(snapEnabled ? 'Snap ativado.' : 'Snap desativado.');
}
function toggleInOutRange() {
  inOutEnabled = !inOutEnabled;
  if (inOutEnabled) {
    const s = draftScenes[selectedSceneIdx];
    inPoint = s ? Number(s.start || 0) : Math.max(0, playheadSec);
    outPoint = s ? Number(s.end || getTimelineDuration()) : Math.min(getTimelineDuration(), inPoint + 5);
    seekTo(inPoint, true);
    showToast('Loop no trecho ' + inPoint.toFixed(2) + 's a ' + outPoint.toFixed(2) + 's.');
  }
  document.getElementById('nleInOutBtn')?.classList.toggle('active', inOutEnabled);
  const band = document.getElementById('nleInOutBand');
  if (band) {
    const dur = getTimelineDuration();
    if (inOutEnabled && outPoint > inPoint) {
      band.style.display = 'block';
      band.style.left = ((inPoint / dur) * 100) + '%';
      band.style.width = (((outPoint - inPoint) / dur) * 100) + '%';
    } else {
      band.style.display = 'none';
    }
  }
}
function stepFrame(delta) {
  const vid = document.getElementById('nleVideo');
  if (vid && !vid.paused) vid.pause();
  seekTo(playheadSec + delta * (1 / 30), true);
}
function toggleStageFullscreen() {
  const st = document.querySelector('.rm-stage');
  if (!st) return;
  if (document.fullscreenElement) document.exitFullscreen?.();
  else st.requestFullscreen?.().catch(() => {});
}
function toggleTrackVis(key) {
  hiddenTracks[key] = !hiddenTracks[key];
  document.getElementById('mtRow-' + key)?.classList.toggle('dimmed', hiddenTracks[key]);
  const eye = document.getElementById('mtEye-' + key);
  if (eye) {
    eye.classList.toggle('off', hiddenTracks[key]);
    eye.innerHTML = hiddenTracks[key] ? ICONS.eyeOff : ICONS.eye;
  }
}

function bindNlePlayer() {
  const vid = document.getElementById('nleVideo');
  const btn = document.getElementById('nlePlayBtn');
  if (!vid) return;
  applyNleVideoSettings();
  const restorePos = () => {
    if (playheadSec > 0 && Number.isFinite(vid.duration) && vid.duration > 0) {
      try { vid.currentTime = Math.min(playheadSec, vid.duration); } catch {}
    }
  };
  if (vid.readyState >= 1) restorePos();
  else vid.addEventListener('loadedmetadata', restorePos, { once: true });
  vid.ontimeupdate = () => {
    if (!isScrubbing) {
      playheadSec = vid.currentTime || 0;
      if (inOutEnabled && outPoint > inPoint && playheadSec >= outPoint) {
        vid.currentTime = inPoint;
        playheadSec = inPoint;
      }
      updatePlayheadDom();
    }
  };
  vid.onplay = () => { if (btn) btn.innerHTML = ICONS.pause; };
  vid.onpause = () => { if (btn) btn.innerHTML = ICONS.play; };
  updatePlayheadDom();
}

function scrubFromEvent(ev, el) {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
  seekTo(ratio * getTimelineDuration(), true);
}
function startPlayheadScrub(ev) {
  const ruler = document.getElementById('nleRuler') || ev.currentTarget;
  isScrubbing = true;
  scrubFromEvent(ev, ruler);
  const onMove = (e) => scrubFromEvent(e, ruler);
  const onUp = () => {
    isScrubbing = false;
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}
function setTimelineZoom(val) {
  timelineZoom = Math.max(1, Math.min(4, Number(val || 1)));
  const canvas = document.getElementById('nleCanvas');
  const lbl = document.getElementById('nleZoomVal');
  const rng = document.getElementById('nleZoomRange');
  if (canvas) canvas.style.width = (timelineZoom * 100) + '%';
  if (lbl) lbl.textContent = timelineZoom.toFixed(1).replace('.0', '') + 'x';
  if (rng) rng.value = String(timelineZoom);
}
function showDragTip(clientX, clientY, text) {
  const tip = document.getElementById('nleDragTip');
  if (!tip) return;
  tip.textContent = text;
  tip.style.left = Math.round(clientX + 10) + 'px';
  tip.style.top = Math.round(clientY - 28) + 'px';
  tip.style.display = 'block';
}
function hideDragTip() {
  const tip = document.getElementById('nleDragTip');
  if (tip) tip.style.display = 'none';
}

function startSceneResize(ev, idx) {
  ev.stopPropagation();
  ev.preventDefault();
  if (!draftScenes[idx] || !draftScenes[idx + 1]) return;
  const track = ev.currentTarget.closest('.timeline-track');
  if (!track) return;
  const handle = ev.currentTarget;
  handle.classList.add('dragging');
  const dur = getTimelineDuration();
  const minT = Number(draftScenes[idx].start) + 0.5;
  const maxT = Number(draftScenes[idx + 1].end) - 0.5;
  if (maxT <= minT) return;

  const updateFromClientX = (clientX, clientY) => {
    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const raw = ratio * dur;
    const snap = snapDragTime(raw, dur);
    const clamped = Math.max(minT, Math.min(maxT, snap.t));
    const tVal = Number(clamped.toFixed(2));
    draftScenes[idx].end = tVal;
    draftScenes[idx + 1].start = tVal;

    const segEls = track.querySelectorAll('.tl-seg');
    const personEls = document.querySelectorAll('.mt-lane .mt-person');
    [idx, idx + 1].forEach((k) => {
      const pct = Math.max(2, ((Number(draftScenes[k].end) - Number(draftScenes[k].start)) / dur) * 100) + '%';
      if (segEls[k]) segEls[k].style.width = pct;
      if (personEls[k]) personEls[k].style.width = pct;
    });
    seekTo(tVal, true);
    if (clientY != null) showDragTip(clientX, clientY, tVal.toFixed(2) + 's' + (snap.beat ? ' · na batida' : ''));
  };
  const onMove = (e) => updateFromClientX(e.clientX, e.clientY);
  const onUp = () => {
    handle.classList.remove('dragging');
    hideDragTip();
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    scenesDirty = true;
    selectedSceneIdx = idx;
    renderDetail();
    showToast('Corte ajustado para ' + draftScenes[idx].end + 's.');
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

function startPunchDrag(ev, idx) {
  ev.stopPropagation();
  ev.preventDefault();
  if (!draftPunchIns[idx]) return;
  const wave = ev.currentTarget.closest('.mt-wave');
  if (!wave) return;
  const marker = ev.currentTarget;
  marker.classList.add('dragging');
  const dur = getTimelineDuration();

  const updateFromClientX = (clientX, clientY) => {
    const rect = wave.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const raw = ratio * dur;
    const snap = snapDragTime(raw, dur);
    const tVal = Number(Math.max(0, Math.min(dur, snap.t)).toFixed(2));
    draftPunchIns[idx].at = tVal;
    marker.style.left = ((tVal / dur) * 100) + '%';
    seekTo(tVal, true);
    if (clientY != null) showDragTip(clientX, clientY, 'Zoom ' + tVal.toFixed(2) + 's' + (snap.beat ? ' · na batida' : ''));
  };
  const onMove = (e) => updateFromClientX(e.clientX, e.clientY);
  const onUp = () => {
    marker.classList.remove('dragging');
    hideDragTip();
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    scenesDirty = true;
    renderDetail();
    showToast('Zoom movido para ' + draftPunchIns[idx].at + 's.');
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

let leModalState = { type: 'live-cursor', start: 0, dur: 1.5, busy: false };

function effectAtWord(gi, wi) {
  const w = draftCaptions[gi]?.words?.[wi];
  if (!w || w.start == null || w.end == null || !Number.isFinite(Number(w.start)) || !Number.isFinite(Number(w.end)) || Number(w.end) <= Number(w.start)) { showToast('Esta palavra não tem tempos válidos.'); return; }
  chooseLayerEffect(Number(w.start), Number(w.end));
}

function selectLayerEffectCard(type) {
  if (!LayerEffects.types.has(type)) return;
  leModalState.type = type;
  document.querySelectorAll('#leCardsGrid .le-card').forEach((el) => {
    el.classList.toggle('active', el.dataset.le === type);
  });
  updateLayerEffectStatus();
}

function setLayerEffectDuration(sec) {
  const el = document.getElementById('leDurInput');
  if (el) el.value = String(sec);
  updateLayerEffectStatus();
}

function updateLayerEffectStatus() {
  const start = Number(document.getElementById('leStartInput')?.value ?? 0);
  const dur = Number(document.getElementById('leDurInput')?.value ?? 1.5);
  const type = leModalState.type;
  const totalDur = Number(currentDetail?.video?.duration || 0);
  const assets = currentDetail?.assets || [];
  const needCutout = !assets.includes('assets/cutout-packed.mp4');
  const needCleanBg = type !== 'code-body' && !assets.includes('assets/clean-bg.png');
  const stEl = document.getElementById('leAssetStatus');
  const errEl = document.getElementById('leErrorBox');
  const btn = document.getElementById('leSubmitBtn');
  if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }

  const missing = [];
  if (needCutout) missing.push('recorte da pessoa (assets/cutout-packed.mp4)');
  if (needCleanBg) missing.push('fundo limpo (assets/clean-bg.png)');

  if (stEl) {
    if (missing.length) {
      stEl.className = 'ch-alert warn';
      stEl.innerHTML = `<b>Preparação automática:</b> falta ${escHtml(missing.join(' e '))}. Ao clicar abaixo, o estúdio gera via Recorte IA + LaMa e aplica o efeito.`;
      if (btn) btn.textContent = leModalState.busy ? 'Gerando camadas...' : 'Gerar camadas e aplicar';
    } else {
      stEl.className = 'ch-alert';
      const end = totalDur > 0 ? Math.min(totalDur, start + dur) : start + dur;
      stEl.innerHTML = `Camadas prontas. O efeito será inserido de <b>${start.toFixed(2)}s</b> até <b>${end.toFixed(2)}s</b>.`;
      if (btn) btn.textContent = 'Aplicar efeito';
    }
  }
}

function chooseLayerEffect(start, end, defaultType = 'live-cursor') {
  const totalDur = Number(currentDetail?.video?.duration || 0);
  if (totalDur > 0 && start >= totalDur - 0.05) {
    showToast('Mova a agulha para antes do fim do vídeo para inserir um efeito.');
    return;
  }
  const safeStart = Math.max(0, Number(start || 0));
  const safeDur = end != null && Number(end) > safeStart
    ? Math.max(0.5, Number((Number(end) - safeStart).toFixed(2)))
    : 1.5;
  leModalState = { type: defaultType, start: Number(safeStart.toFixed(2)), dur: safeDur, busy: false };
  const sEl = document.getElementById('leStartInput');
  const dEl = document.getElementById('leDurInput');
  if (sEl) sEl.value = String(leModalState.start);
  if (dEl) dEl.value = String(leModalState.dur);
  selectLayerEffectCard(defaultType);
  const dlg = document.getElementById('layerEffectModal');
  if (dlg && typeof dlg.showModal === 'function') dlg.showModal();
}

async function submitLayerEffectModal() {
  if (leModalState.busy) return;
  const start = Number(document.getElementById('leStartInput')?.value);
  const length = Number(document.getElementById('leDurInput')?.value);
  const errEl = document.getElementById('leErrorBox');
  const btn = document.getElementById('leSubmitBtn');
  const showErr = (msg) => {
    if (errEl) { errEl.textContent = msg; errEl.style.display = 'block'; }
    else showToast(msg);
  };
  leModalState.busy = true;
  if (btn) { btn.disabled = true; btn.textContent = 'Aplicando...'; }
  try {
    const ok = await insertLayerEffectAt(start, leModalState.type, length, { skipConfirm: true, onError: showErr });
    if (ok) closeModal('layerEffectModal');
  } finally {
    leModalState.busy = false;
    if (btn) btn.disabled = false;
    updateLayerEffectStatus();
  }
}

async function insertLayerEffectAt(start, type, length, opts = {}) {
  const reportErr = opts.onError || ((m) => showToast(m));
  const duration = Number(currentDetail?.video?.duration);
  if (!Number.isFinite(length) || length <= 0 || !Number.isFinite(duration) || start < 0 || start >= duration) {
    reportErr('Escolha um intervalo válido dentro do vídeo.');
    return false;
  }
  const end = Math.min(duration, Number((start + length).toFixed(3)));
  const scene = makeDefaultScene(type, start, end);
  if (type === 'live-cursor') {
    const brand = brands.find(b => b.id === currentDetail?.video?.brand);
    scene.cursorLabel = brand?.name || brand?.nome || 'Dublo';
  }
  let assets = currentDetail?.assets || [];
  let missing = [scene.src, scene.bgSrc].filter(Boolean).filter(p => !assets.includes(p));
  if (missing.length) {
    const slug = currentSlug;
    const before = JSON.stringify({ scenes: draftScenes, captions: draftCaptions });
    const ok = await runAction('cutout-auto');
    if (!ok || currentSlug !== slug || before !== JSON.stringify({ scenes: draftScenes, captions: draftCaptions })) {
      reportErr('A geração de camadas falhou ou o rascunho mudou. Confira o log e tente novamente.');
      return false;
    }
    assets = currentDetail?.assets || [];
    missing = [scene.src, scene.bgSrc].filter(Boolean).filter(p => !assets.includes(p));
    if (missing.length) {
      reportErr('Geração incompleta. Ainda faltam: ' + missing.join(', '));
      return false;
    }
  }
  try {
    const result = LayerEffects.insert(draftScenes, scene, duration);
    draftScenes = result.scenes; selectedSceneIdx = result.index; scenesDirty = true;
    leftMode = 'inspector'; activeTab = 'scenes'; renderDetail();
    showToast(end < start + length - 0.001 ? 'Efeito inserido; duração reduzida no fim do vídeo. Salve para atualizar.' : 'Efeito inserido no rascunho. Salve para atualizar.');
    return true;
  } catch (err) { reportErr(err.message); return false; }
}
function handleLayerCommand(raw) {
  const m = raw.match(/\b(live[ -]cursor|clone[ -]row|orbit[ -]ring|code[ -]body)\b/i);
  if (!m) return false;
  const type = m[1].toLowerCase().replace(/ /g, '-');
  const q = LayerEffects.normalize(raw);
  let start = playheadSec, length = 1.5;
  const range = raw.match(/(?:de|entre)\s+(\d+(?:[.,]\d+)?)\s*s?\s+(?:a|at[eé]|e)\s+(\d+(?:[.,]\d+)?)/i);
  const first = raw.match(/primeiros?\s+(\d+(?:[.,]\d+)?)/i);
  const word = raw.match(/(?:quando (?:eu )?fal[oa]|palavra)\s+["“']?([\p{L}\p{N}-]+)["”']?/iu);
  if (range) { start = Number(range[1].replace(',', '.')); length = Number(range[2].replace(',', '.')) - start; }
  else if (first) { start = 0; length = Number(first[1].replace(',', '.'));  }
  else if (word) {
    const hits = LayerEffects.occurrences(draftCaptions, word[1]);
    if (!hits.length) { showToast('Palavra não encontrada com tempos válidos.'); return true; }
    let hit = hits[0];
    if (hits.length > 1) {
      const choice = prompt('Palavra repetida. Escolha a ocorrência pelo número:\n' + hits.map((h,i) => (i+1) + ': ' + h.start.toFixed(2) + 's').join('\n'));
      if (choice === null) return true;
      hit = hits[Number(choice)-1];
      if (!hit) { showToast('Ocorrência inválida.'); return true; }
    }
    start = hit.start; length = hit.end - hit.start;
  }
  insertLayerEffectAt(start, type, length);
  return true;
}

function addPunchInAtPlayhead() {
  const at = Number(playheadSec.toFixed(2));
  draftPunchIns.push({ at, scale: 1.08, hold: 1.2 });
  draftPunchIns.sort((a, b) => Number(a.at) - Number(b.at));
  scenesDirty = true;
  renderDetail();
  showToast('Zoom adicionado em ' + at + 's.');
}

function splitSceneAtPlayhead() {
  if (!draftScenes.length) return;
  const t = Number(playheadSec.toFixed(2));
  const idx = draftScenes.findIndex((s) => t >= Number(s.start) + 0.4 && t <= Number(s.end) - 0.4);
  if (idx < 0) {
    showToast('Posicione o cursor a pelo menos 0,4s das bordas de uma cena para dividir.');
    return;
  }
  const orig = draftScenes[idx];
  const first = { ...orig, end: t };
  const second = { ...JSON.parse(JSON.stringify(orig)), start: t };
  draftScenes.splice(idx, 1, first, second);
  scenesDirty = true;
  selectedSceneIdx = idx + 1;
  renderDetail();
  showToast('Cena ' + (idx + 1) + ' dividida em ' + t + 's. Salve para aplicar.');
}

window.addEventListener('keydown', (ev) => {
  if (appView !== 'editor') return;
  if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 's') {
    if (!currentSlug || !scenesDirty) return;
    ev.preventDefault();
    saveScenesNow();
    return;
  }
  const tag = (ev.target && ev.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || ev.target?.isContentEditable) return;
  if (!currentSlug) return;
  if (ev.code === 'Space') { ev.preventDefault(); toggleNlePlay(); }
  else if (ev.code === 'ArrowLeft') { ev.preventDefault(); seekTo(Math.max(0, playheadSec - 0.25), true); }
  else if (ev.code === 'ArrowRight') { ev.preventDefault(); seekTo(Math.min(getTimelineDuration(), playheadSec + 0.25), true); }
  else if (ev.key === 's' || ev.key === 'S') { ev.preventDefault(); splitSceneAtPlayhead(); }
});

/* ==================== CHAT IA & API ==================== */

function setLeftMode(m) { leftMode = m; renderDetail(); }
function setAiProvider(val) { selectedAiProvider = String(val || ''); }
function getChatThread(slug) {
  if (!chatBySlug[slug]) chatBySlug[slug] = [];
  return chatBySlug[slug];
}

async function runQuickCommand(presetText) {
  const input = document.getElementById('nleCmdInput');
  const raw = (presetText ?? input?.value ?? '').trim();
  if (!raw || !currentSlug || busy) return;
  if (!presetText && input) input.value = '';

  if (handleLayerCommand(raw)) return;
  if (scenesDirty || captionsDirty || currentDetail?.syncState?.hasEdits) { showToast('Salve as alterações pendentes e sincronize o Studio antes de usar este comando.'); return; }

  if (/sob medida|anima[cç][aã]o (personalizada|pr[oó]pria|exclusiva)|cena (com|em|por) c[oó]digo/i.test(raw)) {
    const idx = Math.max(0, draftScenes.findIndex((sc) => playheadSec >= Number(sc.start) && playheadSec < Number(sc.end)));
    const cur = draftScenes[idx];
    if (cur) {
      if (cur.type !== 'codigo') { draftScenes[idx] = makeDefaultScene('codigo', Number(cur.start), Number(cur.end)); scenesDirty = true; }
      selectedSceneIdx = idx; activeTab = 'scenes'; leftMode = 'inspector';
      const pedido = raw.replace(/^.*?(sob medida|c[oó]digo|personalizada|pr[oó]pria|exclusiva)[:,]?\s*/i, '').trim();
      codeLab.key = ''; renderDetail();
      if (pedido.length > 8) { codeLab.pedido = pedido; renderDetail(); }
      showToast('Cena ' + (idx + 1) + ' virou Sob medida. Escolha uma receita e clique em Criar com IA.');
      return;
    }
  }
  const thread = getChatThread(currentSlug);
  thread.push({ role: 'user', text: raw });
  thread.push({ role: 'ai', pending: true, text: 'Interpretando pedido e atualizando composição...' });
  leftMode = 'chat';
  renderDetail();

  setBusy(true, 'IA interpretando comando...');
  try {
    const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/ai-command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: raw, playheadSec, selectedSceneIdx, providerId: selectedAiProvider })
    });
    setBusy(false);
    thread.pop();
    if (!res.ok) {
      const errMsg = res.error || 'Falha desconhecida.';
      thread.push({ role: 'ai', provider: 'Erro', text: 'Não consegui aplicar: ' + errMsg });
      logText = 'Erro no comando IA: ' + errMsg;
      showToast('Erro ao processar comando.');
      renderDetail();
      return;
    }
    if (typeof res.selectSceneIdx === 'number') selectedSceneIdx = res.selectSceneIdx;
    const prov = res.providerLabel || (res.mode === 'local' ? 'Modo Local' : 'IA');
    thread.push({
      role: 'ai',
      provider: prov,
      text: res.summary,
      updatedScenes: Boolean(res.updatedScenes),
      updatedKeywords: Boolean(res.updatedKeywords),
      pendingActions: res.pendingActions || []
    });
    logText = '[' + prov + '] ' + res.summary;
    showToast(res.summary);
    await refreshAll();
    if (Array.isArray(res.pendingActions) && res.pendingActions.length) {
      await runAction(res.pendingActions[0]);
    }
  } catch (err) {
    setBusy(false);
    if (thread.length && thread[thread.length - 1].pending) thread.pop();
    thread.push({ role: 'ai', provider: 'Erro', text: 'Erro de comunicação: ' + err.message });
    logText = 'Erro no comando IA: ' + err.message;
    showToast('Erro de comunicação com a IA.');
    renderDetail();
  }
}

async function api(url, opts) {
  const r = await fetch(url, opts);
  return r.json();
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.remove('show'), 3600);
}

function setBusy(isBusy, label = '') {
  busy = isBusy;
  const pill = document.getElementById('runningPill');
  pill.style.display = isBusy ? 'inline-flex' : 'none';
  if (label) document.getElementById('runningText').textContent = label;
  document.querySelectorAll('section.detail button, section.detail select').forEach((el) => { el.disabled = isBusy; });
}

/* ==================== DIALOGS ==================== */

async function openNewModal(initialMode = 'recording') {
  newSelectedFile = null;
  setNewMode(initialMode);
  const lbl = document.getElementById('newFileLabel');
  if (lbl) lbl.textContent = 'Arraste sua gravação aqui ou clique para escolher';
  const sel = document.getElementById('newBrand');
  sel.innerHTML = brands.map((b) => `<option value="${escHtml(b.id)}">${escHtml(b.name)}</option>`).join('');
  const dlg = document.getElementById('newModal');
  if (dlg && !dlg.open) dlg.showModal();
  try {
    editorialData = await api('/api/editorial');
    renderRadarPicker();
  } catch {}
}

function setNewMode(mode) {
  newCreateMode = mode;
  const tabs = [
    ['nmTabRec', 'recording'],
    ['nmTabScript', 'script'],
    ['nmTabRadar', 'radar']
  ];
  tabs.forEach(([id, key]) => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.toggle('active', mode === key);
      el.setAttribute('aria-selected', String(mode === key));
    }
  });
  document.getElementById('nmPaneRec').style.display = mode === 'recording' ? 'flex' : 'none';
  document.getElementById('nmPaneScript').style.display = mode === 'script' ? 'flex' : 'none';
  document.getElementById('nmPaneRadar').style.display = mode === 'radar' ? 'flex' : 'none';
}

function renderRadarPicker() {
  const el = document.getElementById('radarPickList');
  if (!el) return;
  const rows = [
    ...(editorialData.scripts || []).map((s) => ({ tag: 'Roteiro', title: s.title, sub: s.preview, text: s.text })),
    ...(editorialData.radarItems || []).map((r) => ({ tag: 'Radar', title: r.title, sub: r.radar + (r.category ? ' · ' + r.category : ''), text: r.script }))
  ];
  if (!rows.length) { el.innerHTML = '<div class="empty" style="padding:14px">Nenhuma pauta ou roteiro salvo em editorial/.</div>'; return; }
  el.innerHTML = rows.map((row, idx) => `
    <div class="ed-row" style="justify-content:space-between;cursor:pointer" onclick="pickEditorialSource(${idx})">
      <div style="overflow:hidden;min-width:0">
        <div style="font-size:12.5px;font-weight:600;color:var(--fg)">[${row.tag}] ${escHtml(row.title)}</div>
        <div style="font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(row.sub)}</div>
      </div>
      <button type="button" class="sm">Usar</button>
    </div>`).join('');
  window.__editorialRows = rows;
}

function pickEditorialSource(idx) {
  const row = (window.__editorialRows || [])[idx];
  if (!row) return;
  document.getElementById('newScriptText').value = row.text || '';
  const slugEl = document.getElementById('newSlug');
  if (!slugEl.value.trim()) slugEl.value = slugifyLocal(row.title);
  setNewMode('script');
  showToast('Roteiro preenchido. Escolha o modo e clique em Criar projeto.');
}

function pickNewFile(file) {
  if (!file) return;
  newSelectedFile = file;
  document.getElementById('newFileLabel').textContent = 'Selecionado: ' + file.name + ' (' + (file.size / (1024 * 1024)).toFixed(1) + ' MB)';
  const slugEl = document.getElementById('newSlug');
  if (!slugEl.value.trim()) slugEl.value = slugifyLocal(file.name.replace(/\.[^.]+$/, ''));
}

function handleNewFileDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('dragover');
  if (e.dataTransfer?.files?.[0]) pickNewFile(e.dataTransfer.files[0]);
}

function openDoctorModal() {
  if (!doctorData) return;
  const body = document.getElementById('doctorBody');
  const groups = {};
  doctorData.checks.forEach((c) => { (groups[c.group] = groups[c.group] || []).push(c); });
  body.innerHTML = Object.entries(groups).map(([g, items]) => `
    <div style="border-top:1px solid var(--line);padding-top:10px">
      <div style="font-size:12px;font-weight:600;color:var(--accent);margin-bottom:6px">${escHtml(g)}</div>
      ${items.map((i) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 0">
        <span><b>${escHtml(i.name)}</b> <span style="color:var(--muted)">${escHtml(i.detail)}</span></span>
        <span class="pill ${i.status === 'ok' ? 'ok' : i.status === 'erro' ? 'err' : i.status === 'aviso' ? 'warn' : ''}">${escHtml(i.status)}</span>
      </div>`).join('')}
    </div>`).join('');
  const dlg = document.getElementById('doctorModal');
  if (dlg && !dlg.open) dlg.showModal();
}

function closeModal(id) {
  const dlg = document.getElementById(id);
  if (dlg && dlg.open) dlg.close();
}

let brandEditingId = null;
let brandLogoFile = '';
let brandAudience = '';
let brandTone = '';

function populateBrandAiSelect() {
  const sel = document.getElementById('bkAiProvider');
  if (!sel) return;
  const provs = capabilities?.aiProviders || [];
  if (provs.length) {
    sel.innerHTML = provs.map((p) => `<option value="${escHtml(p.id)}">${escHtml(p.label)}</option>`).join('') +
      '<option value="local">Análise local</option>';
  } else {
    sel.innerHTML = '<option value="local">Análise local</option>';
  }
}

function updateBrandLogoPreview(src) {
  const thumb = document.getElementById('bkLogoThumb');
  const prevLogo = document.getElementById('bkPreviewLogo');
  const clean = String(src || '').trim();
  if (thumb) {
    thumb.innerHTML = clean
      ? `<img src="${escHtml(clean)}" alt="Logo da marca" onerror="this.remove()">`
      : '<span style="font-size:10px;color:var(--muted)">Logo</span>';
  }
  if (prevLogo) {
    if (clean) {
      prevLogo.src = clean;
      prevLogo.style.display = 'block';
    } else {
      prevLogo.removeAttribute('src');
      prevLogo.style.display = 'none';
    }
  }
}

function openBrandModal(brandId = '') {
  const existing = brandId ? brands.find((b) => b.id === brandId) : null;
  brandEditingId = existing ? existing.id : null;
  brandLogoFile = existing?.logoFile || '';
  brandAudience = existing?.audience || '';
  brandTone = existing?.tone || '';
  populateBrandAiSelect();
  document.getElementById('brandModalTitle').textContent = existing ? 'Editar Brand Kit: ' + existing.name : 'Criar Brand Kit';
  document.getElementById('bkSiteUrl').value = existing?.siteUrl || '';
  document.getElementById('bkAiStatus').textContent = 'Cole a URL para extrair logo, cores e o que o site faz.';
  const idEl = document.getElementById('bkId');
  idEl.value = existing ? existing.id : '';
  idEl.readOnly = Boolean(existing);
  document.getElementById('bkName').value = existing ? existing.name : '';
  const badgeEl = document.getElementById('bkBadge');
  badgeEl.value = existing ? existing.badge : '';
  badgeEl.placeholder = 'ex.: MINHA MARCA';
  document.getElementById('bkSeries').value = existing ? existing.series : '';
  document.getElementById('bkDesc').value = existing ? existing.description : '';
  document.getElementById('bkLogoUrl').value = existing?.logoUrl || '';
  document.getElementById('bkSummary').value = existing?.businessSummary || '';
  document.getElementById('bkKeywords').value = Array.isArray(existing?.keywords) ? existing.keywords.join(', ') : '';
  const logoSrc = existing?.logoFile
    ? '/api/brands/logos/' + encodeURIComponent(existing.logoFile.split('/').pop())
    : (existing?.logoUrl || '');
  updateBrandLogoPreview(logoSrc);
  syncBrandColor('bkBg', existing?.theme?.background || '#0d1117');
  syncBrandColor('bkFg', existing?.theme?.foreground || '#eef3f8');
  syncBrandColor('bkAcc', existing?.theme?.accent || '#38bdf8');
  syncBrandColor('bkSec', existing?.theme?.secondary || '#64748b');
  document.getElementById('bkAudio').value = existing?.audioPreset || 'editorial';
  document.getElementById('bkCapVar').value = existing?.captionStyle?.variant || 'clean';
  document.getElementById('bkCapSize').value = existing?.captionStyle?.fontSize || 50;
  document.getElementById('bkCapWords').value = existing?.captionStyle?.maxWords || 3;
  document.getElementById('bkCapUpper').checked = Boolean(existing?.captionStyle?.uppercase);
  updateBrandPreview();
  const dlg = document.getElementById('brandModal');
  if (dlg && !dlg.open) dlg.showModal();
}

async function analyzeBrandFromSite() {
  const url = document.getElementById('bkSiteUrl').value.trim();
  const providerId = document.getElementById('bkAiProvider').value;
  const statusEl = document.getElementById('bkAiStatus');
  const btn = document.getElementById('bkAiBtn');
  if (!url) {
    showToast('Cole o link do site primeiro.');
    return;
  }
  btn.disabled = true;
  btn.textContent = 'Analisando...';
  statusEl.textContent = 'Lendo site e gerando Brand Kit com sua IA...';
  try {
    const res = await api('/api/brands/from-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, providerId })
    });
    if (!res.ok || !res.brand) {
      statusEl.textContent = res.error || 'Falha ao analisar site.';
      showToast('Erro: ' + (res.error || 'não foi possível analisar o site'));
      return;
    }
    const b = res.brand;
    if (!brandEditingId) document.getElementById('bkId').value = b.id || '';
    document.getElementById('bkName').value = b.name || '';
    document.getElementById('bkBadge').value = b.badge || '';
    document.getElementById('bkSeries').value = b.series || '';
    document.getElementById('bkDesc').value = b.description || '';
    document.getElementById('bkSummary').value = b.businessSummary || '';
    document.getElementById('bkKeywords').value = Array.isArray(b.keywords) ? b.keywords.join(', ') : '';
    document.getElementById('bkLogoUrl').value = b.logoUrl || '';
    brandLogoFile = b.logoFile || '';
    brandAudience = b.audience || '';
    brandTone = b.tone || '';
    updateBrandLogoPreview(res.logoPreviewUrl || b.logoUrl || '');
    syncBrandColor('bkBg', b.theme?.background || '#0d1117');
    syncBrandColor('bkFg', b.theme?.foreground || '#eef3f8');
    syncBrandColor('bkAcc', b.theme?.accent || '#38bdf8');
    syncBrandColor('bkSec', b.theme?.secondary || '#64748b');
    if (b.audioPreset) document.getElementById('bkAudio').value = b.audioPreset;
    if (b.captionStyle) {
      document.getElementById('bkCapVar').value = b.captionStyle.variant || 'clean';
      document.getElementById('bkCapSize').value = b.captionStyle.fontSize || 50;
      document.getElementById('bkCapWords').value = b.captionStyle.maxWords || 3;
      document.getElementById('bkCapUpper').checked = Boolean(b.captionStyle.uppercase);
    }
    updateBrandPreview();
    statusEl.textContent = 'Gerado via ' + (res.provider?.label || 'IA') + '. Revise e clique em Salvar Brand Kit.';
    showToast('Brand Kit preenchido a partir do site!');
  } catch (err) {
    statusEl.textContent = 'Erro ao conectar com o servidor.';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Analisar site';
  }
}

function onBrandNameInput(val) {
  if (!brandEditingId) {
    document.getElementById('bkId').value = slugifyLocal(val);
    if (!document.getElementById('bkBadge').value.trim()) {
      document.getElementById('bkBadge').placeholder = (val || 'MARCA').toUpperCase();
    }
  }
  updateBrandPreview();
}

function syncBrandColor(prefix, val, fromHex = false) {
  const clean = String(val || '').trim();
  const pick = document.getElementById(prefix + 'Pick');
  const hex = document.getElementById(prefix + 'Hex');
  const isHex = /^#[0-9a-f]{6}$/i.test(clean);
  if (!fromHex && hex) hex.value = clean;
  if (isHex && pick) pick.value = clean.toLowerCase();
  updateBrandPreview();
}

function updateBrandPreview() {
  const bg = document.getElementById('bkBgHex').value || '#0d1117';
  const fg = document.getElementById('bkFgHex').value || '#eef3f8';
  const acc = document.getElementById('bkAccHex').value || '#38bdf8';
  const sec = document.getElementById('bkSecHex').value || '#64748b';
  const badge = document.getElementById('bkBadge').value.trim() || document.getElementById('bkName').value.trim() || 'MARCA';
  const series = document.getElementById('bkSeries').value.trim() || 'SÉRIE';
  const capVar = document.getElementById('bkCapVar').value;
  const upper = document.getElementById('bkCapUpper').checked;

  const card = document.getElementById('bkPreviewCard');
  const top = document.getElementById('bkPreviewTop');
  const badgeEl = document.getElementById('bkPreviewBadge');
  const seriesEl = document.getElementById('bkPreviewSeries');
  const accEl = document.getElementById('bkPreviewAccent');
  const capEl = document.getElementById('bkPreviewCap');

  if (card) card.style.background = bg;
  if (top) { top.style.background = bg; top.style.color = fg; }
  if (badgeEl) {
    badgeEl.textContent = badge.toUpperCase();
    badgeEl.style.background = acc;
    badgeEl.style.color = bg;
  }
  if (seriesEl) {
    seriesEl.textContent = series.toUpperCase();
    seriesEl.style.color = sec;
  }
  if (accEl) accEl.style.color = acc;
  if (capEl) {
    capEl.textContent = upper ? 'LEGENDA EM DESTAQUE' : 'Legenda em destaque';
    if (capVar === 'boxed') {
      capEl.style.background = acc;
      capEl.style.color = bg;
    } else {
      capEl.style.background = 'rgba(0,0,0,0.55)';
      capEl.style.color = fg;
    }
  }
}

async function saveBrandFromModal() {
  const name = document.getElementById('bkName').value.trim();
  const id = (brandEditingId || document.getElementById('bkId').value.trim() || slugifyLocal(name)).toLowerCase();
  if (!id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    showToast('Informe um identificador válido (minúsculas, números e hífens).');
    return;
  }
  const payload = {
    id,
    name: name || id,
    description: document.getElementById('bkDesc').value.trim(),
    badge: document.getElementById('bkBadge').value.trim() || (name || id).toUpperCase(),
    series: document.getElementById('bkSeries').value.trim(),
    audioPreset: document.getElementById('bkAudio').value,
    siteUrl: document.getElementById('bkSiteUrl').value.trim(),
    logoFile: brandLogoFile || '',
    logoUrl: document.getElementById('bkLogoUrl').value.trim(),
    businessSummary: document.getElementById('bkSummary').value.trim(),
    audience: brandAudience || '',
    tone: brandTone || '',
    keywords: document.getElementById('bkKeywords').value.split(',').map((k) => k.trim()).filter(Boolean),
    theme: {
      background: document.getElementById('bkBgHex').value.trim(),
      foreground: document.getElementById('bkFgHex').value.trim(),
      accent: document.getElementById('bkAccHex').value.trim(),
      secondary: document.getElementById('bkSecHex').value.trim()
    },
    captionStyle: {
      variant: document.getElementById('bkCapVar').value,
      maxWords: Number(document.getElementById('bkCapWords').value || 3),
      maxChars: 22,
      fontSize: Number(document.getElementById('bkCapSize').value || 50),
      uppercase: document.getElementById('bkCapUpper').checked
    }
  };
  const res = await api('/api/brands', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    showToast('Erro: ' + (res.error || 'não foi possível salvar o Brand Kit'));
    return;
  }
  brands = res.brands || brands;
  cloneState.brand = res.brand.id;
  const newSel = document.getElementById('newBrand');
  if (newSel) {
    newSel.innerHTML = brands.map((b) => `<option value="${escHtml(b.id)}">${escHtml(b.name)}</option>`).join('');
    newSel.value = res.brand.id;
  }
  closeModal('brandModal');
  renderFilters();
  renderActiveView();
  showToast('Brand Kit "' + res.brand.name + '" salvo.');
}

async function submitNewProject() {
  const slug = slugifyLocal(document.getElementById('newSlug').value.trim());
  const brand = document.getElementById('newBrand').value;
  if (!document.getElementById('newSlug').value.trim()) { showToast('Informe um nome para o projeto.'); return; }

  if (newCreateMode === 'script') {
    const scriptText = document.getElementById('newScriptText').value.trim();
    const mode = document.getElementById('newScriptMode').value;
    const voice = document.getElementById('newVoice').value;
    if (!scriptText) { showToast('Escreva ou cole um roteiro.'); return; }
    closeModal('newModal');
    setBusy(true, 'Gerando ' + slug + '...');
    consoleOpen = true;
    const res = await api('/api/new-script', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, scriptText, brand, mode, voice })
    });
    logText = res.ok ? 'Projeto criado (' + (res.sceneCount || '?') + ' cenas, ' + (res.duration || '?') + 's).' : ('Erro: ' + (res.error || 'falha'));
    setBusy(false);
    if (res.ok) {
      currentSlug = slug;
      appView = 'editor';
      showToast('Projeto ' + slug + ' gerado a partir do roteiro.');
      await refreshAll();
    } else {
      showToast('Erro: ' + (res.error || 'falha ao gerar'));
      renderActiveView();
    }
    return;
  }

  const source = document.getElementById('newSource').value.trim();
  if (!source && !newSelectedFile) { showToast('Selecione ou informe o arquivo da gravação.'); return; }
  closeModal('newModal');
  setBusy(true, (newSelectedFile ? 'Enviando e importando ' : 'Importando ') + slug + '...');
  consoleOpen = true;
  let res;
  if (newSelectedFile) {
    const r = await fetch('/api/new-upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Slug': encodeURIComponent(slug),
        'X-Brand': encodeURIComponent(brand),
        'X-Filename': encodeURIComponent(newSelectedFile.name)
      },
      body: newSelectedFile
    });
    res = await r.json();
  } else {
    res = await api('/api/new', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, source, brand })
    });
  }
  logText = (res.stdout || '') + (res.stderr ? '\n[stderr]\n' + res.stderr : '') || (res.error || 'Concluído.');
  setBusy(false);
  if (res.ok) {
    currentSlug = slug;
    appView = 'editor';
    showToast('Projeto ' + slug + ' importado e enquadrado.');
    await refreshAll();
  } else {
    showToast('Erro ao criar projeto: ' + (res.error || 'veja o console'));
    renderActiveView();
  }
}

/* ==================== SIDEBAR & DATA LOADING ==================== */

async function loadDoctor() {
  doctorData = await api('/api/doctor');
  const el = document.getElementById('doctorBadge');
  if (!el) return;
  el.className = 'pill clickable ' + (doctorData.ok ? 'ok' : 'err');
  el.innerHTML = `<span class="status-dot ${doctorData.ok ? 'ok' : 'err'}"></span> ` +
    (doctorData.ok ? 'Ambiente pronto' : doctorData.errors + ' ajuste(s)');
}

async function refreshStudioStatus() {
  try {
    const st = await api('/api/studio-status');
    studioUp = Boolean(st.running);
  } catch {
    studioUp = false;
  }
}

async function refreshAll() {
  const preserveSlug = currentSlug;
  const pending = { scenes: scenesDirty ? structuredClone(draftScenes) : null, punches: scenesDirty ? structuredClone(draftPunchIns) : null, captions: captionsDirty ? structuredClone(draftCaptions) : null, style: captionsDirty ? structuredClone(draftCapStyle) : null, selected: selectedSceneIdx };
  [projects, brands, sharedLibrary, capabilities] = await Promise.all([
    api('/api/projects'),
    api('/api/brands'),
    api('/api/library'),
    api('/api/capabilities').catch(() => ({}))
  ]);
  await refreshStudioStatus();
  loadReferenceLibrary({ silent: true });
  if (brands.length && !brands.some((b) => b.id === cloneState.brand)) cloneState.brand = brands[0].id;
  renderFilters();
  renderSidebar();
  if (!currentSlug && projects.length) currentSlug = projects[0].slug;
  if (appView === 'editor' && currentSlug) {
    await selectProject(currentSlug, true);
    if (currentSlug === preserveSlug) {
      if (pending.scenes) { draftScenes = pending.scenes; draftPunchIns = pending.punches; scenesDirty = true; selectedSceneIdx = pending.selected; }
      if (pending.captions) { draftCaptions = pending.captions; draftCapStyle = pending.style; captionsDirty = true; }
      if (pending.scenes || pending.captions) renderDetail();
    }
  } else {
    renderActiveView();
  }
}

function toggleSidebar() {
  document.getElementById('mainLayout')?.classList.toggle('sidebar-collapsed');
}
function setBrandFilter(val) { activeBrandFilter = val || 'all'; renderFilters(); renderSidebar(); }
function setGroupBy(val) { sidebarGroupBy = val || 'category'; renderSidebar(); }
function setFilter(f) { activeFilter = f; renderFilters(); renderSidebar(); }

function renderFilters() {
  const brandSel = document.getElementById('brandFilterSel');
  if (brandSel) {
    const brandCounts = new Map();
    for (const p of projects) brandCounts.set(p.brand, (brandCounts.get(p.brand) || 0) + 1);
    const knownIds = new Set(brands.map((b) => b.id));
    const extraBrands = [...brandCounts.keys()].filter((id) => !knownIds.has(id)).map((id) => ({ id, name: id }));
    const allBrands = [...brands, ...extraBrands];
    brandSel.innerHTML = `<option value="all">Marcas (${projects.length})</option>` +
      allBrands.map((b) => `<option value="${escHtml(b.id)}" ${activeBrandFilter === b.id ? 'selected' : ''}>${escHtml(b.id)} (${brandCounts.get(b.id) || 0})</option>`).join('');
  }
  const grpSel = document.getElementById('groupBySel');
  if (grpSel) grpSel.value = sidebarGroupBy;
  const chips = [
    { id: 'all', label: 'Todos' },
    { id: 'mp4', label: 'MP4' },
    { id: 'warn', label: 'Atenção' },
    { id: 'pending', label: 'Sync' }
  ];
  document.getElementById('filterChips').innerHTML = chips.map((c) =>
    `<button type="button" class="sb-seg-btn ${activeFilter === c.id ? 'active' : ''}" onclick="setFilter('${c.id}')">${c.label}</button>`
  ).join('');
}

function classifyProjectGroup(p) {
  const slug = String(p.slug || '').toLowerCase();
  if (slug.startsWith('demo-') || slug.startsWith('teste-')) return 'demos';
  if (slug.startsWith('rea-') || Number(p.sceneCount || 0) === 0) return 'drafts';
  return 'production';
}

function renderProjectItem(p, showBrand) {
  const dotCls = p.qaPass === true ? 'ok' : p.qaPass === false ? 'warn' : '';
  const metaParts = [p.duration.toFixed(1) + 's', p.sceneCount + 'c'];
  if (showBrand && p.brand) metaParts.push(p.brand);
  return `
    <div class="proj-card ${appView === 'editor' && p.slug === currentSlug ? 'active' : ''}" onclick="openProjectInEditor('${escHtml(p.slug)}')">
      <div class="proj-title">
        <span class="proj-dot ${dotCls}"></span>
        <span class="proj-name" title="${escHtml(p.slug)}">${escHtml(p.slug)}</span>
        <button type="button" class="proj-del-btn" title="Excluir projeto ${escHtml(p.slug)}" aria-label="Excluir projeto ${escHtml(p.slug)}" onclick="deleteProject('${escHtml(p.slug)}', event)">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
        </button>
      </div>
      <div class="proj-meta">
        <span class="proj-meta-left">${escHtml(metaParts.join(' · '))}</span>
        <span class="proj-badges">
          ${p.exportsCount ? '<span class="micro-tag mp4">MP4</span>' : ''}
          ${p.studioPendingEdits ? '<span class="micro-tag sync">Sync</span>' : ''}
        </span>
      </div>
    </div>`;
}

async function deleteProject(slug, ev) {
  if (ev) { ev.stopPropagation(); ev.preventDefault(); }
  if (!slug || busy) return;
  const ok = window.confirm('Apagar o projeto "' + slug + '" permanentemente?\n\nIsso remove toda a pasta videos/' + slug + ' e não pode ser desfeita.');
  if (!ok) return;
  try {
    const res = await api('/api/project/' + encodeURIComponent(slug), { method: 'DELETE' });
    if (!res.ok) {
      showToast('Erro ao apagar: ' + (res.error || 'falha'));
      return;
    }
    if (currentSlug === slug) {
      currentSlug = null;
      currentDetail = null;
      selectedExport = null;
    }
    showToast('Projeto "' + slug + '" excluído.');
    await refreshAll();
  } catch (err) {
    showToast('Erro ao apagar: ' + (err?.message || 'falha'));
  }
}

function renderSidebar() {
  const q = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
  const filtered = projects.filter((p) => {
    if (q && !p.slug.toLowerCase().includes(q) && !p.brand.toLowerCase().includes(q)) return false;
    if (activeBrandFilter !== 'all' && p.brand !== activeBrandFilter) return false;
    if (activeFilter === 'pending') return p.studioPendingEdits;
    if (activeFilter === 'warn') return p.qaPass === false;
    if (activeFilter === 'mp4') return Number(p.exportsCount || 0) > 0;
    return true;
  });
  const el = document.getElementById('projectList');
  if (!filtered.length) { el.innerHTML = '<div class="empty" style="padding:18px 10px">Nenhum projeto neste filtro.</div>'; return; }

  const showBrand = activeBrandFilter === 'all' && sidebarGroupBy !== 'brand';
  if (sidebarGroupBy === 'flat') {
    el.innerHTML = filtered.map((p) => renderProjectItem(p, showBrand)).join('');
    return;
  }

  let groups = [];
  if (sidebarGroupBy === 'brand') {
    const byBrand = new Map();
    for (const p of filtered) {
      const k = p.brand || 'sem-marca';
      if (!byBrand.has(k)) byBrand.set(k, []);
      byBrand.get(k).push(p);
    }
    groups = [...byBrand.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .map(([k, items]) => ({ id: 'b:' + k, title: k, items, openByDefault: true }));
  } else {
    const prod = filtered.filter((p) => classifyProjectGroup(p) === 'production');
    const drafts = filtered.filter((p) => classifyProjectGroup(p) === 'drafts');
    const demos = filtered.filter((p) => classifyProjectGroup(p) === 'demos');
    groups = [
      { id: 'production', title: 'Em produção', items: prod, openByDefault: true },
      { id: 'drafts', title: 'Referências e rascunhos', items: drafts, openByDefault: Boolean(q) || drafts.some((p) => p.slug === currentSlug) },
      { id: 'demos', title: 'Demos e testes', items: demos, openByDefault: Boolean(q) || demos.some((p) => p.slug === currentSlug) }
    ].filter((g) => g.items.length > 0);
  }

  el.innerHTML = groups.map((g) => `
    <details class="proj-group" ${g.openByDefault ? 'open' : ''}>
      <summary>
        <span>${escHtml(g.title)}</span>
        <span class="proj-group-cnt">${g.items.length}</span>
      </summary>
      <div class="proj-group-items">${g.items.map((p) => renderProjectItem(p, showBrand)).join('')}</div>
    </details>`).join('');
}

async function selectProject(slug, keepView = false) {
  currentSlug = slug;
  selectedExport = null;
  if (!keepView) appView = 'editor';
  renderSidebar();
  currentDetail = await api('/api/project/' + encodeURIComponent(slug));
  const mp4s = (currentDetail?.exports || []).filter((f) => f.endsWith('.mp4'));
  selectedExport = mp4s[0] || null;
  draftScenes = JSON.parse(JSON.stringify(currentDetail?.video?.scenes || []));
  draftPunchIns = JSON.parse(JSON.stringify(currentDetail?.video?.punchIns || []));
  selectedSceneIdx = Math.min(selectedSceneIdx, Math.max(0, draftScenes.length - 1));
  scenesDirty = false;
  draftCaptions = JSON.parse(JSON.stringify(currentDetail?.captions || []));
  draftCapStyle = JSON.parse(JSON.stringify(currentDetail?.video?.captionStyle || { variant: 'boxed', maxWords: 3, maxChars: 24, fontSize: 48, uppercase: false, keywords: [] }));
  captionsDirty = false;
  renderActiveView();
}

async function runAction(action, extra = {}) {
  if (!currentSlug || busy) return;
  if (action === 'approve-plan') {
    const res = await api('/api/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: currentSlug, action })
    });
    logText = res.stdout || 'Plano aprovado.';
    showToast('Plano marcado como aprovado.');
    await refreshAll();
    return;
  }

  setBusy(true, action + ' em ' + currentSlug + '...');
  consoleOpen = true;
  jobProgress = 8;
  logText = '[' + action + '] iniciando em ' + currentSlug + '...\n';
  renderDetail();

  const jobRes = await api('/api/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug: currentSlug, action, ...extra })
  });
  if (!jobRes.ok || !jobRes.jobId) {
    setBusy(false);
    logText += 'Erro ao iniciar tarefa: ' + (jobRes.error || 'falha');
    showToast('Erro ao iniciar "' + action + '".');
    renderDetail();
    return;
  }

  return await new Promise((resolve) => {
    const es = new EventSource('/api/jobs/' + encodeURIComponent(jobRes.jobId) + '/stream');
    es.addEventListener('log', (ev) => {
      const data = JSON.parse(ev.data);
      logText += data.text;
      if (typeof data.progress === 'number') jobProgress = data.progress;
      const cEl = document.getElementById('consoleOut');
      if (cEl) { cEl.textContent = logText; cEl.scrollTop = cEl.scrollHeight; }
      const pEl = document.getElementById('jobProgFill');
      if (pEl) pEl.style.width = jobProgress + '%';
    });
    es.addEventListener('progress', (ev) => {
      const data = JSON.parse(ev.data);
      jobProgress = data.progress;
      const pEl = document.getElementById('jobProgFill');
      if (pEl) pEl.style.width = jobProgress + '%';
    });
    es.addEventListener('done', async (ev) => {
      es.close();
      const data = JSON.parse(ev.data);
      jobProgress = data.ok ? 100 : jobProgress;
      setBusy(false);
      if (action === 'preview' && data.ok) playerMode = 'studio';
      showToast(data.ok ? 'Ação "' + action + '" concluída.' : 'Falha em "' + action + '" (veja o console).');
      await refreshAll();
      resolve(Boolean(data.ok));
    });
    es.onerror = () => { es.close(); setBusy(false); resolve(false); };
  });
}

/* ==================== INSPECTOR & SCENE EDITOR ==================== */

function setTab(t) { leftMode = 'inspector'; activeTab = t; renderDetail(); }
function pickExport(f) { selectedExport = f; renderDetail(); }
let dismissedStageHintSlug = null;
async function openLiveStudio() {
  playerMode = 'studio';
  await refreshStudioStatus();
  renderDetail();
  if (!studioUp) {
    runAction('preview');
  }
}
function dismissStageHint(slug) {
  dismissedStageHintSlug = slug;
  renderDetail();
}
function selectScene(i) {
  selectedSceneIdx = i;
  activeTab = 'scenes';
  const sc = draftScenes[i];
  if (sc && sc.start != null) playheadSec = Number(sc.start);
  renderDetail();
  if (sc && sc.start != null) seekTo(Number(sc.start), true);
}

const SCENE_TYPES = ['codigo','hook','statement','list','flow','swap','paths','cta','stat','chart','tree','media','person-kinetic','broll-full','pip-demo','floating-overlay','stage-3d','stage-3d-full','cutout-layer','virtual-studio-3d','live-cursor','clone-row','orbit-ring','code-body'];
const SCENE_LABELS = {
  hook:'Hook', statement:'Frase', list:'Lista', flow:'Fluxo', swap:'Troca', paths:'Caminhos',
  cta:'CTA', stat:'Número', chart:'Gráfico', tree:'Árvore', media:'Mídia',
  'person-kinetic':'Texto + Pessoa', 'broll-full':'B-Roll', 'pip-demo':'PiP Demo',
  'floating-overlay':'Cartão', 'stage-3d':'Palco 3D', 'stage-3d-full':'3D Cheio',
  'cutout-layer':'Recorte + Fundo', 'virtual-studio-3d':'Estúdio 3D', 'live-cursor':'Live cursor', 'clone-row':'Clone row', 'orbit-ring':'Orbit ring', 'code-body':'Code body', codigo:'Sob medida (IA)'
};
const CUTOUT_TYPES = new Set(['virtual-studio-3d', 'cutout-layer', 'live-cursor', 'clone-row', 'orbit-ring', 'code-body']);

function getSceneScenario(type) {
  if (type === 'virtual-studio-3d') return 'vstudio';
  if (type === 'cutout-layer' || type === 'live-cursor' || type === 'clone-row' || type === 'orbit-ring' || type === 'code-body') return 'cutout';
  if (type === 'broll-full' || type === 'stage-3d-full') return 'broll';
  if (type === 'person-kinetic' || type === 'floating-overlay') return 'fullcam';
  return 'split';
}
function changeSceneScenario(scenario) {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur) return;
  const map = { split: 'statement', fullcam: 'person-kinetic', vstudio: 'virtual-studio-3d', cutout: 'cutout-layer', broll: 'broll-full' };
  const nextType = map[scenario] || 'statement';
  if (cur.type === nextType) return;
  changeSceneType(nextType);
}
function makeDefaultScene(type, start, end) {
  const s = Number(start.toFixed(2)), e = Number(end.toFixed(2)), mid = Number(((s + e) / 2).toFixed(2));
  if (type === 'codigo') return { type, start: s, end: e, pedido: '', receita: '' };
  if (type === 'hook' || type === 'person-kinetic') return { type, start: s, end: e, eyebrow: 'DESTAQUE', lines: [{ text: 'Nova linha', at: Number((s + 0.2).toFixed(2)), accent: true }] };
  if (type === 'cta') return { type, start: s, end: e, eyebrow: 'CHAMADA', lines: [{ text: 'Próximo passo', at: Number((s + 0.2).toFixed(2)), accent: true }], button: { text: 'SAIBA MAIS', at: mid } };
  if (type === 'list') return { type, start: s, end: e, eyebrow: 'PONTOS', dimPrevious: true, items: [{ text: 'Item 1', at: Number((s + 0.2).toFixed(2)) }, { text: 'Item 2', at: mid }] };
  if (type === 'flow') return { type, start: s, end: e, eyebrow: 'ETAPAS', nodes: [{ text: 'Etapa 1', at: Number((s + 0.2).toFixed(2)) }, { text: 'Etapa 2', at: mid, accent: true }] };
  if (type === 'swap') return { type, start: s, end: e, eyebrow: 'TROCA', from: { text: 'Antes', at: Number((s + 0.2).toFixed(2)) }, to: { text: 'Depois', at: mid } };
  if (type === 'broll-full' || type === 'pip-demo' || type === 'media') return { type, start: s, end: e, src: '', label: 'Nova mídia' };
  if (type === 'stage-3d' || type === 'stage-3d-full') return { type, start: s, end: e, eyebrow: '3D', title: 'Palco em perspectiva', cameraPath: 'showcase', cards: [{ src: '', label: 'Card 1' }] };
  if (type === 'cutout-layer') return { type, start: s, end: e, eyebrow: 'CAMADAS', src: '', alphaFormat: 'packed', backLines: [{ text: 'DESTAQUE', at: 0.2, accent: true }] };
  if (type === 'virtual-studio-3d') return { type, start: s, end: e, eyebrow: 'ESTÚDIO 3D', src: 'assets/cutout-packed.mp4', alphaFormat: 'packed', dissolveAt: 0.3, dissolveDuration: 1.4, illuminateAt: 1.2, backLines: [{ text: 'CONTEÚDO 2.0', at: 1.4, accent: true }] };
  if (type === 'live-cursor') return { type, start: s, end: e, src: 'assets/cutout-packed.mp4', bgSrc: 'assets/clean-bg.png', alphaFormat: 'packed', cursorLabel: 'Dublo', dragX: 250, dragY: 0, dragScale: 1.03, returnToOrigin: true };
  if (type === 'clone-row') return { type, start: s, end: e, src: 'assets/cutout-packed.mp4', bgSrc: 'assets/clean-bg.png', alphaFormat: 'packed', pairs: 3, spreadX: 230, stepScale: 0.78, stagger: 0.14, collapseAtEnd: true };
  if (type === 'orbit-ring') return { type, start: s, end: e, src: 'assets/cutout-packed.mp4', bgSrc: 'assets/clean-bg.png', alphaFormat: 'packed', ringText: 'ORBIT RING • ORBIT RING • ', ringColor: '#f3e5ab', radiusX: 340, radiusY: 95, tiltDeg: -8, turns: 1.15 };
  if (type === 'code-body') return { type, start: s, end: e, src: 'assets/cutout-packed.mp4', alphaFormat: 'packed', codeText: 'const tl = gsap.timeline({ paused: true }); import { buildScenes } from "./scenes.mjs"; export function renderFrame(t) { return composeLayers(personMask, cleanPlate, matrixGrid); } // HyperFrames deterministic render', bgTint: '#34d399', cols: 68, rows: 96 };
  return { type, start: s, end: e, eyebrow: 'IDEIA', text: 'Novo texto da cena.', at: Number((s + 0.2).toFixed(2)) };
}
function addScene() {
  const dur = Number(currentDetail?.video?.duration || 20);
  const last = draftScenes[draftScenes.length - 1];
  const s = last ? Math.min(dur - 0.5, Number(last.end)) : 0;
  const e = Math.min(dur, s + 3);
  if (e <= s) { showToast('Não há espaço livre no final; ajuste a cena anterior.'); return; }
  draftScenes.push(makeDefaultScene('statement', s, e));
  selectedSceneIdx = draftScenes.length - 1;
  scenesDirty = true;
  renderDetail();
}
function duplicateScene() {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur) return;
  const copy = JSON.parse(JSON.stringify(cur));
  const dur = Number(currentDetail?.video?.duration || 20);
  const span = Math.max(0.5, Number(cur.end) - Number(cur.start));
  const nextStart = Number(cur.end);
  if (nextStart >= dur) { showToast('Sem tempo restante após esta cena.'); return; }
  copy.start = Number(nextStart.toFixed(2));
  copy.end = Number(Math.min(dur, nextStart + span).toFixed(2));
  draftScenes.splice(selectedSceneIdx + 1, 0, copy);
  selectedSceneIdx += 1;
  scenesDirty = true;
  renderDetail();
}
function moveScene(delta) {
  const ni = selectedSceneIdx + delta;
  if (ni < 0 || ni >= draftScenes.length) return;
  const a = draftScenes[selectedSceneIdx], b = draftScenes[ni];
  const aSpan = a.end - a.start, bSpan = b.end - b.start;
  const baseStart = Math.min(a.start, b.start);
  const first = delta > 0 ? b : a, second = delta > 0 ? a : b;
  const fSpan = delta > 0 ? bSpan : aSpan, sSpan = delta > 0 ? aSpan : bSpan;
  first.start = Number(baseStart.toFixed(2));
  first.end = Number((baseStart + fSpan).toFixed(2));
  second.start = first.end;
  second.end = Number((first.end + sSpan).toFixed(2));
  draftScenes[Math.min(selectedSceneIdx, ni)] = first;
  draftScenes[Math.max(selectedSceneIdx, ni)] = second;
  selectedSceneIdx = ni;
  scenesDirty = true;
  renderDetail();
}
function deleteScene() {
  if (draftScenes.length <= 1) { showToast('O vídeo precisa ter pelo menos 1 cena.'); return; }
  draftScenes.splice(selectedSceneIdx, 1);
  selectedSceneIdx = Math.max(0, Math.min(selectedSceneIdx, draftScenes.length - 1));
  scenesDirty = true;
  renderDetail();
}
function changeSceneType(newType) {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur) return;
  const fresh = makeDefaultScene(newType, Number(cur.start), Number(cur.end));
  if (cur.eyebrow) fresh.eyebrow = cur.eyebrow;
  draftScenes[selectedSceneIdx] = fresh;
  scenesDirty = true;
  renderDetail();
}
function updateSceneField(field, val, isNum = false) {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur) return;
  cur[field] = isNum ? Number(val) : val;
  scenesDirty = true;
}
function updateNestedItem(arrKey, idx, prop, val, isNum = false) {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur || !Array.isArray(cur[arrKey])) return;
  cur[arrKey][idx][prop] = isNum ? Number(val) : val;
  scenesDirty = true;
}
function addNestedItem(arrKey) {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur) return;
  cur[arrKey] = cur[arrKey] || [];
  const t = Number(((Number(cur.start) + Number(cur.end)) / 2).toFixed(2));
  if (arrKey === 'cards') cur[arrKey].push({ src: '', label: 'Novo card' });
  else if (arrKey === 'marks') cur[arrKey].push({ text: '', at: t });
  else cur[arrKey].push({ text: 'Novo item', at: t });
  scenesDirty = true;
  renderDetail();
}
function removeNestedItem(arrKey, idx) {
  const cur = draftScenes[selectedSceneIdx];
  if (!cur || !Array.isArray(cur[arrKey])) return;
  cur[arrKey].splice(idx, 1);
  scenesDirty = true;
  renderDetail();
}
function addPunchIn() {
  const cur = draftScenes[selectedSceneIdx];
  const t = cur ? Number(((Number(cur.start) + Number(cur.end)) / 2).toFixed(2)) : 1.5;
  draftPunchIns.push({ at: t, scale: 1.09, hold: 1.5 });
  scenesDirty = true;
  renderDetail();
}
function removePunchIn(idx) {
  draftPunchIns.splice(idx, 1);
  scenesDirty = true;
  renderDetail();
}
async function saveScenesNow() {
  if (!currentSlug || busy) return;
  if (currentDetail?.syncState?.hasEdits) { showToast('Sincronize as edições do Studio antes de salvar cenas.'); return; }
  const pendingCode = draftScenes.findIndex((sc) => sc.type === 'codigo' && !sc.src);
  if (pendingCode >= 0) { selectedSceneIdx = pendingCode; activeTab = 'scenes'; leftMode = 'inspector'; renderDetail(); showToast('A cena ' + (pendingCode + 1) + ' (sob medida) ainda não foi aceita. Crie e aceite a animação antes de salvar.'); return; }
  setBusy(true, 'Salvando cenas e reconstruindo...');
  consoleOpen = true;
  const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/scenes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenes: draftScenes, punchIns: draftPunchIns, rebuild: true })
  });
  setBusy(false);
  if (res.ok) {
    scenesDirty = false;
    logText = 'Cenas salvas (' + res.sceneCount + ' cenas). QA: ' + (res.qaResult?.pass ? 'Aprovado' : 'Atenção');
    showToast('Cenas salvas e composição atualizada.');
    await refreshAll();
  } else {
    logText = 'Erro ao salvar cenas: ' + (res.error || 'verifique os tempos.');
    showToast('Erro: ' + (res.error || 'falha ao salvar cenas'));
    renderDetail();
  }
}

function toggleKeyword(rawWord) {
  const clean = String(rawWord || '').replace(/[.,!?;:]+$/g, '').trim();
  if (!clean) return;
  const kws = draftCapStyle.keywords || [];
  const idx = kws.findIndex((k) => k.toLowerCase() === clean.toLowerCase());
  if (idx >= 0) kws.splice(idx, 1);
  else kws.push(clean);
  draftCapStyle.keywords = kws;
  captionsDirty = true;
  renderDetail();
}
function editCaptionWord(gIdx, wIdx) {
  const cur = draftCaptions[gIdx]?.words?.[wIdx];
  if (!cur) return;
  const next = window.prompt('Corrigir palavra da legenda:', cur.word);
  if (next !== null && next.trim()) {
    cur.word = next.trim();
    captionsDirty = true;
    renderDetail();
  }
}
async function saveCaptionsNow() {
  if (!currentSlug || busy) return;
  if (currentDetail?.syncState?.hasEdits) { showToast('Sincronize as edições do Studio antes de salvar legendas.'); return; }
  setBusy(true, 'Salvando legendas...');
  consoleOpen = true;
  const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/captions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ captions: draftCaptions, captionStyle: draftCapStyle, rebuild: true })
  });
  setBusy(false);
  if (res.ok) {
    captionsDirty = false;
    logText = 'Legendas salvas (' + res.captionGroups + ' grupos, ' + res.keywords + ' palavras-chave).';
    showToast('Legendas atualizadas.');
    await refreshAll();
  } else {
    logText = 'Erro ao salvar legendas: ' + (res.error || 'falha desconhecida.');
    showToast('Erro ao salvar legendas.');
    renderDetail();
  }
}

function assetSelectHtml(currentVal, onChangeExpr) {
  const assets = currentDetail?.assets || [];
  const opts = ['<option value="">(selecione um arquivo de assets/)</option>', ...assets.map((a) =>
    `<option value="${escHtml(a)}" ${a === currentVal ? 'selected' : ''}>${escHtml(a)}</option>`
  )];
  if (currentVal && !assets.includes(currentVal)) {
    opts.push(`<option value="${escHtml(currentVal)}" selected>${escHtml(currentVal)}</option>`);
  }
  return `<select onchange="${onChangeExpr}">${opts.join('')}</select>`;
}

function renderSceneEditor() {
  if (!draftScenes.length) {
    return `<div class="ed-wrap"><div class="empty" style="padding:20px">Nenhuma cena no projeto.<br><br><button type="button" class="primary" onclick="addScene()">+ Nova cena</button></div></div>`;
  }
  const s = draftScenes[selectedSceneIdx] || draftScenes[0];
  const typeOpts = SCENE_TYPES.map((t) => `<option value="${t}" ${t === s.type ? 'selected' : ''}>${SCENE_LABELS[t] || t} (${t})</option>`).join('');
  const curScenario = getSceneScenario(s.type);
  const scenarioOpts = [
    { id: 'split', label: 'Câmera Original (Tela Dividida)' },
    { id: 'fullcam', label: 'Câmera Original (Tela Cheia + Texto)' },
    { id: 'vstudio', label: 'Trocar Fundo: Estúdio 3D Virtual' },
    { id: 'cutout', label: 'Trocar Fundo: Vídeo / Imagem + Texto Atrás' },
    { id: 'broll', label: 'B-Roll / Palco 3D (Sem Apresentador)' }
  ].map((o) => `<option value="${o.id}" ${o.id === curScenario ? 'selected' : ''}>${o.label}</option>`).join('');
  const hasCutoutFile = (currentDetail?.assets || []).includes('assets/cutout-packed.mp4') || Boolean(currentDetail?.video?.cutout);
  const cutoutWarnHtml = CUTOUT_TYPES.has(s.type) && !hasCutoutFile
    ? `<div class="cutout-warn"><span>Esta cena usa pessoa recortada, mas <b>cutout-packed.mp4</b> ainda não foi gerado.</span><button type="button" class="primary sm" onclick="runAction('cutout-auto')">Gerar Recorte IA</button></div>`
    : '';

  let specificHtml = '';
  if (['hook', 'cta', 'person-kinetic'].includes(s.type)) {
    const lines = s.lines || [];
    specificHtml += `<div class="field"><label>Linhas de texto sincronizadas</label>` + lines.map((l, idx) => `
      <div class="ed-row">
        <input type="text" value="${escHtml(l.text)}" oninput="updateNestedItem('lines',${idx},'text',this.value)" placeholder="Texto">
        <input type="number" step="0.05" style="max-width:85px" value="${l.at ?? s.start}" oninput="updateNestedItem('lines',${idx},'at',this.value,true)" title="Tempo (s)">
        <label style="font-size:12px;display:flex;align-items:center;gap:4px"><input type="checkbox" ${l.accent ? 'checked' : ''} onchange="updateNestedItem('lines',${idx},'accent',this.checked)"> Destaque</label>
        <button type="button" class="ghost sm" onclick="removeNestedItem('lines',${idx})">Remover</button>
      </div>`).join('') + `<button type="button" class="sm" onclick="addNestedItem('lines')" style="width:fit-content">+ Linha</button></div>`;
    if (s.type === 'cta') {
      specificHtml += `<div class="ed-row"><label style="font-size:12px">Botão CTA:</label><input type="text" value="${escHtml(s.button?.text || '')}" oninput="draftScenes[selectedSceneIdx].button=draftScenes[selectedSceneIdx].button||{};draftScenes[selectedSceneIdx].button.text=this.value;scenesDirty=true"><input type="number" step="0.05" style="max-width:85px" value="${s.button?.at ?? s.end}" oninput="draftScenes[selectedSceneIdx].button=draftScenes[selectedSceneIdx].button||{};draftScenes[selectedSceneIdx].button.at=Number(this.value);scenesDirty=true"></div>`;
    }
  } else if (s.type === 'codigo') {
    specificHtml += renderCodeLab(s);
  } else if (s.type === 'statement') {
    specificHtml += `<div class="field"><label>Frase principal</label><input type="text" value="${escHtml(s.text || '')}" oninput="updateSceneField('text',this.value)"></div>
      <div class="ed-grid"><div class="field"><label>Entrada (s)</label><input type="number" step="0.05" value="${s.at ?? s.start}" oninput="updateSceneField('at',this.value,true)"></div>
      <div class="field"><label>Nota de rodapé</label><input type="text" value="${escHtml(s.note || '')}" oninput="updateSceneField('note',this.value)"></div></div>`;
  } else if (s.type === 'list') {
    specificHtml += `<div class="field"><label>Itens da lista</label>` + (s.items || []).map((it, idx) => `
      <div class="ed-row">
        <input type="text" value="${escHtml(it.text)}" oninput="updateNestedItem('items',${idx},'text',this.value)">
        <input type="number" step="0.05" style="max-width:85px" value="${it.at ?? s.start}" oninput="updateNestedItem('items',${idx},'at',this.value,true)">
        <button type="button" class="ghost sm" onclick="removeNestedItem('items',${idx})">Remover</button>
      </div>`).join('') + `<button type="button" class="sm" onclick="addNestedItem('items')" style="width:fit-content">+ Item</button></div>`;
  } else if (s.type === 'flow') {
    specificHtml += `<div class="field"><label>Etapas do fluxo</label>` + (s.nodes || []).map((it, idx) => `
      <div class="ed-row">
        <input type="text" value="${escHtml(it.text)}" oninput="updateNestedItem('nodes',${idx},'text',this.value)">
        <input type="number" step="0.05" style="max-width:85px" value="${it.at ?? s.start}" oninput="updateNestedItem('nodes',${idx},'at',this.value,true)">
        <label style="font-size:12px;display:flex;align-items:center;gap:4px"><input type="checkbox" ${it.accent ? 'checked' : ''} onchange="updateNestedItem('nodes',${idx},'accent',this.checked)"> Destaque</label>
        <button type="button" class="ghost sm" onclick="removeNestedItem('nodes',${idx})">Remover</button>
      </div>`).join('') + `<button type="button" class="sm" onclick="addNestedItem('nodes')" style="width:fit-content">+ Etapa</button></div>`;
  } else if (s.type === 'swap') {
    specificHtml += `<div class="ed-row"><label style="font-size:12px">De:</label><input type="text" value="${escHtml(s.from?.text || '')}" oninput="draftScenes[selectedSceneIdx].from=draftScenes[selectedSceneIdx].from||{};draftScenes[selectedSceneIdx].from.text=this.value;scenesDirty=true"><input type="number" step="0.05" style="max-width:85px" value="${s.from?.at ?? s.start}" oninput="draftScenes[selectedSceneIdx].from.at=Number(this.value);scenesDirty=true"></div>
      <div class="ed-row"><label style="font-size:12px">Para:</label><input type="text" value="${escHtml(s.to?.text || '')}" oninput="draftScenes[selectedSceneIdx].to=draftScenes[selectedSceneIdx].to||{};draftScenes[selectedSceneIdx].to.text=this.value;scenesDirty=true"><input type="number" step="0.05" style="max-width:85px" value="${s.to?.at ?? s.start}" oninput="draftScenes[selectedSceneIdx].to.at=Number(this.value);scenesDirty=true"></div>`;
  } else if (['broll-full', 'pip-demo', 'media'].includes(s.type)) {
    specificHtml += `<div class="field"><label>Arquivo de mídia (assets/)</label>${assetSelectHtml(s.src || '', "updateSceneField('src',this.value)")}</div>
      <div class="ed-grid"><div class="field"><label>Rótulo</label><input type="text" value="${escHtml(s.label ?? s.caption ?? '')}" oninput="updateSceneField('${s.type==='broll-full'?'label':'caption'}',this.value)"></div>
      <div class="field"><label>Zoom</label><input type="number" step="0.02" value="${s.zoom ?? 1.09}" oninput="updateSceneField('zoom',this.value,true)"></div></div>`;
  } else if (s.type === 'stage-3d' || s.type === 'stage-3d-full') {
    specificHtml += `<div class="ed-grid"><div class="field"><label>Título do palco 3D</label><input type="text" value="${escHtml(s.title || '')}" oninput="updateSceneField('title',this.value)"></div>
      <div class="field"><label>Movimento de câmera</label><select onchange="updateSceneField('cameraPath',this.value)"><option value="showcase" ${s.cameraPath==='showcase'?'selected':''}>showcase</option><option value="orbit" ${s.cameraPath==='orbit'?'selected':''}>orbit</option><option value="dolly" ${s.cameraPath==='dolly'?'selected':''}>dolly</option></select></div></div>
      <div class="field"><label>Cards 3D</label>` + (s.cards || []).map((c, idx) => `
      <div class="ed-row">
        ${assetSelectHtml(c.src || '', `updateNestedItem('cards',${idx},'src',this.value)`)}
        <input type="text" value="${escHtml(c.label || '')}" oninput="updateNestedItem('cards',${idx},'label',this.value)" placeholder="Rótulo">
        <button type="button" class="ghost sm" onclick="removeNestedItem('cards',${idx})">Remover</button>
      </div>`).join('') + `<button type="button" class="sm" onclick="addNestedItem('cards')" style="width:fit-content">+ Card 3D</button></div>`;
  } else if (s.type === 'cutout-layer') {
    specificHtml += `<div class="ed-grid"><div class="field"><label>Vídeo de recorte</label>${assetSelectHtml(s.src || '', "updateSceneField('src',this.value)")}</div>
      <div class="field"><label>Fundo (imagem ou vídeo)</label>${assetSelectHtml(s.bgSrc || '', "updateSceneField('bgSrc',this.value)")}</div></div>`;
  } else if (s.type === 'live-cursor') {
    specificHtml += `<div class="ed-grid"><div class="field"><label>Vídeo recortado</label>${assetSelectHtml(s.src || 'assets/cutout-packed.mp4', "updateSceneField('src',this.value)")}</div>
      <div class="field"><label>Fundo limpo (clean plate)</label>${assetSelectHtml(s.bgSrc || 'assets/clean-bg.png', "updateSceneField('bgSrc',this.value)")}</div>
      <div class="field"><label>Etiqueta do cursor</label><input type="text" value="${escHtml(s.cursorLabel ?? 'Dublo')}" oninput="updateSceneField('cursorLabel',this.value)"></div>
      <div class="field"><label>Arraste X (px)</label><input type="number" step="10" value="${s.dragX ?? 250}" oninput="updateSceneField('dragX',this.value,true)"></div>
      <div class="field"><label>Arraste Y (px)</label><input type="number" step="10" value="${s.dragY ?? 0}" oninput="updateSceneField('dragY',this.value,true)"></div>
      <div class="field"><label>Escala no clique</label><input type="number" step="0.01" value="${s.dragScale ?? 1.03}" oninput="updateSceneField('dragScale',this.value,true)"></div></div>`;
  } else if (s.type === 'clone-row') {
    specificHtml += `<div class="ed-grid"><div class="field"><label>Vídeo recortado</label>${assetSelectHtml(s.src || 'assets/cutout-packed.mp4', "updateSceneField('src',this.value)")}</div>
      <div class="field"><label>Fundo limpo (clean plate)</label>${assetSelectHtml(s.bgSrc || 'assets/clean-bg.png', "updateSceneField('bgSrc',this.value)")}</div>
      <div class="field"><label>Pares de clones (1 a 4)</label><input type="number" min="1" max="4" step="1" value="${s.pairs ?? 3}" oninput="updateSceneField('pairs',this.value,true)"></div>
      <div class="field"><label>Espaçamento X (px)</label><input type="number" step="10" value="${s.spreadX ?? 230}" oninput="updateSceneField('spreadX',this.value,true)"></div>
      <div class="field"><label>Escala por nível</label><input type="number" min="0.5" max="0.92" step="0.02" value="${s.stepScale ?? 0.78}" oninput="updateSceneField('stepScale',this.value,true)"></div>
      <div class="field"><label>Intervalo (s)</label><input type="number" min="0.05" step="0.02" value="${s.stagger ?? 0.14}" oninput="updateSceneField('stagger',this.value,true)"></div></div>`;
  } else if (s.type === 'orbit-ring') {
    specificHtml += `<div class="ed-grid"><div class="field"><label>Vídeo recortado</label>${assetSelectHtml(s.src || 'assets/cutout-packed.mp4', "updateSceneField('src',this.value)")}</div>
      <div class="field"><label>Fundo limpo</label>${assetSelectHtml(s.bgSrc || 'assets/clean-bg.png', "updateSceneField('bgSrc',this.value)")}</div>
      <div class="field"><label>Texto do anel</label><input type="text" value="${escHtml(s.ringText ?? 'ORBIT RING • ORBIT RING • ')}" oninput="updateSceneField('ringText',this.value)"></div>
      <div class="field"><label>Cor do texto</label><input type="text" value="${escHtml(s.ringColor ?? '#f3e5ab')}" oninput="updateSceneField('ringColor',this.value)"></div>
      <div class="field"><label>Raio X (px)</label><input type="number" step="10" value="${s.radiusX ?? 340}" oninput="updateSceneField('radiusX',this.value,true)"></div>
      <div class="field"><label>Inclinação (°)</label><input type="number" step="1" value="${s.tiltDeg ?? -8}" oninput="updateSceneField('tiltDeg',this.value,true)"></div></div>`;
  } else if (s.type === 'code-body') {
    specificHtml += `<div class="ed-grid"><div class="field"><label>Vídeo recortado</label>${assetSelectHtml(s.src || 'assets/cutout-packed.mp4', "updateSceneField('src',this.value)")}</div>
      <div class="field"><label>Cor do código de fundo</label><input type="text" value="${escHtml(s.bgTint ?? '#34d399')}" oninput="updateSceneField('bgTint',this.value)"></div>
      <div class="field"><label>Colunas (densidade)</label><input type="number" min="36" max="96" step="2" value="${s.cols ?? 68}" oninput="updateSceneField('cols',this.value,true)"></div>
      <div class="field"><label>Linhas</label><input type="number" min="48" max="130" step="2" value="${s.rows ?? 96}" oninput="updateSceneField('rows',this.value,true)"></div></div>
      <div class="field"><label>Trecho de código exibido</label><textarea rows="2" oninput="updateSceneField('codeText',this.value)">${escHtml(s.codeText ?? '')}</textarea></div>`;
  } else if (s.type === 'virtual-studio-3d') {
    specificHtml += `<div class="ed-grid"><div class="field"><label>Vídeo recortado</label>${assetSelectHtml(s.src || '', "updateSceneField('src',this.value)")}</div>
      <div class="field"><label>Dissolver em (s)</label><input type="number" step="0.1" value="${s.dissolveAt ?? 0.3}" oninput="updateSceneField('dissolveAt',this.value,true)"></div>
      <div class="field"><label>Iluminar em (s)</label><input type="number" step="0.1" value="${s.illuminateAt ?? 1.2}" oninput="updateSceneField('illuminateAt',this.value,true)"></div></div>`;
  } else {
    specificHtml += `<p style="font-size:12.5px;color:var(--muted);margin:0">Cena do tipo <b>${escHtml(s.type)}</b>: ajuste campos extras em JSON se necessário.</p>`;
  }

  const punchHtml = `<div style="border-top:1px solid var(--line);padding-top:12px;display:flex;flex-direction:column;gap:8px">
    <div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:12.5px;font-weight:500;color:var(--fg-2)">Zooms na gravação (${draftPunchIns.length})</span><button type="button" class="sm" onclick="addPunchIn()">+ Zoom</button></div>
    ${draftPunchIns.map((p, idx) => `<div class="ed-row" style="padding:6px 8px">
      <span style="font-size:12px;color:var(--muted)">Em (s):</span><input type="number" step="0.1" style="max-width:75px" value="${p.at}" oninput="draftPunchIns[${idx}].at=Number(this.value);scenesDirty=true">
      <span style="font-size:12px;color:var(--muted)">Zoom:</span><input type="number" step="0.01" style="max-width:75px" value="${p.scale ?? 1.08}" oninput="draftPunchIns[${idx}].scale=Number(this.value);scenesDirty=true">
      <span style="font-size:12px;color:var(--muted)">Tempo (s):</span><input type="number" step="0.1" style="max-width:75px" value="${p.hold ?? 1.5}" oninput="draftPunchIns[${idx}].hold=this.value===''?null:Number(this.value);scenesDirty=true">
      <button type="button" class="ghost sm" onclick="removePunchIn(${idx})">Remover</button>
    </div>`).join('')}
  </div>`;

  return `<div class="ed-wrap">
    <div class="ed-toolbar">
      <div class="btn-row">
        <span class="pill num">Cena ${selectedSceneIdx + 1} de ${draftScenes.length}</span>
        <button type="button" class="sm" onclick="addScene()">+ Nova</button>
        <button type="button" class="sm" onclick="duplicateScene()">Duplicar</button>
        <button type="button" class="sm" onclick="moveScene(-1)" title="Mover para cima">Subir</button>
        <button type="button" class="sm" onclick="moveScene(1)" title="Mover para baixo">Descer</button>
        <button type="button" class="ghost sm" onclick="deleteScene()">Excluir</button>
      </div>
      <button type="button" class="primary sm" onclick="saveScenesNow()">${scenesDirty ? 'Salvar alterações *' : 'Salvar e atualizar'}</button>
    </div>
    ${cutoutWarnHtml}
    ${s.type !== 'codigo' ? `<div class="insp-promo"><span>Quer uma animação feita sob medida? Escolha um estilo entre centenas de vídeos reais feitos com IA.</span><button type="button" class="sm" onclick="openInspirations(selectedSceneIdx)">Ver inspirações</button></div>` : ''}
    <div class="ed-grid">
      <div class="field"><label>Cenário / Modo Visual</label><select onchange="changeSceneScenario(this.value)">${scenarioOpts}</select></div>
      <div class="field"><label>Tipo de cena</label><select onchange="changeSceneType(this.value)">${typeOpts}</select></div>
      <div class="field"><label>Início (s)</label><input type="number" step="0.05" value="${s.start}" oninput="updateSceneField('start',this.value,true)"></div>
      <div class="field"><label>Fim (s)</label><input type="number" step="0.05" value="${s.end}" oninput="updateSceneField('end',this.value,true)"></div>
      <div class="field"><label>Rótulo superior</label><input type="text" value="${escHtml(s.eyebrow || '')}" oninput="updateSceneField('eyebrow',this.value)"></div>
    </div>
    ${specificHtml}
    ${punchHtml}
  </div>`;
}

function renderCaptionEditor() {
  const kws = new Set((draftCapStyle.keywords || []).map((k) => k.toLowerCase()));
  const styleBar = `<div class="ed-toolbar">
    <div class="btn-row">
      <select onchange="draftCapStyle.variant=this.value;captionsDirty=true">
        <option value="boxed" ${draftCapStyle.variant!=='clean'?'selected':''}>Estilo: Caixa editorial</option>
        <option value="clean" ${draftCapStyle.variant==='clean'?'selected':''}>Estilo: Cinema limpa</option>
      </select>
      <input type="number" style="width:74px" value="${draftCapStyle.fontSize || 48}" title="Tamanho da fonte" oninput="draftCapStyle.fontSize=Number(this.value);captionsDirty=true">
      <label style="font-size:12px;display:flex;align-items:center;gap:6px"><input type="checkbox" ${draftCapStyle.uppercase?'checked':''} onchange="draftCapStyle.uppercase=this.checked;captionsDirty=true"> Maiúsculas</label>
    </div>
    <button type="button" class="primary sm" onclick="saveCaptionsNow()">${captionsDirty ? 'Salvar legendas *' : 'Salvar legendas'}</button>
  </div>`;

  if (!draftCaptions.length) {
    return `<div class="ed-wrap">${styleBar}<div class="empty" style="padding:18px">Nenhuma legenda encontrada. Rode <b>Transcrever</b> primeiro.</div></div>`;
  }
  const groupsHtml = draftCaptions.map((g, gi) => {
    const startT = g.words?.[0]?.start ?? 0;
    const wordsHtml = (g.words || []).map((w, wi) => {
      const clean = String(w.word || '').replace(/[.,!?;:]+$/g, '').toLowerCase();
      const isKw = kws.has(clean);
      return `<span class="w-chip ${isKw ? 'kw' : ''}" onclick="toggleKeyword('${escHtml(w.word)}')" title="Clique para destacar | Editar texto">
        <span>${escHtml(w.word)}</span>
        <span class="w-edit" onclick="event.stopPropagation();editCaptionWord(${gi},${wi})">editar</span><span class="w-edit" onclick="event.stopPropagation();effectAtWord(${gi},${wi})">efeito</span>
      </span>`;
    }).join('');
    return `<div class="cap-group"><div class="cap-time">${Number(startT).toFixed(2)}s</div><div class="cap-words">${wordsHtml}</div></div>`;
  }).join('');
  return `<div class="ed-wrap">${styleBar}<div style="font-size:12.5px;color:var(--muted)">Clique na palavra para destacar em âmbar na legenda. Clique em editar para corrigir o texto.</div><div style="display:flex;flex-direction:column;gap:8px;max-height:360px;overflow-y:auto">${groupsHtml}</div></div>`;
}

async function uploadProjectFiles(files, category) {
  if (!currentSlug || !files?.length || busy) return;
  const cat = category || document.getElementById('uploadCatSel')?.value || 'broll';
  setBusy(true, 'Enviando ' + files.length + ' arquivo(s)...');
  consoleOpen = true;
  let lastMsg = '';
  for (const file of files) {
    const r = await fetch('/api/project/' + encodeURIComponent(currentSlug) + '/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': encodeURIComponent(file.name), 'X-Category': cat },
      body: file
    });
    const res = await r.json();
    lastMsg += (res.ok ? 'Enviado: ' + res.relativePath : 'Erro: ' + res.error) + '\n';
  }
  logText = lastMsg.trim();
  setBusy(false);
  showToast('Upload de mídia concluído.');
  await refreshAll();
}
function handleProjectMediaDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('dragover');
  if (e.dataTransfer?.files?.length) uploadProjectFiles(Array.from(e.dataTransfer.files));
}
async function fetchBrollNow() {
  const q = document.getElementById('brollQuery')?.value?.trim();
  const ori = document.getElementById('brollOri')?.value || 'portrait';
  if (!q || !currentSlug || busy) { showToast('Digite um termo para buscar B-Roll.'); return; }
  setBusy(true, 'Buscando B-Roll "' + q + '"...');
  consoleOpen = true;
  const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/fetch-broll', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: q, orientation: ori, duration: 6 })
  });
  setBusy(false);
  if (res.ok) {
    logText = 'B-Roll salvo em: ' + res.relativePath;
    showToast('B-Roll "' + q + '" adicionado.');
    await refreshAll();
  } else {
    logText = 'Erro ao buscar B-Roll: ' + (res.error || 'falha desconhecida');
    showToast('Erro ao buscar B-Roll.');
    renderDetail();
  }
}
async function importLibraryItem(libPath) {
  if (!currentSlug || busy) return;
  setBusy(true, 'Importando da biblioteca...');
  consoleOpen = true;
  const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/import-library', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: libPath })
  });
  setBusy(false);
  if (res.ok) {
    logText = 'Importado para: ' + res.relativePath;
    showToast('Mídia importada da biblioteca.');
    await refreshAll();
  } else {
    logText = 'Erro ao importar: ' + (res.error || '');
    showToast('Erro ao importar mídia.');
    renderDetail();
  }
}
function addMediaSceneFromAsset(assetPath, kind) {
  const dur = Number(currentDetail?.video?.duration || 20);
  const last = draftScenes[draftScenes.length - 1];
  const s = last ? Math.min(dur - 0.5, Number(last.end)) : 0;
  const e = Math.min(dur, s + 3.5);
  if (e <= s) { showToast('Ajuste a duração da última cena para inserir mais cenas.'); return; }
  const type = kind === 'video' ? 'broll-full' : 'pip-demo';
  draftScenes.push({ type, start: Number(s.toFixed(2)), end: Number(e.toFixed(2)), src: assetPath, label: assetPath.split('/').pop() });
  selectedSceneIdx = draftScenes.length - 1;
  scenesDirty = true;
  activeTab = 'scenes';
  showToast('Cena ' + type + ' criada no rascunho. Salve para aplicar.');
  renderDetail();
}

function renderMediaTab(d) {
  const items = d.mediaItems || [];
  const uploadBar = `
    <div class="ed-row" style="justify-content:space-between">
      <div class="btn-row">
        <span style="font-size:12px;color:var(--fg-2)">Destino:</span>
        <select id="uploadCatSel">
          <option value="broll">B-Roll (normalizado)</option>
          <option value="screens">Imagem ou print</option>
          <option value="audio">Trilha ou áudio</option>
        </select>
      </div>
      <div class="btn-row">
        <input id="brollQuery" type="text" placeholder="Buscar B-Roll (ex.: coding, office)" style="min-width:190px">
        <select id="brollOri"><option value="portrait">Vertical 9:16</option><option value="landscape">Horizontal 16:9</option></select>
        <button type="button" class="primary sm" onclick="fetchBrollNow()">Buscar B-Roll</button>
      </div>
    </div>
    <div class="dropzone" style="padding:16px" onclick="document.getElementById('projMediaInput').click()" ondragover="event.preventDefault();this.classList.add('dragover')" ondragleave="this.classList.remove('dragover')" ondrop="handleProjectMediaDrop(event)">
      <span class="dropzone-title">Arraste vídeos, imagens ou trilhas aqui</span>
      <span class="dropzone-hint">Os arquivos são organizados automaticamente em assets/</span>
      <input id="projMediaInput" type="file" multiple accept="video/*,image/*,audio/*" style="display:none" onchange="uploadProjectFiles(Array.from(this.files))">
    </div>`;

  const projCards = items.map((it) => {
    const mediaUrl = '/api/media/' + encodeURIComponent(d.slug) + '/' + it.path.split('/').map(encodeURIComponent).join('/');
    let preview = '<span style="font-size:12px;color:var(--muted)">Áudio</span>';
    if (it.kind === 'image') preview = `<img src="${mediaUrl}" loading="lazy">`;
    else if (it.kind === 'video') preview = `<video src="${mediaUrl}" muted preload="metadata"></video>`;
    const actBtn = it.kind === 'audio'
      ? `<button type="button" class="sm" onclick="runAction('audio-master',{bgmPath:'${escHtml(it.path)}',preset:document.getElementById('audioPresetSel')?.value||'editorial'})">Usar como trilha</button>`
      : `<button type="button" class="sm" onclick="addMediaSceneFromAsset('${escHtml(it.path)}','${it.kind}')">+ Cena</button>`;
    return `<div class="media-card">
      <div class="media-thumb">${preview}</div>
      <div class="media-body">
        <div class="media-name" title="${escHtml(it.path)}">${escHtml(it.name)}</div>
        <div style="color:var(--muted);font-size:11.5px">${it.folder} · ${it.sizeMB} MB</div>
        <div class="btn-row">${actBtn}</div>
      </div>
    </div>`;
  }).join('');

  const libCards = sharedLibrary.slice(0, 24).map((it) => `
    <div class="ed-row" style="justify-content:space-between;padding:6px 10px">
      <span style="font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${escHtml(it.path)}"><b>[${it.kind}]</b> ${escHtml(it.path)} <span style="color:var(--muted)">(${it.sizeMB} MB)</span></span>
      <button type="button" class="sm" onclick="importLibraryItem('${escHtml(it.path)}')">Importar</button>
    </div>`).join('');

  return `<div class="ed-wrap">
    ${uploadBar}
    <div style="font-size:12.5px;font-weight:500;color:var(--fg-2)">Assets do projeto (${items.length})</div>
    ${items.length ? `<div class="media-grid">${projCards}</div>` : '<div class="empty" style="padding:14px">Nenhum asset encontrado.</div>'}
    <div style="font-size:12.5px;font-weight:500;color:var(--fg-2);margin-top:4px">Biblioteca compartilhada (${sharedLibrary.length})</div>
    <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto">${libCards || '<div class="empty" style="padding:10px">Biblioteca vazia.</div>'}</div>
  </div>`;
}

function renderTimeline(v, qa, d) {
  const scenes = draftScenes.length ? draftScenes : (v.scenes || []);
  const dur = Math.max(1, Number(v.duration || 1));
  if (!scenes.length) return '<div class="empty" style="padding:14px">Nenhuma cena definida. Use Rascunhar ou + Nova cena.</div>';

  const segs = scenes.map((s, i) => {
    const pct = Math.max(2, ((Number(s.end) - Number(s.start)) / dur) * 100);
    const col = SCENE_COLORS[s.type] || '#9ab8a8';
    const lbl = SCENE_LABELS[s.type] || s.type;
    const handle = i < scenes.length - 1
      ? `<span class="tl-handle" onmousedown="startSceneResize(event,${i})" title="Arraste para ajustar o corte"></span>`
      : '';
    return `<div class="tl-seg ${i === selectedSceneIdx ? 'active' : ''}" onclick="selectScene(${i})" ondblclick="leftMode='inspector';activeTab='scenes';selectScene(${i})" style="width:${pct}%;background:${col}" title="Cena ${i+1}: ${lbl} (${s.start}s a ${s.end}s)">${lbl}${handle}</div>`;
  }).join('');

  const personSegs = scenes.map((s, i) => {
    const pct = Math.max(2, ((Number(s.end) - Number(s.start)) / dur) * 100);
    const isCut = CUTOUT_TYPES.has(s.type);
    const isHidden = s.type === 'broll-full' || s.type === 'stage-3d-full' || Boolean(v.faceless);
    const cls = isCut ? 'cutout' : isHidden ? 'hidden' : 'cam';
    const lbl = isCut ? 'Recorte' : isHidden ? 'Oculta' : 'Câmera';
    return `<div class="mt-person ${cls}" onclick="selectScene(${i})" style="width:${pct}%" title="${isCut ? 'Recorte IA' : isHidden ? 'Sem câmera' : 'Câmera'}">${lbl}</div>`;
  }).join('');

  const film = d?.filmstrip || [];
  const filmHtml = film.length
    ? film.map((src) => `<img src="${src}" alt="">`).join('')
    : '<span style="font-size:11px;color:var(--muted);padding:0 10px;align-self:center">Filmstrip indisponível</span>';

  const caps = draftCaptions.length ? draftCaptions : (d?.captions || []);
  const capHtml = caps.map((c, idx) => {
    const cs = Number(c.start ?? c.words?.[0]?.start ?? 0);
    const ce = Number(c.end ?? c.words?.[c.words.length - 1]?.end ?? cs + 0.5);
    const left = Math.max(0, (cs / dur) * 100);
    const nextCap = caps[idx + 1];
    const nextStart = nextCap ? Number(nextCap.start ?? nextCap.words?.[0]?.start ?? ce) : dur;
    const clampedEnd = Math.min(ce, Math.max(cs + 0.08, nextStart));
    const w = Math.max(0.4, ((clampedEnd - cs) / dur) * 100);
    const txt = (c.words || []).map((x) => x.word).join(' ').trim();
    return `<div class="nle-cap-seg" style="left:${left}%;width:${w}%" onclick="seekTo(${cs},true)" oncontextmenu="event.preventDefault();chooseLayerEffect(${cs},${ce})" title="${cs.toFixed(2)}s: ${escHtml(txt)} · clique direito para aplicar efeito">${escHtml(txt)}</div>`;
  }).join('');

  const bars = (d?.waveformBars || []).length ? d.waveformBars : Array.from({ length: 72 }, () => 0.25);
  const waveHtml = bars.map((amp) => `<div class="mt-bar" style="height:${Math.round(amp * 100)}%"></div>`).join('');
  const gaps = (qa?.longGaps || []).map((g) => {
    const left = (g.from / dur) * 100, w = ((g.to - g.from) / dur) * 100;
    return `<div class="tl-gap" style="left:${left}%;width:${w}%" title="Janela estática: ${g.span}s"></div>`;
  }).join('');
  const punches = (draftPunchIns.length ? draftPunchIns : (v.punchIns || [])).map((p, i) => {
    const left = (Number(p.at) / dur) * 100;
    return `<div class="tl-punch" style="left:${left}%" onmousedown="startPunchDrag(event,${i})" onclick="event.stopPropagation();seekTo(${Number(p.at)},true)" title="Zoom em ${p.at}s"></div>`;
  }).join('');

  const stepSec = dur > 45 ? 10 : 5;
  const minorStep = stepSec / 5;
  const ticks = [];
  for (let t = 0; t <= dur; t += minorStep) {
    const left = (t / dur) * 100;
    const isMajor = Math.abs((t / stepSec) - Math.round(t / stepSec)) < 0.01;
    ticks.push(isMajor ? `<div class="nle-tick" style="left:${left}%">${fmtTc(t)}</div>` : `<div class="nle-tick minor" style="left:${left}%"></div>`);
  }
  const phPct = Math.max(0, Math.min(100, (playheadSec / dur) * 100));
  const eyeBtn = (key) => `<button id="mtEye-${key}" type="button" class="mt-eye ${hiddenTracks[key] ? 'off' : ''}" onclick="toggleTrackVis('${key}')" title="Mostrar ou ocultar trilha">${hiddenTracks[key] ? ICONS.eyeOff : ICONS.eye}</button>`;
  const recName = (v.recording || 'gravacao.mp4').split('/').pop();
  const inOutStyle = (inOutEnabled && outPoint > inPoint)
    ? `display:block;left:${(inPoint / dur) * 100}%;width:${((outPoint - inPoint) / dur) * 100}%`
    : 'display:none';
  const endcardSegs = scenes.map((s, i) => {
    const pct = Math.max(2, ((Number(s.end) - Number(s.start)) / dur) * 100);
    return s.type === 'cta'
      ? `<div class="tl-seg active" onclick="selectScene(${i})" style="width:${pct}%;background:var(--accent);color:var(--accent-ink)">Endcard</div>`
      : `<div class="mt-person hidden" onclick="selectScene(${i})" style="width:${pct}%;opacity:.2"></div>`;
  }).join('');

  return `
    <div class="nle-scroll">
      <div class="nle-canvas" id="nleCanvas" style="width:${timelineZoom * 100}%">
        <div class="nle-ruler-row">
          <div class="nle-corner">
            <div>
              <div class="nle-tc" id="nleTimecode">${fmtTc(playheadSec)}</div>
              <div class="nle-frames" id="nleFrames">${Math.round(playheadSec * 30)}f</div>
            </div>
            <div style="display:flex;align-items:center;gap:2px">
              <button type="button" class="mt-eye" onclick="setTimelineZoom(Math.max(1,timelineZoom-0.5))" title="Diminuir zoom">${ICONS.zoomOut}</button>
              <input id="nleZoomRange" type="range" min="1" max="4" step="0.5" value="${timelineZoom}" oninput="setTimelineZoom(this.value)" style="width:34px">
              <button type="button" class="mt-eye" onclick="setTimelineZoom(Math.min(4,timelineZoom+0.5))" title="Aumentar zoom">${ICONS.zoomIn}</button>
            </div>
          </div>
          <div class="nle-ruler" id="nleRuler" onmousedown="startPlayheadScrub(event)">${ticks.join('')}</div>
        </div>
        <div class="nle-tracks-wrap">
          <div class="nle-playhead-overlay">
            <div class="nle-inout-band" id="nleInOutBand" style="${inOutStyle}"></div>
            <div class="nle-playhead" id="nlePlayhead" style="left:${phPct}%"></div>
          </div>
          <div id="mtRow-scenes" class="mt-row ${hiddenTracks.scenes ? 'dimmed' : ''}">
            <div class="mt-lbl">${eyeBtn('scenes')} <span>Cenas</span></div>
            <div class="timeline-track">${segs}${gaps}</div>
          </div>
          <div id="mtRow-beats" class="mt-row">
            <div class="mt-lbl sub">${beatLaneLabel()}</div>
            ${renderBeatLane(dur)}
          </div>
          <div id="mtRow-video" class="mt-row ${hiddenTracks.video ? 'dimmed' : ''}">
            <div class="mt-lbl sub">${eyeBtn('video')} <span>Vídeo</span><span class="mt-sub" title="${escHtml(recName)}">${escHtml(recName)}</span></div>
            <div class="nle-filmstrip" onmousedown="startPlayheadScrub(event)">${filmHtml}</div>
          </div>
          <div id="mtRow-captions" class="mt-row ${hiddenTracks.captions ? 'dimmed' : ''}">
            <div class="mt-lbl sub">${eyeBtn('captions')} <span>Legendas</span></div>
            <div class="nle-captions-lane">${capHtml}</div>
          </div>
          <div id="mtRow-person" class="mt-row ${hiddenTracks.person ? 'dimmed' : ''}">
            <div class="mt-lbl sub">${eyeBtn('person')} <span>Pessoa</span></div>
            <div class="mt-lane">${personSegs}</div>
          </div>
          <div id="mtRow-audio" class="mt-row ${hiddenTracks.audio ? 'dimmed' : ''}">
            <div class="mt-lbl">${eyeBtn('audio')} <span>Áudio</span><span class="mt-sub" id="nleVolVal">${nleVolume.toFixed(2)}</span></div>
            <div class="mt-wave" onmousedown="startPlayheadScrub(event)">${waveHtml}${punches}</div>
          </div>
          <div class="mt-row">
            <div class="mt-lbl sub"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value="${nleVolume}" oninput="setNleVolume(this.value)" style="width:66px;margin-left:auto"></div>
            <div class="mt-lane" style="height:18px;background:#0a0b0d">${endcardSegs}</div>
          </div>
        </div>
      </div>
    </div>
    <div class="tl-legend num">
      <span>${scenes.length} cenas em ${dur.toFixed(1)}s</span>
      <span style="color:var(--accent)">${(draftPunchIns.length ? draftPunchIns : (v.punchIns || [])).length} zooms</span>
      <span>${caps.length} legendas</span>
      ${(qa?.longGaps || []).length ? '<span style="color:var(--err)">' + qa.longGaps.length + ' janela(s) > 3,5s</span>' : '<span style="color:var(--ok)">Sem janelas estáticas</span>'}
    </div>`;
}

function renderVisualQa(qa, aq) {
  const kpis = `
    <div class="qa-grid">
      <div class="kpi ${qa.pass === true ? 'ok' : qa.pass === false ? 'warn' : ''}"><div class="k">Status ritmo</div><div class="v">${qa.pass === true ? 'Aprovado' : qa.pass === false ? 'Atenção' : 'Sem QA'}</div></div>
      <div class="kpi ${qa.firstChangeSec <= 1.5 ? 'ok' : qa.firstChangeSec ? 'warn' : ''}"><div class="k">1ª mudança</div><div class="v">${qa.firstChangeSec != null ? qa.firstChangeSec + 's' : 'n/d'}</div></div>
      <div class="kpi ${qa.maxGap?.span <= 3.5 ? 'ok' : qa.maxGap ? 'warn' : ''}"><div class="k">Maior janela</div><div class="v">${qa.maxGap ? qa.maxGap.span + 's' : 'n/d'}</div></div>
      <div class="kpi"><div class="k">Ritmo (beats/m)</div><div class="v">${qa.beatsPerMin ?? 'n/d'}</div></div>
      <div class="kpi ${qa.onBeatPct == null ? '' : qa.onBeatPct >= 50 ? 'ok' : 'warn'}"><div class="k">Na batida (${qa.beatSource === 'musica' ? (qa.bpm + ' BPM') : 'fala'})</div><div class="v">${qa.onBeatPct != null ? qa.onBeatPct + '%' : 'n/d'}</div></div>
      <div class="kpi ${aq.clipping === false ? 'ok' : aq.clipping ? 'err' : ''}"><div class="k">Áudio master</div><div class="v">${aq.integrated_lufs != null ? aq.integrated_lufs + ' LUFS' : 'Original'}</div></div>
      <div class="kpi ${qa.safeZoneStatus === 'ok' ? 'ok' : qa.safeZoneStatus ? 'warn' : ''}"><div class="k">Zonas seguras</div><div class="v">${qa.safeZoneStatus === 'ok' ? 'OK' : qa.safeZoneStatus ? 'Atenção' : 'n/d'}</div></div>
    </div>`;
  const alerts = [
    ...(qa.warnings || []).map((w) => `<li class="warn">${escHtml(w)}</li>`),
    ...(qa.safeZoneNotes || []).map((n) => `<li>${escHtml(n)}</li>`),
    ...(aq.clipping ? ['<li class="warn">Alerta: clipping detectado no áudio masterizado (' + aq.true_peak_dbfs + ' dBFS).</li>'] : [])
  ];
  const off = (qa.offBeat || []).slice(0, 6);
  const fixes = `<div class="cs-fixes">
      <button type="button" class="sm" onclick="snapAllToBeats()" ${beatTimes().length ? '' : 'disabled'}>Encaixar cortes e zooms nas batidas</button>
      ${off.length ? '<span class="cs-hint">Fora da batida:</span>' + off.map((o) => `<button type="button" class="cmd-chip" onclick="seekTo(${o.t},true)" title="${escHtml(o.kind)} ${escHtml(o.label)}: a ${o.dist}s da batida ${o.beat}s">${o.t}s</button>`).join('') : ''}
    </div>`;
  return kpis + fixes + (alerts.length ? '<ul class="alert-list">' + alerts.join('') + '</ul>' : '<p style="margin:8px 0 0;font-size:13px;color:var(--ok)">Nenhum alerta de ritmo, áudio ou zona segura.</p>');
}

function renderDetail() {
  const pane = document.getElementById('detailPane');
  if (!currentDetail) {
    pane.innerHTML = `<div class="empty">Selecione um projeto à esquerda ou comece pela Central de criação.<br><br><button type="button" class="accent-btn" onclick="setAppView('clone')">Abrir Clonar Vídeo</button></div>`;
    return;
  }
  const d = currentDetail, s = d.summary || {}, v = d.video || {}, qa = d.qaRhythm || {}, aq = d.audioQa || {};
  const next = s.nextStep || { action: 'build', label: 'Construir composição', step: 3 };
  const brandOpts = brands.map((b) => `<option value="${b.id}" ${b.id === (v.brand || 'kaiketsu') ? 'selected' : ''}>${escHtml(b.name)}</option>`).join('');
  const curAudioPreset = v.audioPreset || 'editorial';
  const audioOpts = ['editorial', 'anuncio', 'dinamico', 'podcast'].map((p) =>
    `<option value="${p}" ${p === curAudioPreset ? 'selected' : ''}>Preset: ${p}</option>`
  ).join('');
  const mp4Exports = (d.exports || []).filter((f) => f.endsWith('.mp4'));

  const tabBodyHtml = activeTab === 'scenes'
    ? renderSceneEditor()
    : activeTab === 'captions'
      ? renderCaptionEditor()
      : activeTab === 'media'
        ? renderMediaTab(d)
        : activeTab === 'qa'
          ? renderVisualQa(qa, aq)
          : `<pre>${escHtml({
              direction: d.directionMd || 'Rode Transcrever para gerar DIRECAO.md.',
              safe: d.safeZones ? JSON.stringify(d.safeZones, null, 2) : 'Clique em Auto Enquadrar para gerar safe-zones.json.',
              json: JSON.stringify(v, null, 2)
            }[activeTab] || '')}</pre>`;

  const videoSrc = selectedExport
    ? `/api/media/${encodeURIComponent(d.slug)}/exports/${encodeURIComponent(selectedExport)}`
    : (v.recording ? `/api/media/${encodeURIComponent(d.slug)}/${String(v.recording).split('/').map(encodeURIComponent).join('/')}` : '');

  const showFacelessHint = playerMode !== 'studio' && !selectedExport && Boolean(v.faceless) && dismissedStageHintSlug !== d.slug;
  const showRawVideoRibbon = playerMode !== 'studio' && !selectedExport && !v.faceless && draftScenes.length > 0 && dismissedStageHintSlug !== d.slug;
  const pe = d.planoEstilo;
  const hasCaps = (v.captions || []).length > 0;
  const styleBannerHtml = pe && !pe.aplicado
    ? `<div class="insp-promo cr-style-banner"><span><b>Estilo ${escHtml(pe.tipo)}</b> pronto para aplicar${hasCaps ? '.' : ': primeiro transcreva a gravação.'}</span>${hasCaps
        ? `<button type="button" class="primary sm" onclick="runAction('apply-style')">Aplicar estilo</button>`
        : `<button type="button" class="primary sm" onclick="runAction('transcribe')">Transcrever</button>`}</div>`
    : '';
  const stageOverlayHtml = showFacelessHint
    ? `<div class="rm-stage-guide">
         <div class="rm-stage-guide-card">
           <div class="rm-stage-guide-badge">Próximo passo</div>
           <h4>Voz e ${draftScenes.length} cena${draftScenes.length === 1 ? '' : 's'} pronta${draftScenes.length === 1 ? '' : 's'}</h4>
           <p>Este vídeo é sem câmera, então o Player NLE reproduz apenas a voz enquanto o MP4 não for gerado. Abra o Studio Ao Vivo para ver as cenas animadas e legendas agora, ou exporte o MP4 final.</p>
           <div class="rm-stage-guide-actions">
             <button type="button" class="primary" onclick="openLiveStudio()">Ver cenas no Studio Ao Vivo</button>
             <button type="button" class="btn-subtle" onclick="runAction('render')">Exportar MP4 agora</button>
           </div>
           <button type="button" class="rm-stage-guide-dismiss" onclick="dismissStageHint('${escHtml(d.slug)}')">Ocultar aviso (ouvir só a voz)</button>
         </div>
       </div>`
    : (showRawVideoRibbon
        ? `<div class="rm-stage-ribbon">
             <span><b>Gravação bruta</b> · As ${draftScenes.length} cenas animadas aparecem no Studio Ao Vivo ou no MP4 final</span>
             <button type="button" class="primary" style="height:22px;padding:0 9px;font-size:11px" onclick="openLiveStudio()">Ver no Studio</button>
             <button type="button" class="icon-btn" style="width:20px;height:20px;font-size:12px" onclick="dismissStageHint('${escHtml(d.slug)}')" title="Fechar aviso">×</button>
           </div>`
        : '');

  const playerHtml = playerMode === 'studio'
    ? (studioUp
        ? `<div class="rm-stage" style="padding:0"><iframe id="studioIframe" src="http://localhost:4567" style="width:100%;height:100%;border:none"></iframe></div>`
        : `<div class="rm-stage"><div class="empty" style="padding:20px">Servidor do Studio (:4567) está parado.<br><br><button type="button" class="primary" onclick="runAction('preview')">Iniciar Studio Ao Vivo</button></div></div>`)
    : (videoSrc
        ? `<div class="rm-stage"><video id="nleVideo" preload="metadata" src="${videoSrc}" onclick="toggleNlePlay()"></video>${stageOverlayHtml}</div>`
        : `<div class="rm-stage"><div class="empty" style="padding:20px">Nenhum vídeo carregado ainda.<br><br><button type="button" class="primary" onclick="runAction('render')">Renderizar MP4</button></div></div>`);

  const thread = getChatThread(d.slug);
  const curScene = draftScenes[selectedSceneIdx];
  const curSceneLabel = curScene ? ('Cena ' + (selectedSceneIdx + 1) + ' · ' + (SCENE_LABELS[curScene.type] || curScene.type)) : 'Nenhuma cena';

  const chatMessagesHtml = thread.length
    ? thread.map((m) => m.role === 'user'
        ? `<div class="rm-msg user">${escHtml(m.text)}</div>`
        : `<div class="rm-msg ai">
             ${m.provider ? `<div class="rm-msg-meta"><span class="pill" style="padding:2px 8px;font-size:11px">${escHtml(m.provider)}</span></div>` : ''}
             <div>${m.pending ? '<span class="spinner" style="margin-right:6px"></span>' : ''}${escHtml(m.text)}</div>
             ${(m.updatedScenes || m.updatedKeywords) ? `<div class="rm-msg-card">
               ${m.updatedScenes ? '<span class="pill ok">Cenas atualizadas</span>' : ''}
               ${m.updatedKeywords ? '<span class="pill ok">Legendas atualizadas</span>' : ''}
               <button type="button" class="sm" onclick="setTab('scenes')">Ver no Inspetor</button>
               <button type="button" class="primary sm" onclick="runAction('render')">Render MP4</button>
             </div>` : ''}
           </div>`).join('')
    : `<div class="rm-msg ai">
         <div class="rm-msg-meta"><span class="pill ok">Assistente NLE</span> <span>${escHtml(curSceneLabel)}</span></div>
         <div>Projeto <b>${escHtml(d.slug)}</b> com <b>${draftScenes.length} cenas</b> em <b>${Number(v.duration || 0).toFixed(1)}s</b>. Peça qualquer ajuste nas cenas, zooms, cenário 3D ou legendas.</div>
         <div class="cmd-chips" style="margin-top:6px">
           <button type="button" class="cmd-chip" onclick="runQuickCommand('cena sob medida')">Cena sob medida (IA)</button>
           <button type="button" class="cmd-chip" onclick="openInspirations()">Inspirações</button>
           <button type="button" class="cmd-chip" onclick="runQuickCommand('coloca a cena atual em 3d')">Colocar cena em 3D</button>
           <button type="button" class="cmd-chip" onclick="runQuickCommand('coloca a cena atual em tela dividida')">Tela dividida</button>
           <button type="button" class="cmd-chip" onclick="runQuickCommand('adiciona zoom aqui')">+ Zoom no cursor</button>
           <button type="button" class="cmd-chip" onclick="runQuickCommand('adiciona endcard no final')">+ Endcard</button>
           <button type="button" class="cmd-chip" onclick="runQuickCommand('gerar recorte')">Gerar Recorte IA</button>
           <button type="button" class="cmd-chip" onclick="runQuickCommand('render')">Render MP4</button>
         </div>
       </div>`;

  const aiList = Array.isArray(d.aiProviders) ? d.aiProviders : [];
  if (!selectedAiProvider && aiList.length) selectedAiProvider = aiList[0].id;
  const aiSelectHtml = aiList.length
    ? `<select id="aiProviderSel" onchange="setAiProvider(this.value)" title="Motor de IA" style="padding:3px 8px;font-size:11.5px;border-radius:6px">
         ${aiList.map((p) => `<option value="${escHtml(p.id)}" ${selectedAiProvider===p.id?'selected':''}>IA: ${escHtml(p.label)}</option>`).join('')}
         <option value="local" ${selectedAiProvider==='local'?'selected':''}>IA: Modo Local</option>
       </select>`
    : '<span class="pill" style="font-size:11px;padding:2px 8px">IA: Modo Local</span>';

  const inspectorTabs = [
    ['scenes', 'Editor de Cenas'],
    ['captions', 'Legendas'],
    ['media', 'Mídia'],
    ['qa', 'QA'],
    ['direction', 'Direção'],
    ['safe', 'Zonas'],
    ['json', 'JSON']
  ];

  const leftBodyHtml = leftMode === 'chat'
    ? `<div class="rm-chat-wrap">
         <div class="rm-chat-feed" id="rmChatFeed">${chatMessagesHtml}</div>
         <div class="rm-composer-wrap">
           <div class="rm-composer">
             <input id="nleCmdInput" type="text" placeholder="Peça uma edição no vídeo..." onkeydown="if(event.key==='Enter')runQuickCommand()">
             <div class="rm-composer-foot">
               <div class="btn-row" style="gap:6px">
                 <button type="button" class="sm" onclick="setTab('scenes')">${escHtml(curSceneLabel)}</button>
                 ${aiSelectHtml}
               </div>
               <button type="button" class="rm-send-btn" onclick="runQuickCommand()" title="Enviar comando" aria-label="Enviar">${ICONS.send}</button>
             </div>
           </div>
         </div>
       </div>`
    : leftMode === 'inspector'
      ? `<div class="rm-inspector-wrap">
           <div class="tabs" role="tablist" aria-label="Ferramentas do inspetor">
             ${inspectorTabs.map(([id, lbl]) => `<button type="button" role="tab" aria-selected="${activeTab===id}" class="tab ${activeTab===id?'active':''}" onclick="setTab('${id}')">${lbl}</button>`).join('')}
           </div>
           <div>${tabBodyHtml}</div>
         </div>`
      : `<div class="rm-inspector-wrap">
           <div class="btn-row" style="justify-content:space-between">
             <span style="font-size:13px;font-weight:500">Próximo passo: ${escHtml(next.label)}</span>
             <button type="button" class="primary sm" onclick="runAction('${next.action}')">Executar etapa ${next.step}/5</button>
           </div>
           <div class="stepper">
             <div class="step-box ${s.hasTranscript ? 'done' : next.step===1 ? 'current' : ''}">
               <div class="step-head"><span>1. Fala e transcrição</span><span>${s.hasTranscript ? 'Concluído' : 'Pendente'}</span></div>
               <div class="step-actions">
                 <button type="button" onclick="runAction('trim-silence')">Cortar silêncios</button>
                 <button type="button" onclick="runAction('transcribe')">Transcrever</button>
               </div>
             </div>
             <div class="step-box ${s.hasAutoFraming ? 'done' : next.step===2 ? 'current' : ''}">
               <div class="step-head"><span>2. Enquadramento e marca</span><span>${s.hasAutoFraming ? 'Concluído' : 'Pendente'}</span></div>
               <div class="step-actions">
                 <button type="button" onclick="runAction('frame-auto')">Auto enquadrar</button>
                 <select id="brandSel">${brandOpts}</select>
                 <button type="button" onclick="runAction('brand-apply',{brand:document.getElementById('brandSel').value})">Aplicar marca</button>
                 <button type="button" class="ghost sm" onclick="openBrandModal(document.getElementById('brandSel').value)">Editar</button>
                 <button type="button" class="ghost sm" onclick="openBrandModal()">+ Novo</button>
               </div>
             </div>
             <div class="step-box ${s.qaPass ? 'done' : next.step===3 ? 'current' : ''}">
               <div class="step-head"><span>3. Cenas e ritmo</span><span>${s.qaPass ? 'Aprovado' : 'Pendente'}</span></div>
               <div class="step-actions">
                 <button type="button" onclick="runAction('draft-scenes')">Rascunhar</button>
                 <button type="button" onclick="runAction('sync')">Sync Studio</button>
                 <button type="button" onclick="runAction('build')">Build</button>
                 <button type="button" onclick="runAction('qa-rhythm')">QA</button>
                 <button type="button" onclick="runAction('approve-plan')">${d.plano?.approved ? 'Plano aprovado' : 'Aprovar plano'}</button>
               </div>
             </div>
             <div class="step-box ${s.audioLufs != null ? 'done' : next.step===4 ? 'current' : ''}">
               <div class="step-head"><span>4. Áudio e prévia</span><span>${s.audioLufs != null ? 'Masterizado' : 'Pendente'}</span></div>
               <div class="step-actions">
                 <select id="audioPresetSel">${audioOpts}</select>
                 <button type="button" onclick="runAction('audio-master',{preset:document.getElementById('audioPresetSel').value})">Masterizar</button>
                 <button type="button" onclick="runAction('build',{safeZones:'all'})">Zonas seguras</button>
               </div>
             </div>
             <div class="step-box ${s.exportsCount ? 'done' : next.step===5 ? 'current' : ''}">
               <div class="step-head"><span>5. Entrega final</span><span>${s.exportsCount ? 'Exportado' : 'Pendente'}</span></div>
               <div class="step-actions">
                 <button type="button" class="primary" onclick="runAction('render')">Render MP4</button>
                 <button type="button" onclick="runAction('export-zip')">Exportar ZIP</button>
                 <button type="button" class="ghost" onclick="runAction('stop')">Parar prévia</button>
               </div>
             </div>
           </div>
           <details class="console-wrap" open>
             <summary><span>Console de execução (${jobProgress}%)</span><span style="font-size:11.5px;color:var(--muted)">Tempo real (SSE)</span></summary>
             <div class="progress-wrap"><div class="progress-fill" id="jobProgFill" style="width:${jobProgress}%"></div></div>
             <div class="console-out" id="consoleOut"></div>
           </details>
         </div>`;

  pane.innerHTML = `
    <div class="rm-workspace">
      <div class="rm-left">
        <div class="rm-pane-head">
          <span class="rm-pane-title" title="${escHtml(d.slug)}">${escHtml(d.slug)}</span>
          <div class="rm-mode-seg">
            <button type="button" class="rm-mode-btn ${leftMode==='chat'?'active':''}" onclick="setLeftMode('chat')">Chat IA</button>
            <button type="button" class="rm-mode-btn ${leftMode==='inspector'?'active':''}" onclick="setLeftMode('inspector')">Inspetor</button>
            <button type="button" class="rm-mode-btn ${leftMode==='pipeline'?'active':''}" onclick="setLeftMode('pipeline')">Etapas</button>
          </div>
        </div>
        ${styleBannerHtml}
        ${renderVersionBar(d, v)}
        ${leftBodyHtml}
      </div>

      <div class="rm-right">
        <div class="rm-studio-bar">
          <div class="rm-crumb">
            <span>${escHtml(v.brand || 'kaiketsu')}</span>
            <span>/</span>
            <b title="${escHtml(d.slug)}">${escHtml(d.slug)}</b>
            <span class="crumb-dur num">· ${Number(v.duration || 0).toFixed(1)}s</span>
          </div>
          <div class="btn-row">
            ${!selectedExport
              ? `<button type="button" class="rm-next-pill" onclick="${playerMode==='studio' ? `runAction('render')` : `openLiveStudio()`}" title="Próximo passo recomendado">${playerMode==='studio' ? 'Próximo passo: Exportar MP4' : 'Próximo passo: Ver cenas no Studio Ao Vivo'}</button>`
              : `<span class="rm-next-pill done">MP4 pronto</span>`}
            <div class="rm-mode-seg">
              <button type="button" class="rm-mode-btn ${playerMode==='exports'?'active':''}" onclick="playerMode='exports';renderDetail()">Player NLE</button>
              <button type="button" class="rm-mode-btn ${playerMode==='studio'?'active':''}" onclick="playerMode='studio';refreshStudioStatus().then(renderDetail)">Studio Ao Vivo ${studioUp ? '●' : ''}</button>
            </div>
            ${mp4Exports.length ? `<select onchange="pickExport(this.value)" style="height:28px;padding:0 22px 0 8px;font-size:11.5px;max-width:168px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${mp4Exports.map((f) => `<option value="${escHtml(f)}" ${f===selectedExport?'selected':''}>${escHtml(f)}</option>`).join('')}</select>
            <a class="btn-link" style="height:28px;padding:0 9px;font-size:11.5px;white-space:nowrap" href="/api/media/${encodeURIComponent(d.slug)}/exports/${encodeURIComponent(selectedExport)}" download>Baixar</a>` : ''}
            ${playerMode==='studio' && studioUp ? `<button type="button" class="icon-btn" onclick="document.getElementById('studioIframe').src='http://localhost:4567/?t='+Date.now()" title="Recarregar Studio">${ICONS.refresh}</button>` : ''}
            <button type="button" class="rm-danger-btn" onclick="deleteProject('${escHtml(d.slug)}')" title="Excluir projeto ${escHtml(d.slug)}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
              Excluir
            </button>
          </div>
        </div>

        ${playerHtml}

        <div class="rm-transport">
          <div class="rm-transport-grp">
            <select class="rm-tsel" onchange="setNleStageScale(this.value)" title="Escala da prévia">
              <option value="fit" ${nleStageScale==='fit'?'selected':''}>Ajustar</option>
              <option value="0.5" ${nleStageScale==='0.5'?'selected':''}>50%</option>
              <option value="0.75" ${nleStageScale==='0.75'?'selected':''}>75%</option>
              <option value="1" ${nleStageScale==='1'?'selected':''}>100%</option>
            </select>
            <select class="rm-tsel" onchange="setNleSpeed(this.value)" title="Velocidade">
              <option value="0.5" ${nleSpeed===0.5?'selected':''}>0.5x</option>
              <option value="1" ${nleSpeed===1?'selected':''}>1x</option>
              <option value="1.5" ${nleSpeed===1.5?'selected':''}>1.5x</option>
              <option value="2" ${nleSpeed===2?'selected':''}>2x</option>
            </select>
            <span id="nleActiveCap" style="font-size:12px;color:var(--accent);font-weight:500;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Sem legenda</span>
          </div>
          <div class="rm-transport-grp">
            <button type="button" id="nleLoopBtn" class="rm-tbtn ${nleLoop?'active':''}" onclick="toggleNleLoop()" title="Repetir">${ICONS.loop}</button>
            <button type="button" id="nleMuteBtn" class="rm-tbtn ${nleMuted?'active':''}" onclick="toggleNleMute()" title="Silenciar">${nleMuted ? ICONS.volOff : ICONS.volOn}</button>
            <button type="button" id="nleInOutBtn" class="rm-tbtn ${inOutEnabled?'active':''}" onclick="toggleInOutRange()" title="Loop na cena atual"><svg class="ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4H5v16h3"/><path d="M16 4h3v16h-3"/></svg></button>
            <button type="button" class="rm-tbtn" onclick="seekTo(0,true)" title="Início">${ICONS.skipBack}</button>
            <button type="button" class="rm-tbtn" onclick="stepFrame(-1)" title="Voltar 1 quadro">${ICONS.stepPrev}</button>
            <button type="button" class="rm-play-btn" id="nlePlayBtn" onclick="toggleNlePlay()" title="Reproduzir ou pausar (Espaço)">${ICONS.play}</button>
            <button type="button" class="rm-tbtn" onclick="stepFrame(1)" title="Avançar 1 quadro">${ICONS.stepNext}</button>
            <button type="button" class="rm-tbtn" onclick="seekTo(getTimelineDuration(),true)" title="Final">${ICONS.skipFwd}</button>
            <button type="button" id="nleSnapBtn" class="rm-tbtn ${snapEnabled?'active':''}" onclick="toggleSnap()" title="Snap nos cortes">${ICONS.magnet}</button>
            <button type="button" class="rm-tbtn" onclick="splitSceneAtPlayhead()" title="Dividir cena no cursor (S)">${ICONS.scissors}</button>
            <button type="button" class="rm-tbtn" onclick="toggleStageFullscreen()" title="Tela cheia">${ICONS.expand}</button>
          </div>
          <div class="rm-transport-grp">
            <button type="button" class="primary sm" onclick="runAction('render')">Exportar MP4</button>
          </div>
        </div>

        <div class="rm-timeline">
          <div class="rm-tl-bar">
            <div class="btn-row" style="gap:8px">
              <span style="font-size:12px;font-weight:500;color:var(--fg-2)">Timeline NLE</span>
              <span id="nleZoomVal" class="pill num" style="padding:2px 8px;font-size:11px">${timelineZoom}x</span>
            </div>
            <div class="btn-row" style="gap:6px">
              ${scenesDirty ? '<button type="button" class="primary sm" onclick="saveScenesNow()" title="Cmd+S / Ctrl+S">Salvar alterações *</button>' : ''}
              <button type="button" class="sm" onclick="chooseLayerEffect(playheadSec)">+ Efeito aqui</button>
              <button type="button" class="sm" onclick="addPunchInAtPlayhead()">+ Zoom</button>
              ${(d.assets || []).includes('assets/cutout-packed.mp4') || v.cutout ? '<span class="pill ok" style="font-size:11px;padding:2px 8px">Recorte IA pronto</span>' : '<button type="button" class="sm" onclick="runAction(\'cutout-auto\')">Recorte IA</button>'}
              ${d.syncState?.hasEdits ? '<span class="pill warn" style="font-size:11px;padding:2px 8px">Sync pendente</span>' : '<span class="pill ok" style="font-size:11px;padding:2px 8px">Sincronizado</span>'}
            </div>
          </div>
          <div class="rm-tl-body">${renderTimeline(v, qa, d)}</div>
        </div>
      </div>
    </div>`;

  const feedEl = document.getElementById('rmChatFeed');
  if (feedEl) feedEl.scrollTop = feedEl.scrollHeight;
  const cEl = document.getElementById('consoleOut');
  if (cEl) cEl.textContent = logText;
  bindNlePlayer();
  if (busy) setBusy(true);
  if (document.querySelector('canvas.cs-thumb')) requestAnimationFrame(csPaintThumbs);
}

// ---------- Cena sob medida (type: "codigo"), galeria de movimentos e grade de batidas ----------
let codeLab = { key: '', code: '', seals: [], resumo: '', batidas: [], pedido: '', receitaId: '', inspiracaoSlug: '', inspiracaoAutor: '', galeria: 'receitas', ajuste: '', generating: false, error: '', provider: '', kitOpts: null, previewT: 0, playing: false };
let recipesData = null, recipesLoading = false, csKitFactory = null, csFontBuf = null;
let beatSnapEnabled = true;
const thumbCache = new Map();

function csScene() { const s = draftScenes[selectedSceneIdx]; return s && s.type === 'codigo' ? s : null; }
function csKeyFor(s) { return currentSlug + '|' + selectedSceneIdx + '|' + s.start + '|' + s.end + '|' + (s.src || ''); }

async function ensureRecipes() {
  if (recipesData || recipesLoading) return recipesData;
  recipesLoading = true;
  try {
    recipesData = await api('/api/code-scene/recipes');
    csKitFactory = new Function(recipesData.runtime + '\nreturn __csKit;')();
  } catch { recipesData = { receitas: [], runtime: '' }; }
  recipesLoading = false;
  renderDetail();
  return recipesData;
}
async function ensureFontBuffer() {
  if (csFontBuf) return csFontBuf;
  try { csFontBuf = await (await fetch('/api/assets/manrope.ttf')).arrayBuffer(); } catch { csFontBuf = null; }
  return csFontBuf;
}

function sceneWordsLocal(s) {
  const caps = draftCaptions.length ? draftCaptions : (currentDetail?.captions || []);
  const st = Number(s.start), en = Number(s.end);
  return caps.flatMap((g) => g.words || [])
    .filter((w) => Number(w.start) >= st - 0.01 && Number(w.start) < en)
    .map((w) => ({ word: String(w.word || '').trim(), t: Math.round((Number(w.start) - st) * 1000) / 1000, fim: Math.round((Number(w.end) - st) * 1000) / 1000 }));
}
function scenePalette() {
  const th = { background: '#171b1a', foreground: '#f4f0e6', accent: '#eec66d', secondary: '#a5c3b3', ...(currentDetail?.video?.theme || {}) };
  return { fundo: th.background, texto: th.foreground, destaque: th.accent, apoio: th.secondary };
}
function localKitOpts(s) {
  const chapters = (currentDetail?.video?.chapters || []).length;
  return { w: 952, h: 1080 - 150 - (chapters ? 120 : 70), d: Math.round((Number(s.end) - Number(s.start)) * 100) / 100, palette: scenePalette(), words: sceneWordsLocal(s) };
}

// Ordena as receitas pelo que a fala da cena sugere (número, comparação, etapas, abertura).
function rankRecipes(s) {
  const list = recipesData?.receitas || [];
  const text = sceneWordsLocal(s).map((w) => w.word.toLowerCase()).join(' ');
  const want = new Set();
  if (/\d/.test(text)) want.add('numero');
  if (/\b(antes|depois|versus|contra|melhor|pior|em vez)\b/.test(text)) want.add('comparacao');
  if (/\b(primeiro|segundo|terceiro|passo|etapa|depois|então|fase)\b/.test(text)) { want.add('processo'); want.add('etapas'); }
  if (selectedSceneIdx === 0) { want.add('gancho'); want.add('abertura'); }
  if (selectedSceneIdx === draftScenes.length - 1) { want.add('cta'); want.add('conclusao'); }
  const score = (r) => (r.quandoUsar || []).filter((q) => want.has(q)).length;
  return [...list].map((r, i) => ({ r, i, sc: score(r) })).sort((a, b) => b.sc - a.sc || a.i - b.i).map((x) => ({ ...x.r, sugerida: x.sc > 0 }));
}

function sealsHtml(seals) {
  if (!seals?.length) return '<p class="cs-hint">Os selos aparecem quando houver uma animação para testar.</p>';
  return '<div class="cs-seals">' + seals.map((x) => `<span class="cs-seal ${x.ok ? 'ok' : (x.critical ? 'err' : 'warn')}" title="${escHtml(x.detail || '')}">${x.ok ? '✓' : (x.critical ? '✕' : '!')} ${escHtml(x.label)}</span>`).join('') + '</div>';
}

function renderCodeLab(s) {
  if (!recipesData) { ensureRecipes(); return '<div class="empty" style="padding:14px">Carregando receitas de movimento...</div>'; }
  const key = csKeyFor(s);
  if (codeLab.key !== key) {
    const saved = s.src ? (currentDetail?.codeScenes || {})[s.src] || '' : '';
    codeLab = { ...codeLab, key, code: saved, seals: [], resumo: '', batidas: Array.isArray(s.batidas) ? s.batidas : [], error: '', provider: '', pedido: s.pedido || sceneWordsLocal(s).map((w) => w.word).join(' '), receitaId: s.receita || '', inspiracaoSlug: s.inspiracao?.slug || '', inspiracaoAutor: s.inspiracao?.autor || '', ajuste: '', previewT: Math.min(1.5, (Number(s.end) - Number(s.start)) / 2), playing: false };
    if (saved) csCheck(saved);
  }
  const ranked = rankRecipes(s);
  const cards = ranked.map((r) => `
    <button type="button" class="cs-card ${codeLab.receitaId === r.id ? 'active' : ''}" onclick="csPickRecipe('${escHtml(r.id)}')" onmouseenter="csThumbPlay(this,'${escHtml(r.id)}')" onmouseleave="csThumbStop(this,'${escHtml(r.id)}')" title="${escHtml(r.resumo || '')}">
      <canvas class="cs-thumb" data-recipe="${escHtml(r.id)}" width="476" height="430"></canvas>
      <span class="cs-card-name">${escHtml(r.nome)}</span>
      ${r.sugerida ? '<span class="cs-card-tag">sugerida</span>' : ''}
    </button>`).join('');
  const recipe = (recipesData.receitas || []).find((r) => r.id === codeLab.receitaId);
  const savedCode = s.src ? (currentDetail?.codeScenes || {})[s.src] : '';
  const isSaved = Boolean(s.src && savedCode && savedCode.trim() === codeLab.code.trim());
  const blocked = codeLab.seals.some((x) => x.critical && !x.ok);
  const aiList = Array.isArray(currentDetail?.aiProviders) ? currentDetail.aiProviders : [];
  const dur = Number(s.end) - Number(s.start);
  return `<div class="cs-lab">
    <div class="cs-head">
      <div class="tabs cs-tabs" role="tablist">
        <button type="button" role="tab" class="tab ${codeLab.galeria !== 'inspiracoes' ? 'active' : ''}" aria-selected="${codeLab.galeria !== 'inspiracoes'}" onclick="setCodeGallery('receitas')">Receitas (${(recipesData.receitas || []).length})</button>
        <button type="button" role="tab" class="tab ${codeLab.galeria === 'inspiracoes' ? 'active' : ''}" aria-selected="${codeLab.galeria === 'inspiracoes'}" onclick="setCodeGallery('inspiracoes')">Inspirações (vídeos reais)</button>
      </div>
      <span class="cs-hint">${codeLab.galeria === 'inspiracoes' ? 'Vídeos reais feitos com IA: escolha um estilo para a IA recriar com a sua marca.' : 'Passe o mouse para ver o movimento. As sugeridas combinam com a fala desta cena.'}</span>
    </div>
    ${codeLab.galeria === 'inspiracoes' ? renderInspirations() : `<div class="cs-gallery">${cards}</div>`}
    ${codeLab.galeria !== 'inspiracoes' && recipe ? `<div class="cs-recipe"><b>${escHtml(recipe.nome)}</b><ul>${(recipe.regras || []).map((x) => `<li>${escHtml(x)}</li>`).join('')}</ul>${(recipe.inspiradoEm || []).length ? `<span class="cs-hint">Inspirado em: ${recipe.inspiradoEm.map((u, i) => `<a href="${escHtml(u)}" target="_blank" rel="noopener noreferrer">post ${i + 1}</a>`).join(', ')}</span>` : ''}</div>` : ''}
    <div class="cs-main">
      <div class="cs-preview">
        ${codeLab.code ? `<iframe id="csFrame" class="cs-frame" sandbox="allow-scripts" title="Prévia da cena sob medida" srcdoc="${escHtml(csFrameDoc())}" onload="csFrameInit()"></iframe>` : `<div class="cs-empty"><p>Escolha uma receita e clique em <b>Criar com IA</b>, ou em <b>Usar a receita</b> para começar sem IA.</p></div>`}
        <div class="cs-scrub">
          <button type="button" class="sm" onclick="csTogglePlay()" ${codeLab.code ? '' : 'disabled'}>${codeLab.playing ? 'Pausar' : 'Tocar'}</button>
          <input id="csScrub" type="range" min="0" max="${dur.toFixed(2)}" step="0.01" value="${codeLab.previewT}" oninput="csSeek(Number(this.value), true)" ${codeLab.code ? '' : 'disabled'}>
          <span id="csTime" class="num">${codeLab.previewT.toFixed(2)}s</span>
        </div>
        ${(codeLab.batidas || []).length ? `<div class="cs-beats">${codeLab.batidas.map((b) => `<span style="left:${(b / dur) * 100}%" title="Mudança em ${b}s"></span>`).join('')}</div>` : ''}
      </div>
      <div class="cs-side">
        ${codeLab.inspiracaoSlug ? `<div class="insp-chosen"><span>Inspirado em <b>@${escHtml(codeLab.inspiracaoAutor || codeLab.inspiracaoSlug)}</b></span><button type="button" class="ghost sm" onclick="setCodeGallery('inspiracoes')">Ver</button><button type="button" class="ghost sm" onclick="inspClear()" aria-label="Remover inspiração">✕</button></div>` : ''}
        <label class="cs-label" for="csPedido">O que a cena deve mostrar</label>
        <textarea id="csPedido" rows="3" oninput="codeLab.pedido=this.value" placeholder="Ex.: mostre as três etapas da fala, uma de cada vez">${escHtml(codeLab.pedido)}</textarea>
        <div class="btn-row">
          <button type="button" class="primary sm" onclick="csGenerate()" ${codeLab.generating || !aiList.length ? 'disabled' : ''} title="${aiList.length ? 'Gera com ' + escHtml(aiList[0].label) : 'Nenhuma IA conectada'}">${codeLab.generating ? '<span class="spinner"></span> Criando...' : (codeLab.code ? 'Refazer com IA' : 'Criar com IA')}</button>
          <button type="button" class="sm" onclick="csUseRecipe()" ${recipe ? '' : 'disabled'}>Usar a receita</button>
        </div>
        ${aiList.length ? '' : '<p class="cs-hint">Nenhuma IA conectada. Entre num CLI (Claude Code, Codex ou Gemini) para gerar; a receita funciona sem IA.</p>'}
        ${codeLab.error ? `<p class="cs-error">${escHtml(codeLab.error)}</p>` : ''}
        ${codeLab.resumo ? `<p class="cs-resumo">${escHtml(codeLab.resumo)}${codeLab.provider ? ` <span class="cs-hint">(${escHtml(codeLab.provider)})</span>` : ''}</p>` : ''}
        ${sealsHtml(codeLab.seals)}
        <div class="ed-row cs-adjust">
          <input id="csAjuste" type="text" value="${escHtml(codeLab.ajuste)}" oninput="codeLab.ajuste=this.value" onkeydown="if(event.key==='Enter')csGenerate(true)" placeholder="Ajustar: mais lento, troca a cor do destaque..." ${codeLab.code ? '' : 'disabled'}>
          <button type="button" class="sm" onclick="csGenerate(true)" ${codeLab.code && !codeLab.generating && aiList.length ? '' : 'disabled'}>Ajustar</button>
        </div>
        <div class="btn-row">
          ${isSaved ? `<span class="pill ok" style="font-size:11px">Salva em ${escHtml(s.src)}</span>` : `<button type="button" class="primary sm" onclick="csAccept()" ${codeLab.code && !blocked && codeLab.seals.length ? '' : 'disabled'}>Aceitar e salvar</button>`}
        </div>
        ${codeLab.code ? `<details class="cs-code"><summary>Ver código</summary><pre>${escHtml(codeLab.code)}</pre></details>` : ''}
      </div>
    </div>
  </div>`;
}

function csFrameDoc() {
  const runtime = recipesData?.runtime || '';
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; font-src data:">
<style>html,body{margin:0;background:${scenePalette().fundo};overflow:hidden}canvas{width:100%;height:auto;display:block}</style></head><body><canvas id="c" width="952" height="860"></canvas><script>
${runtime}
var draw=null,kit=null,cv=document.getElementById('c'),ctx=cv.getContext('2d'),lastT=0;
function paint(t){lastT=t;if(!draw||!kit)return;try{if(ctx.reset)ctx.reset();draw(ctx,Math.min(Math.max(t,0),kit.d),kit.d,kit);}catch(e){parent.postMessage({type:'cs-err',msg:String(e&&e.message||e)},'*');}}
addEventListener('message',function(ev){var m=ev.data||{};
 if(m.type==='init'){cv.width=m.kit.w;cv.height=m.kit.h;kit=__csKit(m.kit);
  try{draw=new Function('ctx','t','d','kit','"use strict";\\n'+m.code);}catch(e){draw=null;parent.postMessage({type:'cs-err',msg:'Erro de sintaxe: '+e.message},'*');}
  if(m.font&&typeof FontFace!=='undefined'){try{var f=new FontFace('Manrope',m.font,{weight:'200 800'});f.load().then(function(ff){document.fonts.add(ff);paint(lastT);});}catch(e){}}
  paint(m.t||0);}
 else if(m.type==='seek'){paint(m.t);}});
<\/script></body></html>`;
}

async function csFrameInit() {
  const fr = document.getElementById('csFrame');
  const s = csScene();
  if (!fr || !s || !codeLab.code) return;
  const font = await ensureFontBuffer();
  codeLab.kitOpts = localKitOpts(s);
  fr.contentWindow.postMessage({ type: 'init', code: codeLab.code, kit: codeLab.kitOpts, font: font ? font.slice(0) : null, t: codeLab.previewT }, '*');
}
window.addEventListener('message', (ev) => {
  const fr = document.getElementById('csFrame');
  if (!fr || ev.source !== fr.contentWindow) return;
  if (ev.data?.type === 'cs-err') { codeLab.error = 'Erro na prévia: ' + ev.data.msg; const el = document.querySelector('.cs-error'); if (el) el.textContent = codeLab.error; }
});

function csSeek(t, fromScrub = false) {
  const s = csScene();
  if (!s) return;
  const d = Number(s.end) - Number(s.start);
  codeLab.previewT = Math.max(0, Math.min(d, t));
  const fr = document.getElementById('csFrame');
  if (fr) fr.contentWindow.postMessage({ type: 'seek', t: codeLab.previewT }, '*');
  const lbl = document.getElementById('csTime'); if (lbl) lbl.textContent = codeLab.previewT.toFixed(2) + 's';
  const rng = document.getElementById('csScrub'); if (rng && !fromScrub) rng.value = String(codeLab.previewT);
  if (fromScrub) { playheadSec = Number(s.start) + codeLab.previewT; updatePlayheadDom(); }
}
// Playhead da timeline → prévia, quando a cena sob medida selecionada está sob o cursor.
function codeLabSync() {
  const s = csScene();
  if (!s || codeLab.playing) return;
  if (playheadSec >= Number(s.start) && playheadSec <= Number(s.end)) csSeek(playheadSec - Number(s.start));
}
function csTogglePlay() {
  const s = csScene();
  if (!s) return;
  codeLab.playing = !codeLab.playing;
  const btn = document.querySelector('.cs-scrub button');
  if (btn) btn.textContent = codeLab.playing ? 'Pausar' : 'Tocar';
  if (!codeLab.playing) return;
  const d = Number(s.end) - Number(s.start);
  let last = performance.now();
  const step = (now) => {
    if (!codeLab.playing || csScene() !== s) { codeLab.playing = false; return; }
    let t = codeLab.previewT + (now - last) / 1000;
    last = now;
    if (t > d) t = 0;
    csSeek(t);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Miniaturas: as receitas são código do próprio estúdio (config/receitas-movimento.json) e rodam direto na página.
function csThumbDraw(canvas, id, t) {
  const r = (recipesData?.receitas || []).find((x) => x.id === id);
  if (!r || !csKitFactory) return;
  let fn = thumbCache.get(id);
  if (!fn) { try { fn = new Function('ctx', 't', 'd', 'kit', '"use strict";\n' + r.exemplo); } catch { return; } thumbCache.set(id, fn); }
  const kit = csKitFactory({ w: 952, h: 860, d: 4, palette: scenePalette(), words: [] });
  const ctx = canvas.getContext('2d');
  try {
    if (ctx.reset) ctx.reset(); else ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = kit.palette.fundo; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(canvas.width / 952, canvas.height / 860);
    fn(ctx, t, 4, kit);
  } catch { /* miniatura com erro fica em branco */ }
}
function csPaintThumbs() {
  document.querySelectorAll('canvas.cs-thumb').forEach((c) => csThumbDraw(c, c.dataset.recipe, 2.6));
}
function csThumbPlay(btn, id) {
  const c = btn.querySelector('canvas');
  if (!c) return;
  const t0 = performance.now();
  btn.__playing = true;
  const step = (now) => { if (!btn.__playing) return; csThumbDraw(c, id, ((now - t0) / 1000) % 4); requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function csThumbStop(btn, id) {
  btn.__playing = false;
  const c = btn.querySelector('canvas');
  if (c) csThumbDraw(c, id, 2.6);
}

function csPickRecipe(id) { codeLab.receitaId = id; renderDetail(); }
async function csCheck(code) {
  const s = csScene();
  if (!s || !currentSlug) return;
  const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/code-scene/check', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scene: { start: s.start, end: s.end }, code })
  });
  if (code !== codeLab.code) return;
  codeLab.seals = res.seals || [];
  if (res.error) codeLab.error = res.error;
  renderDetail();
}
function csUseRecipe() {
  const r = (recipesData?.receitas || []).find((x) => x.id === codeLab.receitaId);
  if (!r) return;
  // As receitas mudam a tela nas palavras fortes da fala (4 letras ou mais): elas viram as batidas da cena no QA de ritmo.
  const s = csScene();
  const fortes = s ? sceneWordsLocal(s).filter((w) => w.word.replace(/[^\p{L}\p{N}]/gu, '').length >= 4 && w.t > 0.05).map((w) => w.t) : [];
  codeLab.code = r.exemplo; codeLab.resumo = r.resumo || ''; codeLab.provider = 'receita'; codeLab.error = ''; codeLab.seals = []; codeLab.batidas = fortes.slice(0, 24);
  renderDetail();
  csCheck(r.exemplo);
}
async function csGenerate(isAdjust = false) {
  const s = csScene();
  if (!s || codeLab.generating) return;
  if (isAdjust && !codeLab.ajuste.trim()) { showToast('Descreva o ajuste antes.'); return; }
  codeLab.generating = true; codeLab.error = '';
  renderDetail();
  const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/code-scene', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scene: { start: s.start, end: s.end }, pedido: codeLab.pedido, receitaId: codeLab.receitaId, inspiracaoSlug: codeLab.inspiracaoSlug,
      ajuste: isAdjust ? codeLab.ajuste : '', codigoAtual: isAdjust ? codeLab.code : '', providerId: selectedAiProvider
    })
  }).catch((e) => ({ ok: false, error: String(e.message || e) }));
  codeLab.generating = false;
  if (res.code) {
    codeLab.code = res.code; codeLab.seals = res.seals || []; codeLab.resumo = res.resumo || ''; codeLab.batidas = res.batidas || []; codeLab.provider = res.provider || '';
    if (isAdjust) codeLab.ajuste = '';
  }
  codeLab.error = res.ok ? '' : (res.error || 'Falha ao gerar.');
  renderDetail();
}
async function csAccept() {
  const s = csScene();
  if (!s || !codeLab.code) return;
  const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/code-scene/accept', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scene: { start: s.start, end: s.end }, code: codeLab.code })
  });
  if (!res.ok) { codeLab.error = res.error || 'Código recusado.'; codeLab.seals = res.seals || codeLab.seals; renderDetail(); return; }
  s.src = res.src; s.pedido = codeLab.pedido; s.receita = codeLab.receitaId || undefined; s.batidas = codeLab.batidas;
  s.inspiracao = codeLab.inspiracaoSlug ? { slug: codeLab.inspiracaoSlug, autor: codeLab.inspiracaoAutor || '', fonte: 'awesome-opus5-5-videos' } : undefined;
  if (currentDetail) currentDetail.codeScenes = { ...(currentDetail.codeScenes || {}), [res.src]: codeLab.code };
  codeLab.key = csKeyFor(s);
  scenesDirty = true;
  await saveScenesNow();
}

// ---------- Grade de batidas na timeline ----------
function beatTimes() { return currentDetail?.beatGrid?.times || []; }
function snapDragTime(raw, dur) {
  const times = beatTimes();
  if (beatSnapEnabled && times.length) {
    const tol = Math.max(0.15, dur * 0.006);
    let best = null, bd = Infinity;
    for (const b of times) { const d = Math.abs(b - raw); if (d < bd) { bd = d; best = b; } }
    if (bd <= tol) return { t: best, beat: true };
  }
  let snapped = snapEnabled ? Math.round(raw * 2) / 2 : Math.round(raw * 20) / 20;
  if (snapEnabled && Math.abs(raw - playheadSec) < dur * 0.015) snapped = playheadSec;
  return { t: snapped, beat: false };
}
function toggleBeatSnap() { beatSnapEnabled = !beatSnapEnabled; renderDetail(); showToast(beatSnapEnabled ? 'Ímã nas batidas ligado.' : 'Ímã nas batidas desligado.'); }
function renderBeatLane(dur) {
  const g = currentDetail?.beatGrid;
  if (!g || !g.times?.length) return `<div class="mt-lane cs-beat-lane"><span class="cs-hint" style="padding:0 8px">Sem batidas: transcreva a fala ou masterize com trilha.</span></div>`;
  const fortes = new Map((g.fortes || []).map((f) => [Number(f.t).toFixed(2), f.word]));
  const ticks = g.times.map((t) => {
    const w = fortes.get(Number(t).toFixed(2));
    return `<i class="${w ? 'strong' : ''}" style="left:${(t / dur) * 100}%" title="${t.toFixed(2)}s${w ? ' · ' + escHtml(w) : ''}" onclick="seekTo(${t},true)"></i>`;
  }).join('');
  const labels = (g.fortes || []).map((f) => `<span class="cs-beat-word" style="left:${(f.t / dur) * 100}%" onclick="seekTo(${f.t},true)">${escHtml(f.word)}</span>`).join('');
  return `<div class="mt-lane cs-beat-lane">${ticks}${labels}</div>`;
}
function beatLaneLabel() {
  const g = currentDetail?.beatGrid;
  const src = g?.source === 'musica' ? `${g.bpm} BPM` : 'fala';
  return `<button type="button" class="mt-eye cs-magnet ${beatSnapEnabled ? 'on' : ''}" onclick="toggleBeatSnap()" title="Ímã: cortes e zooms grudam na batida mais próxima">🧲</button> <span>Batidas</span><span class="mt-sub">${escHtml(src)}</span>`;
}
// Encaixa cortes e zooms na batida mais próxima (até 0,3 s), mantendo cenas com pelo menos 0,5 s.
function snapAllToBeats() {
  const times = beatTimes();
  if (!times.length) { showToast('Sem grade de batidas neste projeto.'); return; }
  const near = (t) => { let best = t, bd = 0.3; for (const b of times) { const d = Math.abs(b - t); if (d < bd) { bd = d; best = b; } } return Number(best.toFixed(3)); };
  let moved = 0;
  for (let i = 0; i < draftScenes.length - 1; i++) {
    const cut = Number(draftScenes[i].end);
    const t = near(cut);
    if (t !== cut && t - Number(draftScenes[i].start) >= 0.5 && Number(draftScenes[i + 1].end) - t >= 0.5) { draftScenes[i].end = t; draftScenes[i + 1].start = t; moved++; }
  }
  draftPunchIns.forEach((p) => { const t = near(Number(p.at)); if (t !== Number(p.at)) { p.at = t; moved++; } });
  if (moved) { scenesDirty = true; renderDetail(); }
  showToast(moved ? `${moved} corte(s) e zoom(s) encaixados. Salve para aplicar.` : 'Tudo já está na batida.');
}

// ---------- Galeria de inspirações (catálogo aberto de vídeos feitos com o Opus 5.5) ----------
let inspState = { q: '', categoria: '', so2d: false, offset: 0, data: null, itens: [], loading: false, syncing: false, selected: null, error: '' };

async function inspLoad(reset = true) {
  if (inspState.loading) return;
  inspState.loading = true;
  if (reset) { inspState.offset = 0; inspState.itens = []; }
  const qs = new URLSearchParams({ q: inspState.q, categoria: inspState.categoria, so2d: inspState.so2d ? '1' : '0', offset: String(inspState.offset), limit: '1000' });
  try {
    const res = await api('/api/inspiracoes?' + qs.toString());
    inspState.data = res;
    inspState.itens = reset ? res.itens : inspState.itens.concat(res.itens);
    inspState.error = '';
  } catch (e) { inspState.error = String(e.message || e); }
  inspState.loading = false;
  renderActiveView();
}
async function inspSync() {
  inspState.syncing = true; inspState.error = ''; renderActiveView();
  const res = await api('/api/inspiracoes/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch((e) => ({ ok: false, error: String(e.message || e) }));
  inspState.syncing = false;
  if (!res.ok) { inspState.error = res.error || 'Falha ao baixar o catálogo.'; showToast(inspState.error); renderActiveView(); return; }
  showToast(`Catálogo baixado: ${res.total} vídeos.`);
  createState.tipos = null;
  loadCreateTypes();
  inspLoad(true);
}
function inspMore() { inspState.offset += 24; inspLoad(false); }
function inspSetCategory(c) { inspState.categoria = c; inspLoad(true); }
function inspToggle2d(v) { inspState.so2d = v; inspLoad(true); }
async function inspSelect(slug) {
  if (inspState.selected?.slug === slug) { inspState.selected = null; renderActiveView(); return; }
  const item = await api('/api/inspiracoes/item/' + encodeURIComponent(slug));
  inspState.selected = item?.slug ? item : null;
  renderActiveView();
  document.querySelector('.insp-detail')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function inspUse() {
  const it = inspState.selected;
  if (!it) return;
  codeLab.inspiracaoSlug = it.slug;
  codeLab.inspiracaoAutor = it.autor;
  codeLab.galeria = 'receitas';
  renderDetail();
  showToast('Inspiração escolhida: @' + it.autor + '. Agora clique em Criar com IA.');
  document.getElementById('csPedido')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
// Atalho: transforma a cena sob o cursor em "Sob medida" e abre a aba de inspirações.
function openInspirations(sceneIdx = null) {
  const idx = sceneIdx != null ? sceneIdx : Math.max(0, draftScenes.findIndex((sc) => playheadSec >= Number(sc.start) && playheadSec < Number(sc.end)));
  const cur = draftScenes[idx];
  if (!cur) { showToast('Crie uma cena primeiro.'); return; }
  if (cur.type !== 'codigo') { draftScenes[idx] = makeDefaultScene('codigo', Number(cur.start), Number(cur.end)); scenesDirty = true; }
  selectedSceneIdx = idx; activeTab = 'scenes'; leftMode = 'inspector';
  codeLab.key = '';
  renderDetail();
  setCodeGallery('inspiracoes');
  setTimeout(() => document.querySelector('.cs-head')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50);
}
function inspClear() { codeLab.inspiracaoSlug = ''; codeLab.inspiracaoAutor = ''; renderDetail(); }
function setCodeGallery(g) {
  codeLab.galeria = g;
  if (g === 'inspiracoes' && !inspState.data && !inspState.loading) inspLoad(true);
  renderDetail();
}

// Prévia animada quando existir; se a Skillry não tiver, cai no pôster do vídeo.
function inspImg(it, lazy) {
  const first = safeHref(it.preview) || safeHref(it.poster);
  if (!first) return '<div class="insp-noimg">sem prévia</div>';
  const fb = it.preview && it.poster ? safeHref(it.poster) : '';
  return `<img src="${first}" ${fb ? `data-fb="${fb}"` : ''} onerror="if(this.dataset.fb){this.src=this.dataset.fb;this.dataset.fb='';}else{this.replaceWith(Object.assign(document.createElement('div'),{className:'insp-noimg',textContent:'prévia indisponível'}));}" alt="Prévia do vídeo de @${escHtml(it.autor)}" ${lazy ? 'loading="lazy"' : ''} referrerpolicy="no-referrer">`;
}
const safeHref = (u) => (/^https:\/\/(x\.com|twitter\.com|skillry\.dev|media\.skillry\.dev|github\.com)\//.test(String(u || '')) ? escHtml(u) : '');

function renderInspirations() {
  const d = inspState.data;
  if (inspState.loading && !d) return '<div class="empty" style="padding:14px">Carregando inspirações...</div>';
  if (d && !d.disponivel) {
    return `<div class="insp-empty">
      <p><b>Catálogo de inspirações</b>: cerca de 700 vídeos feitos pedindo ao Opus 5.5 que escrevesse a animação em código, com o prompt de cada um. A IA usa o estilo e o movimento da inspiração escolhida e recria tudo com a paleta da sua marca e a fala desta cena.</p>
      <p class="cs-hint">Fonte: github.com/yihui-dev/awesome-opus5-5-videos (licença MIT). As prévias ficam hospedadas na Skillry e cada card leva ao post do autor.</p>
      <button type="button" class="primary sm" onclick="inspSync()" ${inspState.syncing ? 'disabled' : ''}>${inspState.syncing ? '<span class="spinner"></span> Baixando...' : 'Baixar catálogo (cerca de 800 KB do GitHub)'}</button>
      ${inspState.error ? `<p class="cs-error">${escHtml(inspState.error)}</p>` : ''}
    </div>`;
  }
  const cats = d?.categorias || {};
  const chips = [['', 'Todos'], ...Object.entries(cats)].map(([k, l]) => `<button type="button" class="cmd-chip ${inspState.categoria === k ? 'active' : ''}" onclick="inspSetCategory('${k}')">${escHtml(l)}</button>`).join('');
  const cards = inspState.itens.map((it) => `
    <button type="button" class="insp-card ${inspState.selected?.slug === it.slug ? 'active' : ''} ${codeLab.inspiracaoSlug === it.slug ? 'chosen' : ''}" onclick="inspSelect('${escHtml(it.slug)}')" title="${escHtml(it.resumo)}">
      ${inspImg(it, true)}
      <span class="insp-meta"><b>@${escHtml(it.autor)}</b><span>${escHtml((cats[it.categoria] || it.categoria))}${it.tecnicas.length ? ' · ' + escHtml(it.tecnicas.slice(0, 2).join(', ')) : ''}</span></span>
      ${it.parcial.length ? `<span class="insp-badge" title="O original usa ${escHtml(it.parcial.join(', '))}; a cena recria o efeito em 2D.">parcial</span>` : ''}
    </button>`).join('');
  const sel = inspState.selected;
  const detail = sel ? `<div class="insp-detail">
      ${inspImg(sel, false)}
      <div class="insp-detail-body">
        <div class="insp-detail-head"><b>@${escHtml(sel.autor)}</b>${sel.titulo ? ' · ' + escHtml(sel.titulo) : ''}</div>
        <div class="cs-hint">${escHtml(cats[sel.categoria] || sel.categoria)} · ${escHtml(sel.tecnicas.join(', ') || 'n/d')}${sel.promptParcial ? ' · prompt incompleto' : ''}</div>
        ${sel.parcial.length ? `<p class="insp-warn">O original usa ${escHtml(sel.parcial.join(', '))}. A cena sob medida desenha em canvas 2D e vai recriar o efeito com formas, sem imagens externas nem som.</p>` : ''}
        <details><summary>Prompt original (em inglês)</summary><pre>${escHtml(sel.prompt)}</pre></details>
        <div class="btn-row">
          ${appView === 'home'
            ? `<button type="button" class="primary sm" onclick="createPickInspiration('${escHtml(sel.slug)}','${escHtml(sel.autor)}')">Escolher este estilo</button>`
            : `<button type="button" class="primary sm" onclick="inspUse()">${codeLab.inspiracaoSlug === sel.slug ? 'Inspiração escolhida' : 'Usar como inspiração'}</button>`}
          ${safeHref(sel.postUrl) ? `<a class="btn-link" href="${safeHref(sel.postUrl)}" target="_blank" rel="noopener noreferrer">Post do autor</a>` : ''}
          ${safeHref(sel.skillryUrl) ? `<a class="btn-link" href="${safeHref(sel.skillryUrl)}" target="_blank" rel="noopener noreferrer">Ver na Skillry</a>` : ''}
        </div>
      </div>
    </div>` : '';
  return `<div class="insp">
    <div class="insp-bar">
      <input type="search" value="${escHtml(inspState.q)}" placeholder="Buscar: papel, partículas, gráfico, lousa..." oninput="inspState.q=this.value" onkeydown="if(event.key==='Enter')inspLoad(true)">
      <button type="button" class="sm" onclick="inspLoad(true)">Buscar</button>
    </div>
    <div class="insp-chips">${chips}<label class="cs-hint insp-2d"><input type="checkbox" ${inspState.so2d ? 'checked' : ''} onchange="inspToggle2d(this.checked)"> Só o que o 2D recria por inteiro</label></div>
    <div class="cs-hint">${d ? `${d.total} vídeo(s)` : ''}${inspState.loading ? ' · carregando...' : ''}</div>
    ${detail}
    <div class="insp-grid">${cards || '<p class="cs-hint">Nada encontrado. Tente outro termo.</p>'}</div>
    <p class="cs-hint">Prévias e prompts: <a href="https://github.com/yihui-dev/awesome-opus5-5-videos" target="_blank" rel="noopener noreferrer">awesome-opus5-5-videos</a> (MIT). Os vídeos pertencem aos autores; a IA usa só o estilo e o movimento como referência.</p>
  </div>`;
}

/* ---------- Editor: estilo, layout, custo e nova versão ---------- */
let versionState = { open: false, slug: '', tipoId: '', layout: '', running: false, msg: '', error: '', showCost: false };

function renderVersionBar(d, v) {
  if (versionState.slug !== d.slug) Object.assign(versionState, { slug: d.slug, open: false, tipoId: v.tipo?.id || '', layout: v.layout?.mode === 'tela-cheia' ? 'tela-cheia' : 'dividida', msg: '', error: '', showCost: false });
  if (versionState.open && !createState.tipos && !createState.carregando) loadCreateTypes().then(() => renderDetail());
  const layoutAtual = v.layout?.mode === 'tela-cheia' ? 'Tela cheia' : 'Tela dividida';
  const c = d.custo;
  const custoTxt = c ? (c.ia?.chamadas ? `${usd(c.cobradoUsd)} cobrado · ${usd(c.ia.custoUsd)} de IA na assinatura` : `${usd(c.cobradoUsd)} cobrado`) : '';
  const tipos = (createState.tipos?.tipos || []);
  const panel = versionState.open ? `<div class="vb-panel">
      <div class="cs-label">Tipo de vídeo</div>
      <div class="vb-types">${tipos.map((t) => `<button type="button" class="vb-type ${versionState.tipoId === t.id ? 'active' : ''}" onclick="versionState.tipoId='${escHtml(t.id)}';renderDetail()">${t.exemplos?.[0] ? inspImg(t.exemplos[0], true) : ''}<span>${escHtml(t.nome)}</span></button>`).join('') || '<span class="cs-hint">Carregando tipos...</span>'}</div>
      <div class="cr-row"><span class="cs-label">Layout</span>
        ${[['tela-cheia', 'Tela cheia (sem pessoa)'], ['dividida', 'Tela dividida (com gravação)']].map(([id, nome]) => `<button type="button" class="cmd-chip ${versionState.layout === id ? 'active' : ''}" onclick="versionState.layout='${id}';renderDetail()">${nome}</button>`).join('')}
      </div>
      <p class="cs-hint">Cria uma cópia nova (${escHtml(d.slug.replace(/-v\d+$/, ''))}-v2, -v3...) com a mesma fala, legendas e roteiro, e redesenha as cenas no tipo escolhido. Esta versão continua intacta. A IA desenha até 4 cenas, o que leva alguns minutos.</p>
      <div class="btn-row"><button type="button" class="primary sm" onclick="startNewVersion()" ${versionState.running || !versionState.tipoId ? 'disabled' : ''}>${versionState.running ? '<span class="spinner"></span> Gerando...' : 'Gerar nova versão'}</button><button type="button" class="ghost sm" onclick="versionState.open=false;renderDetail()">Fechar</button></div>
      ${versionState.msg ? `<p class="cs-hint">${escHtml(versionState.msg)}</p>` : ''}
      ${versionState.error ? `<p class="cs-error">${escHtml(versionState.error)}</p>` : ''}
    </div>` : '';
  return `<div class="vb">
    <div class="vb-row">
      <span class="vb-info"><b>${escHtml(v.tipo?.nome || 'Sem tipo')}</b> · ${layoutAtual}${custoTxt ? ` · <button type="button" class="linklike" onclick="versionState.showCost=!versionState.showCost;renderDetail()">${escHtml(custoTxt)}</button>` : ''}</span>
      <button type="button" class="sm" onclick="versionState.open=!versionState.open;renderDetail()">Trocar tipo ou layout</button>
    </div>
    ${versionState.showCost ? custoHtml(c, 'Custo deste vídeo') : ''}
    ${panel}
  </div>`;
}

async function startNewVersion() {
  if (versionState.running || !currentSlug) return;
  versionState.running = true; versionState.error = ''; versionState.msg = 'Iniciando...';
  renderDetail();
  const res = await api('/api/project/' + encodeURIComponent(currentSlug) + '/nova-versao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipoId: versionState.tipoId, layout: versionState.layout, providerId: selectedAiProvider }) }).catch((e) => ({ ok: false, error: String(e.message || e) }));
  if (!res.ok) { versionState.running = false; versionState.error = res.error || 'Falha ao iniciar.'; renderDetail(); return; }
  let novo = '';
  const es = new EventSource('/api/jobs/' + encodeURIComponent(res.jobId) + '/stream');
  es.addEventListener('log', (ev) => {
    const text = String(JSON.parse(ev.data).text || '');
    const m = text.match(/VERSION_RESULT=(\{.*\})/);
    if (m) { try { novo = JSON.parse(m[1]).slug; } catch {} }
    const last = text.trim().split('\n').filter((l) => l && !l.startsWith('VERSION_RESULT') && !l.startsWith(' ')).pop();
    if (last) { versionState.msg = last; const el = document.querySelector('.vb-panel .cs-hint:last-of-type'); if (el) el.textContent = last; }
  });
  es.addEventListener('done', async (ev) => {
    es.close();
    const ok = JSON.parse(ev.data).ok;
    versionState.running = false;
    if (!ok || !novo) { versionState.error = 'A nova versão falhou. ' + (versionState.msg || ''); renderDetail(); return; }
    showToast('Nova versão pronta: ' + novo);
    versionState.slug = '';
    currentSlug = novo; appView = 'editor';
    await refreshAll();
  });
  es.onerror = () => {};
}

/* ==================== CANAIS (Instagram) ==================== */
let chState = { data: null, loading: false, sel: '', posts: null, filtro: 'novos', postSel: '', novo: '', jobs: {}, msg: {}, erro: '' };
const fmtN = (n) => (n == null ? '–' : Number(n) >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + ' mi' : Number(n) >= 1e3 ? (n / 1e3).toFixed(1).replace('.0', '') + ' mil' : String(n));
const fmtDataCurta = (iso) => { try { return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }); } catch { return ''; } };

async function loadChannels(keepSel = true) {
  chState.loading = true;
  const d = await api('/api/canais').catch(() => null);
  chState.loading = false;
  chState.data = d;
  const total = (d?.canais || []).reduce((s, c) => s + (c.stats?.novos || 0), 0);
  const badge = document.getElementById('sbCanaisCount');
  if (badge) { badge.textContent = total; badge.style.display = total ? '' : 'none'; }
  if (!keepSel || !chState.sel || !(d?.canais || []).some((c) => c.handle === chState.sel)) chState.sel = d?.canais?.[0]?.handle || '';
  if (d?.jobs?.['canais:atualizar'] && !chState.jobs.atualizar) followChannelJob('atualizar', d.jobs['canais:atualizar']);
  if (chState.sel) await loadChannelPosts(chState.sel, false);
  if (appView === 'canais') renderChannelsView();
}
async function loadChannelPosts(handle, render = true) {
  chState.sel = handle;
  chState.posts = await api('/api/canais/' + encodeURIComponent(handle) + '/posts').catch(() => null);
  if (render && appView === 'canais') renderChannelsView();
}
async function chAdd() {
  const v = chState.novo.trim();
  if (!v) return;
  const r = await api('/api/canais', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: v }) }).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Não consegui adicionar.'); return; }
  chState.novo = ''; chState.sel = r.handle;
  showToast(r.jaExistia ? 'Você já acompanha @' + r.handle : 'Seguindo @' + r.handle + '. Buscando os vídeos...');
  await loadChannels();
  if (!r.jaExistia) chRefresh(r.handle);
}
async function chPatch(handle, patch) {
  await api('/api/canais/' + encodeURIComponent(handle), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
  await loadChannels();
}
async function chRemove(handle) {
  if (!confirmInline('chRm-' + handle)) return;
  await api('/api/canais/' + encodeURIComponent(handle), { method: 'DELETE' });
  chState.sel = ''; chState.posts = null;
  await loadChannels(false);
}
// Confirmação sem diálogo do navegador: o primeiro clique arma, o segundo confirma.
const armed = {};
function confirmInline(key) {
  if (armed[key] && Date.now() - armed[key] < 4000) { delete armed[key]; return true; }
  armed[key] = Date.now();
  showToast('Clique de novo para confirmar.');
  return false;
}
async function chRefresh(handle = '') {
  if (!chState.data?.ferramentas) { showToast('Instale as ferramentas dos Canais: npm run setup:canais'); return; }
  const r = await api('/api/canais/atualizar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(handle ? { handle } : {}) }).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Falha ao atualizar.'); return; }
  followChannelJob('atualizar', r.jobId);
}
async function chPostAction(action, code) {
  if (!chState.data?.ferramentas) { showToast('Instale as ferramentas dos Canais: npm run setup:canais'); return; }
  const r = await api(`/api/canais/${encodeURIComponent(chState.sel)}/posts/${encodeURIComponent(code)}/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ providerId: selectedAiProvider }) }).catch((e) => ({ ok: false, error: e.message }));
  if (!r.ok) { showToast(r.error || 'Falha.'); return; }
  followChannelJob(action + ':' + code, r.jobId);
}
function followChannelJob(key, jobId) {
  chState.jobs[key] = jobId; chState.msg[key] = 'Iniciando...';
  renderChannelsView();
  let result = null;
  const es = new EventSource('/api/jobs/' + encodeURIComponent(jobId) + '/stream');
  es.addEventListener('log', (ev) => {
    const text = String(JSON.parse(ev.data).text || '');
    const m = text.match(/CANAIS_RESULT=(\{.*\})/);
    if (m) { try { result = JSON.parse(m[1]); } catch {} }
    const last = text.trim().split('\n').filter((l) => l && !l.startsWith('CANAIS_RESULT')).pop();
    if (last) { chState.msg[key] = last; const el = document.querySelector(`[data-chmsg="${CSS.escape(key)}"]`); if (el) el.textContent = last; }
  });
  es.addEventListener('done', async () => {
    es.close();
    delete chState.jobs[key];
    if (result && !result.ok) {
      chState.erro = result.erro || 'Falhou.';
      showToast(result.erro || 'Falhou.');
    } else if (result?.roteiroId) {
      showToast('Roteiro salvo na Biblioteca de roteiros.');
    } else if (key === 'atualizar') {
      const novos = (result?.canais || []).reduce((s, c) => s + (c.novos?.length || 0), 0);
      showToast(novos ? `${novos} vídeo(s) novo(s).` : 'Canais conferidos, nada novo.');
    }
    delete chState.msg[key];
    await loadChannels();
  });
  es.onerror = () => {};
}
async function chMarkSeen(code = '') {
  await api(`/api/canais/${encodeURIComponent(chState.sel)}/visto${code ? '/' + encodeURIComponent(code) : ''}`, { method: 'POST' });
  await loadChannels();
}
function chOpenPost(code) {
  chState.postSel = chState.postSel === code ? '' : code;
  const p = (chState.posts?.posts || []).find((x) => x.shortcode === code);
  if (p?.novo) chMarkSeen(code).then(chScrollPost); else { renderChannelsView(); chScrollPost(); }
}
function chScrollPost() { setTimeout(() => document.querySelector('.ch-post')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 30); }
const GANCHO_NOME = { pergunta: 'pergunta', contraste: 'contraste', numero: 'número', promessa: 'promessa', historia: 'história', 'erro-comum': 'erro comum', 'afirmacao-forte': 'afirmação forte', demonstracao: 'demonstração', outro: 'outro' };
const ganchoNome = (g) => GANCHO_NOME[g] || g;
async function chUseAsExample(refId) {
  const ref = await api('/api/library/references/' + encodeURIComponent(refId)).catch(() => null);
  const it = ref?.item;
  if (!it) { showToast('Baixe o vídeo primeiro.'); return; }
  const texto = it.transcript || '';
  Object.assign(createState, { assuntoModo: 'exemplo', referencia: { titulo: it.title || 'Reel', texto, palavras: texto.split(/\s+/).filter(Boolean).length }, roteiro: null, check: null, iniciado: false });
  const rt = (chState.posts?.posts || []).find((p) => p.refId === refId)?.roteiroId;
  if (rt) { const s = await api('/api/roteiros/' + rt).catch(() => null); if (s?.roteiro?.tipoSugerido && !createState.tipoId) createState.tipoId = s.roteiro.tipoSugerido; createState.roteiroBaseId = rt; }
  if (!texto) showToast('Este vídeo ainda não tem fala transcrita: use "Analisar" antes, ou escreva o assunto.');
  setAppView('home');
}

function renderChannelsView() {
  const pane = document.getElementById('detailPane');
  if (!pane) return;
  const d = chState.data;
  const canais = d?.canais || [];
  const sel = canais.find((c) => c.handle === chState.sel);
  const busyAll = Boolean(chState.jobs.atualizar);
  const est = d?.estado || {};
  const pausa = est.pausaAte && Date.parse(est.pausaAte) > Date.now();

  const lista = canais.map((c) => `<button type="button" class="ch-item ${c.handle === chState.sel ? 'active' : ''}" onclick="loadChannelPosts('${c.handle}')">
      <span class="ch-av">${escHtml((c.nome || c.handle).slice(0, 1).toUpperCase())}</span>
      <span class="ch-name"><b>@${escHtml(c.handle)}</b><small>${c.pausado ? 'pausado' : c.ultimaConferencia ? 'conferido ' + fmtDataCurta(c.ultimaConferencia) : 'ainda não conferido'}</small></span>
      ${c.stats?.novos ? `<span class="micro-tag ch-new">${c.stats.novos}</span>` : ''}
    </button>`).join('');

  const setup = d && !d.ferramentas ? `<div class="ch-alert"><b>Falta instalar as ferramentas dos Canais.</b> No terminal do projeto rode <code>npm run setup:canais</code> (instala o Instaloader e o Whisper num ambiente próprio). Depois deixe o Instagram aberto e logado no Chrome.</div>` : '';
  const alerta = pausa ? `<div class="ch-alert warn">O Instagram pediu uma pausa. A próxima conferência automática fica para depois de ${new Date(est.pausaAte).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.</div>`
    : est.ultimoErro?.codigo === 'login' ? `<div class="ch-alert warn">${escHtml(est.ultimoErro.mensagem)}</div>` : '';

  let main = '';
  if (!canais.length) {
    main = `<div class="ch-empty"><svg class="ico-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="color:var(--accent)"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.7" fill="currentColor"/></svg><h3>Acompanhe perfis do Instagram</h3><p>Siga os perfis que inspiram você. O estúdio confere uma vez por dia, mostra os Reels novos e os que estão indo muito melhor que o normal do perfil, e transforma qualquer um em roteiro analisado na sua biblioteca.</p><button type="button" class="accent-btn sm" onclick="document.querySelector('.ch-add input')?.focus()">Seguir primeiro perfil</button></div>`;
  } else if (sel) {
    const ps = chState.posts?.posts || [];
    const st = chState.posts?.stats || {};
    const pad = chState.posts?.padroes || {};
    const filtrados = chState.filtro === 'novos' ? ps.filter((p) => p.novo) : chState.filtro === 'top' ? ps.filter((p) => p.foraDaCurva) : ps;
    const lista2 = filtrados.length ? filtrados : (chState.filtro === 'novos' ? [] : ps);
    const post = ps.find((p) => p.shortcode === chState.postSel);
    const perfil = chState.posts?.perfil;
    main = `
      <div class="ch-head">
        <div>
          <h3>@${escHtml(sel.handle)} ${perfil?.nome ? `<small>${escHtml(perfil.nome)}</small>` : ''}</h3>
          <div class="ch-stats">
            ${perfil?.seguidores != null ? `<span>${fmtN(perfil.seguidores)} seguidores</span>` : ''}
            <span>${st.total || 0} Reels guardados</span>
            ${st.postsPorSemana ? `<span>~${st.postsPorSemana} por semana</span>` : ''}
            ${st.duracaoMedia ? `<span>${st.duracaoMedia} s em média</span>` : ''}
            ${st.medianaViews ? `<span>mediana ${fmtN(st.medianaViews)} views</span>` : ''}
          </div>
        </div>
        <div class="btn-row">
          <button type="button" class="sm ${sel.baixarTudo ? 'primary' : 'ghost'}" title="Baixar automaticamente cada Reel novo" onclick="chPatch('${sel.handle}',{baixarTudo:${!sel.baixarTudo}})">${sel.baixarTudo ? '✓ ' : ''}Baixar novos</button>
          <button type="button" class="sm ghost" onclick="chPatch('${sel.handle}',{pausado:${!sel.pausado}})">${sel.pausado ? 'Retomar' : 'Pausar'}</button>
          <a class="btn-link sm" href="https://www.instagram.com/${escHtml(sel.handle)}/" target="_blank" rel="noopener">Abrir ↗</a>
          <button type="button" class="sm ghost danger" onclick="chRemove('${sel.handle}')">Deixar de seguir</button>
        </div>
      </div>
      ${pad.analisados ? `<div class="ch-pattern"><b>Padrões em ${pad.analisados} roteiro(s) analisado(s):</b>
          ${pad.ganchos?.length ? `ganchos ${pad.ganchos.map(([k, n]) => `${escHtml(ganchoNome(k))} (${n})`).join(', ')}` : ''}
          ${pad.estruturas?.[0] ? ` · estrutura mais comum: ${escHtml(pad.estruturas[0][0])}` : ''}
          ${pad.ppmMedio ? ` · ${pad.ppmMedio} palavras/min` : ''}
          ${st.duracaoCampeoes ? ` · campeões com ~${st.duracaoCampeoes} s` : ''}</div>` : ''}
      <div class="ch-toolbar">
        <div class="tabs cs-tabs">
          ${[['novos', `Novos (${st.novos || 0})`], ['top', `Fora da curva (${(st.foraDaCurva || []).length})`], ['todos', 'Todos']].map(([id, n]) => `<button type="button" class="tab ${chState.filtro === id ? 'active' : ''}" onclick="chState.filtro='${id}';renderChannelsView()">${n}</button>`).join('')}
        </div>
        ${st.novos ? `<button type="button" class="sm ghost" onclick="chMarkSeen()">Marcar todos como vistos</button>` : ''}
      </div>
      ${chState.filtro === 'novos' && !filtrados.length ? `<p class="cs-hint">Nada novo desde a última conferência. Veja "Todos" ou "Fora da curva".</p>` : ''}
      <div class="ch-grid">
        ${lista2.map((p) => {
          const job = chState.jobs['baixar:' + p.shortcode] || chState.jobs['analisar:' + p.shortcode];
          return `<button type="button" class="ch-card ${p.shortcode === chState.postSel ? 'active' : ''}" onclick="chOpenPost('${p.shortcode}')">
            <div class="ch-thumb">${p.thumbUrl ? `<img loading="lazy" src="${p.thumbUrl}" alt="">` : '<span></span>'}
              <div class="ch-badges">${p.novo ? '<span class="b-new">novo</span>' : ''}${p.foraDaCurva ? '<span class="b-top" title="2x ou mais a mediana de views do perfil">🔥 fora da curva</span>' : ''}${p.roteiroId ? '<span class="b-ok">roteiro</span>' : p.refId ? '<span class="b-ok">baixado</span>' : ''}${job ? '<span class="b-job"><span class="spinner"></span></span>' : ''}</div>
              ${p.duracao ? `<span class="ch-dur">${Math.round(p.duracao)} s</span>` : ''}
            </div>
            <div class="ch-meta"><span>${fmtDataCurta(p.data)}</span><span>▶ ${fmtN(p.views)}</span><span>♥ ${fmtN(p.likes)}</span></div>
            <div class="ch-cap">${escHtml((p.legenda || '').slice(0, 90))}</div>
          </button>`;
        }).join('')}
      </div>
      ${post ? renderChannelPostPanel(post) : ''}`;
  }

  pane.innerHTML = `<div class="ch-view">
    <section class="ch-side">
      <div class="ch-add"><input type="text" placeholder="@perfil ou link do perfil" value="${escHtml(chState.novo)}" oninput="chState.novo=this.value" onkeydown="if(event.key==='Enter')chAdd()"><button type="button" class="accent-btn sm" onclick="chAdd()">Seguir</button></div>
      <div class="ch-list">${lista || '<p class="cs-hint">Nenhum perfil ainda.</p>'}</div>
      <div class="ch-foot">
        <button type="button" class="sm" onclick="chRefresh()" ${busyAll ? 'disabled' : ''}>${busyAll ? '<span class="spinner"></span> Conferindo...' : 'Atualizar agora'}</button>
        ${busyAll ? `<p class="cs-hint" data-chmsg="atualizar">${escHtml(chState.msg.atualizar || '')}</p>` : ''}
        <p class="cs-hint">Conferência automática 1 vez por dia, um perfil por vez e com pausas, para não sobrecarregar sua conta.${est.ultimaRodada ? ' Última: ' + new Date(est.ultimaRodada).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) + '.' : ''}</p>
      </div>
    </section>
    <section class="ch-main">
      <p class="ch-note">Use para estudar referências. O estúdio reescreve tudo com as suas palavras; não republique vídeos de terceiros.</p>
      ${setup}${alerta}${main}
    </section>
  </div>`;
}

function renderChannelPostPanel(p) {
  const jobB = chState.jobs['baixar:' + p.shortcode], jobA = chState.jobs['analisar:' + p.shortcode];
  const msg = chState.msg['analisar:' + p.shortcode] || chState.msg['baixar:' + p.shortcode] || '';
  return `<div class="ch-post">
    <div class="ch-post-media">${p.refId ? `<video controls preload="metadata" src="/api/library/references/${encodeURIComponent(p.refId)}/video" ${p.thumbUrl ? `poster="${p.thumbUrl}"` : ''}></video>` : p.thumbUrl ? `<img src="${p.thumbUrl}" alt="">` : ''}</div>
    <div class="ch-post-body">
      <div class="ch-meta big"><span>${new Date(p.data).toLocaleDateString('pt-BR')}</span><span>▶ ${fmtN(p.views)}</span><span>♥ ${fmtN(p.likes)}</span><span>💬 ${fmtN(p.comentarios)}</span>${p.duracao ? `<span>${Math.round(p.duracao)} s</span>` : ''}</div>
      ${p.historico?.length > 1 ? `<p class="cs-hint">Views: ${p.historico.map((h) => fmtN(h.views)).join(' → ')}</p>` : ''}
      <div class="ch-caption">${escHtml(p.legenda || 'Sem legenda.')}</div>
      <div class="btn-row">
        ${p.refId ? '' : `<button type="button" class="sm" onclick="chPostAction('baixar','${p.shortcode}')" ${jobB || jobA ? 'disabled' : ''}>Baixar</button>`}
        <button type="button" class="sm primary" onclick="chPostAction('analisar','${p.shortcode}')" ${jobA ? 'disabled' : ''}>${jobA ? '<span class="spinner"></span> Analisando...' : p.roteiroId ? 'Analisar de novo' : 'Analisar e tirar roteiro'}</button>
        ${p.roteiroId ? `<button type="button" class="sm" onclick="rtOpen('${p.roteiroId}')">Ver roteiro</button>` : ''}
        ${p.refId ? `<button type="button" class="sm" onclick="chUseAsExample('${p.refId}')">Criar vídeo com este como exemplo</button><button type="button" class="sm ghost" onclick="useLibraryReferenceInClone('${p.refId}')">Clonar</button><a class="btn-link sm" href="/api/library/references/${encodeURIComponent(p.refId)}/video" download="${p.shortcode}.mp4">Salvar MP4</a>` : ''}
        <a class="btn-link sm" href="${escHtml(p.url)}" target="_blank" rel="noopener">Ver no Instagram ↗</a>
      </div>
      ${msg ? `<p class="cs-hint" data-chmsg="${jobA ? 'analisar:' : 'baixar:'}${p.shortcode}">${escHtml(msg)}</p>` : ''}
    </div>
  </div>`;
}

/* ==================== BIBLIOTECA DE ROTEIROS ==================== */
let rtState = { data: null, q: '', canal: '', gancho: '', origem: '', favorito: false, sel: '', item: null, editando: false, temaEstrutura: '' };
async function loadScripts() {
  const qs = new URLSearchParams({ q: rtState.q, canal: rtState.canal, gancho: rtState.gancho, origem: rtState.origem, favorito: rtState.favorito ? '1' : '' });
  if (!createState.tipos && !createState.carregando) loadCreateTypes().then(() => appView === 'roteiros' && renderScriptsView());
  rtState.data = await api('/api/roteiros?' + qs).catch(() => null);
  if (appView === 'roteiros') renderScriptsView();
}
let rtSearchTimer = null;
function rtSearch(v) { rtState.q = v; clearTimeout(rtSearchTimer); rtSearchTimer = setTimeout(loadScripts, 250); }
async function rtOpen(id) {
  rtState.sel = id; rtState.editando = false;
  const r = await api('/api/roteiros/' + encodeURIComponent(id)).catch(() => null);
  rtState.item = r?.roteiro || null;
  if (appView !== 'roteiros') { appView = 'roteiros'; updateNavActive(); await loadScripts(); }
  renderScriptsView();
}
async function rtPatch(patch) {
  const r = await api('/api/roteiros/' + encodeURIComponent(rtState.sel), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
  if (r.ok) rtState.item = r.roteiro;
  await loadScripts();
}
async function rtDelete() {
  if (!confirmInline('rtRm-' + rtState.sel)) return;
  await api('/api/roteiros/' + encodeURIComponent(rtState.sel), { method: 'DELETE' });
  rtState.sel = ''; rtState.item = null;
  await loadScripts();
}
function rtSaveEdit() {
  const blocos = [...document.querySelectorAll('.rt-edit-block')].map((el, i) => ({ ...rtState.item.blocos[i], fala: el.value }));
  const tags = document.getElementById('rtTags')?.value.split(',') ?? rtState.item.tags;
  rtState.editando = false;
  rtPatch({ titulo: document.getElementById('rtTitulo')?.value, notas: document.getElementById('rtNotas')?.value, tags, blocos });
}
function rtUseAsBase() {
  const r = rtState.item;
  if (!r) return;
  const texto = (r.blocos || []).map((b) => b.fala).join('\n') || r.transcricao || '';
  Object.assign(createState, { assuntoModo: 'exemplo', referencia: { titulo: r.titulo, texto, palavras: texto.split(/\s+/).filter(Boolean).length }, estruturaBase: r.estrutura || '', roteiroBaseId: r.id, roteiro: null, check: null, iniciado: false, tipoId: r.tipoSugerido || createState.tipoId });
  setAppView('home');
}
function rtCopyStructure() {
  const r = rtState.item;
  if (!r?.estrutura) { showToast('Este roteiro não tem estrutura analisada.'); return; }
  Object.assign(createState, { assuntoModo: 'tema', referencia: null, estruturaBase: r.estrutura, roteiroBaseId: r.id, tema: rtState.temaEstrutura || createState.tema, roteiro: null, check: null, iniciado: false, tipoId: r.tipoSugerido || createState.tipoId });
  setAppView('home');
  setTimeout(() => document.getElementById('crTema')?.focus(), 60);
}

function renderScriptsView() {
  const pane = document.getElementById('detailPane');
  if (!pane) return;
  const d = rtState.data;
  const itens = d?.itens || [];
  const pad = d?.padroes || {};
  const r = rtState.item;
  const origemTxt = (x) => x.origem?.tipo === 'meu' ? 'meu roteiro' : x.origem?.canal ? '@' + x.origem.canal : (x.origem?.plataforma || 'referência');
  const lista = itens.map((x) => `<button type="button" class="rt-item ${x.id === rtState.sel ? 'active' : ''}" onclick="rtOpen('${x.id}')">
      <b>${x.favorito ? '★ ' : ''}${escHtml(x.titulo)}</b>
      <small>${escHtml(origemTxt(x))}${x.gancho ? ' · gancho ' + escHtml(ganchoNome(x.gancho)) : ''}${x.duracao ? ' · ' + Math.round(x.duracao) + ' s' : ''}</small>
      ${x.estrutura ? `<span class="rt-struct">${escHtml(x.estrutura)}</span>` : ''}
    </button>`).join('');

  const detalhe = r ? `
    <div class="rt-detail">
      <div class="rt-head">
        ${rtState.editando ? `<input id="rtTitulo" value="${escHtml(r.titulo)}">` : `<h3>${escHtml(r.titulo)}</h3>`}
        <div class="btn-row">
          <button type="button" class="sm ghost" title="Favorito" onclick="rtPatch({favorito:${!r.favorito}})">${r.favorito ? '★' : '☆'}</button>
          ${rtState.editando ? `<button type="button" class="sm primary" onclick="rtSaveEdit()">Salvar</button>` : `<button type="button" class="sm ghost" onclick="rtState.editando=true;renderScriptsView()">Editar</button>`}
          <a class="btn-link sm" href="/api/roteiros/${encodeURIComponent(r.id)}/md" download>Exportar .md</a>
          <button type="button" class="sm ghost danger" onclick="rtDelete()">Excluir</button>
        </div>
      </div>
      <p class="cs-hint">${r.origem?.tipo === 'meu' ? `Roteiro escrito pelo estúdio${r.origem.slug ? ` para <a href="#" onclick="openProjectInEditor('${escHtml(r.origem.slug)}');return false">${escHtml(r.origem.slug)}</a>` : ''}.` : `De ${r.origem?.canal ? '@' + escHtml(r.origem.canal) : 'uma referência'}${r.origem?.url ? ` · <a href="${escHtml(r.origem.url)}" target="_blank" rel="noopener">post original ↗</a>` : ''}${r.metricas?.views ? ` · ${fmtN(r.metricas.views)} views` : ''}.`}
        ${r.custoIa?.custoUsd != null ? ` Análise: US$ ${Number(r.custoIa.custoUsd).toFixed(2)} em preço de API${r.custoIa.cobranca === 'assinatura' ? ' (na assinatura)' : ''}.` : ''}</p>
      <div class="rt-chips">
        ${r.estrutura ? `<span class="rt-chip"><b>Estrutura</b> ${escHtml(r.estrutura)}</span>` : ''}
        ${r.gancho?.tipo ? `<span class="rt-chip"><b>Gancho</b> ${escHtml(ganchoNome(r.gancho.tipo))}${r.gancho.texto ? ': “' + escHtml(r.gancho.texto) + '”' : ''}</span>` : ''}
        ${r.ritmo?.ppm ? `<span class="rt-chip"><b>Ritmo</b> ${r.ritmo.ppm} palavras/min${r.ritmo.cortesPorMin != null ? ` · ${r.ritmo.cortesPorMin} cortes/min` : ''}</span>` : ''}
        ${r.tipoSugerido ? `<span class="rt-chip"><b>Tipo</b> ${escHtml((createState.tipos?.tipos || []).find((t) => t.id === r.tipoSugerido)?.nome || r.tipoSugerido)}</span>` : ''}
      </div>
      <div class="rt-actions">
        <button type="button" class="primary sm" onclick="rtUseAsBase()">Usar como base no Criar vídeo</button>
        ${r.estrutura ? `<span class="rt-copy"><input type="text" placeholder="Seu tema para esta estrutura" value="${escHtml(rtState.temaEstrutura)}" oninput="rtState.temaEstrutura=this.value"><button type="button" class="sm" onclick="rtCopyStructure()">Copiar estrutura</button></span>` : ''}
      </div>
      <div class="rt-blocks">
        ${(r.blocos || []).map((b) => `<div class="rt-block"><span class="rt-part">${escHtml(b.parte || '')}${b.inicio != null ? `<small>${Number(b.inicio).toFixed(1)} s</small>` : ''}</span>${rtState.editando ? `<textarea class="rt-edit-block" rows="2">${escHtml(b.fala)}</textarea>` : `<p>${escHtml(b.fala)}</p>`}</div>`).join('')}
      </div>
      ${r.porQueFuncionou ? `<div class="rt-sec"><h4>Por que pode ter funcionado <small>hipótese da IA</small></h4><p>${escHtml(r.porQueFuncionou)}</p></div>` : ''}
      ${r.ideias?.length ? `<div class="rt-sec"><h4>Ideias de ângulo próprio</h4><ul>${r.ideias.map((i) => `<li>${escHtml(i)} <button type="button" class="linklike" onclick="createState.tema=${escHtml(JSON.stringify(i))};rtCopyStructure()">usar</button></li>`).join('')}</ul></div>` : ''}
      <div class="rt-sec"><h4>Notas</h4>${rtState.editando ? `<textarea id="rtNotas" rows="3">${escHtml(r.notas || '')}</textarea><input id="rtTags" placeholder="tags separadas por vírgula" value="${escHtml((r.tags || []).join(', '))}">` : `<p>${escHtml(r.notas || 'Sem notas.')}</p>${r.tags?.length ? `<p class="cs-hint">${r.tags.map((t) => '#' + escHtml(t)).join(' ')}</p>` : ''}`}</div>
      ${r.uso?.length ? `<p class="cs-hint">Usado em: ${r.uso.map((u) => escHtml(u.slug)).join(', ')}</p>` : ''}
    </div>` : `<div class="ch-empty"><h3>Biblioteca de roteiros</h3><p>Aqui ficam os roteiros tirados dos Reels que você analisa na aba Canais e os roteiros que o estúdio escreve para os seus vídeos. Escolha um à esquerda para ver a estrutura, o gancho e o ritmo, ou use como base para um vídeo novo.</p>
      ${pad.analisados ? `<div class="ch-pattern"><b>Nos ${pad.analisados} roteiros analisados:</b> ${pad.ganchos.map(([k, n]) => `${escHtml(ganchoNome(k))} (${n})`).join(', ')}${pad.estruturas?.[0] ? ` · estrutura mais comum: ${escHtml(pad.estruturas[0][0])}` : ''}${pad.ppmMedio ? ` · ${pad.ppmMedio} palavras/min em média` : ''}</div>` : ''}</div>`;

  pane.innerHTML = `<div class="ch-view">
    <section class="ch-side">
      <input type="search" placeholder="Buscar nos roteiros" value="${escHtml(rtState.q)}" oninput="rtSearch(this.value)">
      <div class="rt-filters">
        <select onchange="rtState.origem=this.value;loadScripts()"><option value="">Todas as origens</option><option value="referencia" ${rtState.origem === 'referencia' ? 'selected' : ''}>Referências</option><option value="meu" ${rtState.origem === 'meu' ? 'selected' : ''}>Meus roteiros</option></select>
        <select onchange="rtState.canal=this.value;loadScripts()"><option value="">Todos os canais</option>${(d?.canais || []).map((c) => `<option value="${escHtml(c)}" ${rtState.canal === c ? 'selected' : ''}>@${escHtml(c)}</option>`).join('')}</select>
        <select onchange="rtState.gancho=this.value;loadScripts()"><option value="">Todo gancho</option>${(d?.ganchos || []).map((g) => `<option value="${g}" ${rtState.gancho === g ? 'selected' : ''}>${ganchoNome(g)}</option>`).join('')}</select>
        <button type="button" class="sm ${rtState.favorito ? 'primary' : 'ghost'}" onclick="rtState.favorito=!rtState.favorito;loadScripts()">★</button>
      </div>
      <div class="ch-list">${lista || '<p class="cs-hint">Nenhum roteiro ainda. Analise um Reel na aba Canais ou crie um vídeo.</p>'}</div>
    </section>
    <section class="ch-main">${detalhe}</section>
  </div>`;
}

loadDoctor();
refreshAll();
restoreActiveCloneJob();
