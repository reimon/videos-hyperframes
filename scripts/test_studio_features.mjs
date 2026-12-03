import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildScenes } from './scenes.mjs';
import { computeFraming, universalSafeZone, PLATFORM_SAFE_ZONES } from './auto_frame.mjs';
import { syncStudio, detectStudioEdits, recordBuildState } from './sync_studio.mjs';
import { analyzeRhythm } from './rhythm_qa.mjs';
import { normalizeVideoForRender, measureMaxKeyframeGap } from './media_prep.mjs';
import { runDoctor } from './doctor.mjs';
import { listBrands, applyBrandToProject } from './brands.mjs';
import { draftScenesForProject } from './draft_scenes.mjs';
import { handleDashboardRequest } from './dashboard.mjs';
import { saveProjectScenes, saveProjectCaptions, listProjectAssets } from './project_editor.mjs';
import { saveUploadedAsset, listProjectMediaDetailed, listSharedLibrary } from './media_library.mjs';
import { createJob, attachSseClient } from './job_runner.mjs';
import { listEditorialSources, createProjectFromScript } from './create_from_script.mjs';
import { interpretNleCommand, detectUserAiProvider, listUserAiProviders, extractJsonFromAiOutput } from './ai_command.mjs';
import { getStudioCapabilities, analyzeReferenceVideo, createClonedProject, slugifyTitle } from './clone_video.mjs';
import { parseCanonicalUrl, listReferences, updateReferenceMeta, getReferenceById, deleteReference } from './reference_library.mjs';
import { extractSiteSignals, generateBrandFromUrl } from './brand_from_url.mjs';
import { createNewSession, loadOrCreateSession, runBrandVoiceTurn, saveSessionBrandKit, synthesizeVoicePtBr } from './brand_voice_session.mjs';

function makeTempProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-studio-test-'));
  fs.mkdirSync(path.join(dir, 'assets', 'fonts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'assets', 'vendor'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'compositions'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'work'), { recursive: true });

  // Arquivos mínimos necessários para buildScenes
  fs.writeFileSync(path.join(dir, 'assets', 'gravacao.mp4'), 'fake-mp4');
  fs.writeFileSync(path.join(dir, 'assets', 'fonts', 'Manrope.ttf'), 'fake-font');
  fs.writeFileSync(path.join(dir, 'assets', 'vendor', 'gsap.min.js'), '// gsap');

  const videoJson = {
    name: 'projeto-teste',
    duration: 12,
    recording: 'assets/gravacao.mp4',
    audio: null,
    composition: 'scenes',
    layout: {
      topHeight: 1080,
      fit: 'contain',
      objectPosition: '50% 50%',
      recordingFrame: {
        width: 1080,
        height: 1920,
        x: 0,
        y: -500,
        units: 'pixels in the 1080x1920 canvas; relative to the lower panel',
      },
    },
    punch: { origin: '50% 45%', scale: 1.08 },
    punchIns: [{ at: 4.5, scale: 1.09, hold: 2.0 }],
    captionStyle: { maxWords: 3, maxChars: 22, fontSize: 48, pause: 0.3, keywords: ['clareza'] },
    captions: [
      {
        words: [
          { word: 'Clareza', start: 0.5, end: 1.1 },
          { word: 'na', start: 1.1, end: 1.3 },
          { word: 'fala.', start: 1.3, end: 1.9 },
        ],
      },
    ],
    scenes: [
      {
        type: 'hook',
        start: 0,
        end: 5,
        eyebrow: 'ABERTURA',
        lines: [
          { text: 'Primeiro ponto', at: 0.3 },
          { text: 'com clareza.', at: 1.2, accent: true },
        ],
      },
      {
        type: 'statement',
        start: 5,
        end: 12,
        eyebrow: 'IDEIA',
        text: 'Sincronização preserva edições.',
        at: 5.4,
        marks: [{ text: 'preserva', at: 6.2 }],
      },
    ],
  };

  fs.writeFileSync(path.join(dir, 'video.json'), JSON.stringify(videoJson, null, 2) + '\n');
  return { dir, videoJson };
}

test('syncStudio detecta e transfere edições visuais do Studio para video.json com backup', () => {
  const { dir } = makeTempProject();
  try {
    const c0 = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
    buildScenes(dir, c0);
    recordBuildState(dir);

    assert.equal(detectStudioEdits(dir).hasEdits, false);

    // Simula edição visual feita no HyperFrames Studio em index.html e compositions/upper.html
    const idxPath = path.join(dir, 'index.html');
    let idx = fs.readFileSync(idxPath, 'utf8');
    idx = idx.replace(
      'style="width:1080px;height:1920px;min-width:0;min-height:0;max-width:none;max-height:none;box-sizing:border-box;translate:0px -500px;"',
      'data-hf-studio-box-size="true" style="--hf-studio-width: 1620px; --hf-studio-height: 2880px; width: 1620px; height: 2880px; translate: -270px -812.5px"'
    );
    idx = idx.replace('data-volume="1"', 'data-volume="0.82"');
    idx = idx.replace('data-duration="12"', 'data-duration="12.5"');
    fs.writeFileSync(idxPath, idx);

    const upPath = path.join(dir, 'compositions', 'upper.html');
    let up = fs.readFileSync(upPath, 'utf8');
    up = up.replace(
      'id="s2" class="scene clip" data-start="5" data-duration="7"',
      'id="s2" class="scene clip" data-start="5.5" data-duration="7"'
    );
    fs.writeFileSync(upPath, up);

    const det = detectStudioEdits(dir);
    assert.equal(det.hasEdits, true);
    assert.equal(det.hasStudioAttrs, true);

    // Dry run não altera video.json
    const dry = syncStudio(dir, { dryRun: true });
    assert.equal(dry.changed, true);
    assert.equal(dry.backupPath, null);
    const unchanged = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
    assert.equal(unchanged.layout.recordingFrame.width, 1080);

    // Sync real atualiza video.json e gera backup
    const res = syncStudio(dir);
    assert.equal(res.changed, true);
    assert.ok(res.backupPath && fs.existsSync(res.backupPath));

    const updated = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
    assert.equal(updated.duration, 12.5);
    assert.equal(updated.recordingVolume, 0.82);
    assert.equal(updated.layout.recordingFrame.width, 1620);
    assert.equal(updated.layout.recordingFrame.height, 2880);
    assert.equal(updated.layout.recordingFrame.x, -270);
    assert.equal(updated.layout.recordingFrame.y, -812.5);
    assert.equal(updated.scenes[1].start, 5.5);
    assert.equal(updated.scenes[1].end, 12.5);
    assert.equal(updated.scenes[1].at, 5.9);
    assert.equal(updated.scenes[1].marks[0].at, 6.7);

    // Reconstruir após sync preserva o enquadramento e volume no HTML gerado
    updated.scenes[0].end = 5.5;
    buildScenes(dir, updated);
    const rebuiltIdx = fs.readFileSync(idxPath, 'utf8');
    assert.ok(rebuiltIdx.includes('width:1620px;height:2880px'));
    assert.ok(rebuiltIdx.includes('translate:-270px -812.5px'));
    assert.ok(rebuiltIdx.includes('data-volume="0.82"'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('computeFraming cobre 100% do painel inferior em gravações verticais e horizontais', () => {
  // Retrato 1440x2560 com rosto deslocado para esquerda e para baixo
  const portrait = computeFraming({
    srcW: 1440,
    srcH: 2560,
    topHeight: 1080,
    face: { x: 0.18, yTop: 0.42, width: 0.51, height: 0.29, cx: 0.435, cy: 0.565 },
  });
  assert.ok(portrait.recordingFrame.width >= 1080);
  assert.ok(portrait.recordingFrame.height >= 840);
  assert.ok(portrait.recordingFrame.x <= 0);
  assert.ok(portrait.recordingFrame.x + portrait.recordingFrame.width >= 1080);
  assert.ok(portrait.recordingFrame.y <= 0);
  assert.ok(portrait.recordingFrame.y + portrait.recordingFrame.height >= 840);
  assert.match(portrait.punchOrigin, /^\d+% \d+%$/);

  // Paisagem 1920x1080 (webcam / câmera horizontal) com rosto à direita
  const landscape = computeFraming({
    srcW: 1920,
    srcH: 1080,
    topHeight: 1080,
    face: { x: 0.55, yTop: 0.2, width: 0.18, height: 0.3, cx: 0.64, cy: 0.35 },
  });
  assert.ok(landscape.recordingFrame.width >= 1080);
  assert.ok(landscape.recordingFrame.height >= 840);
  assert.ok(landscape.recordingFrame.x <= 0);
  assert.ok(landscape.recordingFrame.x + landscape.recordingFrame.width >= 1080);
  assert.ok(landscape.recordingFrame.y <= 0);
  assert.ok(landscape.recordingFrame.y + landscape.recordingFrame.height >= 840);
});

test('safeZoneGuide aparece quando ativado e desaparece com HF_SAFE_ZONES=off', () => {
  const { dir, videoJson } = makeTempProject();
  const prevEnv = process.env.HF_SAFE_ZONES;
  try {
    process.env.HF_SAFE_ZONES = 'reels';
    buildScenes(dir, videoJson);
    const withGuide = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    assert.ok(withGuide.includes('id="safe-zone-guide"'));
    assert.ok(withGuide.includes('data-safe-zone="reels"'));

    const qa = analyzeRhythm(dir);
    assert.equal(qa.safeZoneStatus, 'ok');
    assert.ok(qa.safeZoneNotes.some((n) => n.includes('Guia visual de zona segura ativo')));

    process.env.HF_SAFE_ZONES = 'off';
    buildScenes(dir, videoJson);
    const cleanHtml = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    assert.equal(cleanHtml.includes('id="safe-zone-guide"'), false);

    const univ = universalSafeZone(1080, 1920);
    assert.equal(univ.bottom, PLATFORM_SAFE_ZONES.tiktok.bottom);
    assert.equal(univ.top, PLATFORM_SAFE_ZONES.reels.top);
  } finally {
    if (prevEnv === undefined) delete process.env.HF_SAFE_ZONES;
    else process.env.HF_SAFE_ZONES = prevEnv;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('stage-3d, stage-3d-full e cutout-layer geram subcomposições seek-safe com Three.js local', () => {
  const { dir, videoJson } = makeTempProject();
  try {
    fs.mkdirSync(path.join(dir, 'assets', 'broll'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'assets', 'print.png'), 'fake-png');
    fs.writeFileSync(path.join(dir, 'assets', 'broll', 'clip.mp4'), 'fake-mp4');
    fs.writeFileSync(path.join(dir, 'assets', 'broll', 'estrada.mp4'), 'fake-mp4');
    fs.writeFileSync(path.join(dir, 'assets', 'avatar-packed.mp4'), 'fake-mp4');

    videoJson.scenes = [
      {
        type: 'stage-3d',
        start: 0,
        end: 4,
        eyebrow: 'MÉTODO',
        title: 'Palco em perspectiva',
        cameraPath: 'showcase',
        cards: [
          { src: 'assets/print.png', label: 'Diagnóstico' },
          { src: 'assets/broll/clip.mp4', label: 'Entrevista' },
        ],
      },
      {
        type: 'cutout-layer',
        start: 4,
        end: 8,
        eyebrow: 'CAMADAS',
        src: 'assets/avatar-packed.mp4',
        alphaFormat: 'packed',
        bgSrc: 'assets/broll/estrada.mp4',
        backLines: [
          { text: 'CARREIRA', at: 0.2 },
          { text: 'EM MOVIMENTO', at: 0.8, accent: true },
        ],
      },
      {
        type: 'stage-3d-full',
        start: 8,
        end: 12,
        eyebrow: 'FECHAMENTO',
        title: 'Tela cheia 3D',
        cameraPath: 'orbit',
        cards: [{ src: 'assets/print.png', label: 'Resultado' }],
      },
    ];

    buildScenes(dir, videoJson);

    // Three.js local copiado para assets/vendor/
    assert.ok(fs.existsSync(path.join(dir, 'assets', 'vendor', 'three.module.js')));
    assert.ok(fs.existsSync(path.join(dir, 'assets', 'vendor', 'three.core.js')));

    // Subcomposições geradas com contrato seek-safe
    const s1Html = fs.readFileSync(path.join(dir, 'compositions', 's1-3d.html'), 'utf8');
    const s2Html = fs.readFileSync(path.join(dir, 'compositions', 's2-cutout.html'), 'utf8');
    const s3Html = fs.readFileSync(path.join(dir, 'compositions', 's3-3d.html'), 'utf8');
    const idxHtml = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');

    for (const h of [s1Html, s2Html, s3Html]) {
      assert.ok(h.includes('<template>'));
      assert.ok(h.includes("window.addEventListener('hf-seek'"));
      assert.ok(h.includes('function getFrameSource('));
      assert.equal(h.includes('querySelector(`'), false);
    }

    assert.ok(s1Html.includes('id="s1-3d-v1"'));
    assert.ok(s1Html.includes("from './assets/vendor/three.module.js'"));
    assert.ok(s2Html.includes('id="s2-cutout-cutout-vid"'));
    assert.ok(s2Html.includes('id="s2-cutout-bg-vid"'));

    // Montagem correta no index.html (1080x1080 para stage-3d, 1080x1920 para full/cutout)
    assert.ok(idxHtml.includes('data-composition-id="s1-3d" data-composition-src="compositions/s1-3d.html" data-start="0" data-duration="4" data-track-index="6" data-track-kind="graphics" data-width="1080" data-height="1080"'));
    assert.ok(idxHtml.includes('data-composition-id="s2-cutout" data-composition-src="compositions/s2-cutout.html" data-start="4" data-duration="4" data-track-index="6" data-track-kind="graphics" data-width="1080" data-height="1920"'));
    assert.ok(idxHtml.includes('data-composition-id="s3-3d" data-composition-src="compositions/s3-3d.html" data-start="8" data-duration="4" data-track-index="6" data-track-kind="graphics" data-width="1080" data-height="1920"'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('media_prep normaliza vídeo com GOP curto (<= 0.55s em 30fps) para render determinístico', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-mediaprep-'));
  try {
    const raw = path.join(tmpDir, 'raw.mp4');
    const out = path.join(tmpDir, 'prepped.mp4');
    const gen = spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=25:duration=2',
      '-c:v', 'libx264', '-g', '250', '-pix_fmt', 'yuv420p',
      raw,
    ]);
    assert.equal(gen.status, 0);

    const res = normalizeVideoForRender(raw, out, { fps: 30, gop: 15 });
    assert.equal(res.fps, 30);
    assert.equal(res.gop, 15);
    const gap = measureMaxKeyframeGap(out);
    assert.ok(gap !== null && gap <= 0.55, `Esperado intervalo keyframe <= 0.55s, obtido ${gap}s`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('audio_pipeline masteriza com preset, foley orgânico e gera audio-qa.json sem clipping', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-audiopipe-'));
  try {
    const voice = path.join(tmpDir, 'voice.wav');
    const cues = path.join(tmpDir, 'cues.json');
    const out = path.join(tmpDir, 'master.m4a');
    const qaOut = path.join(tmpDir, 'audio-qa.json');
    const gen = spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'sine=frequency=220:duration=2.5',
      '-ac', '2', '-ar', '48000', voice,
    ]);
    assert.equal(gen.status, 0);

    fs.writeFileSync(cues, JSON.stringify([
      { time_ms: 200, sfx: 'whoosh', volume: 0.25 },
      { time_ms: 900, sfx: 'pop', volume: 0.25 },
      { time_ms: 1500, sfx: 'ding', volume: 0.25 },
    ]));

    const run = spawnSync('python3', [
      path.resolve('scripts/audio_pipeline.py'),
      '--voice', voice,
      '--cues', cues,
      '--preset', 'anuncio',
      '--output', out,
      '--qa-out', qaOut,
    ], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(fs.existsSync(out));
    assert.ok(fs.existsSync(qaOut));

    const qa = JSON.parse(fs.readFileSync(qaOut, 'utf8'));
    assert.equal(qa.preset, 'anuncio');
    assert.equal(qa.sfx_count, 3);
    assert.equal(qa.clipping, false);
    assert.equal(typeof qa.integrated_lufs, 'number');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('doctor valida núcleo do estúdio sem erros críticos', () => {
  const rep = runDoctor(path.resolve('.'), { silent: true });
  assert.equal(rep.ok, true);
  assert.equal(rep.errors, 0);
  assert.ok(rep.checks.some((c) => c.name === 'Three.js (cenas 3D)' && c.status === 'ok'));
  assert.ok(rep.checks.some((c) => c.name === 'Biblioteca SFX / Foley' && c.status === 'ok'));
});

test('Brand Kits listam marcas válidas e aplicam tema preservando cenas e keywords', () => {
  const root = path.resolve('.');
  const brands = listBrands(root);
  assert.ok(brands.length >= 5);
  assert.ok(brands.some((b) => b.id === 'kaiketsu'));
  assert.ok(brands.some((b) => b.id === '7mova'));
  assert.ok(brands.some((b) => b.id === 'dublo'));

  const { dir } = makeTempProject();
  try {
    const res = applyBrandToProject(root, dir, '7mova');
    assert.equal(res.applied, true);
    assert.equal(res.brand.id, '7mova');

    const updated = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
    assert.equal(updated.brand, '7mova');
    assert.equal(updated.badge, '7MOVA');
    assert.equal(updated.audioPreset, 'dinamico');
    assert.equal(updated.theme.background, '#0f172a');
    assert.equal(updated.theme.accent, '#38bdf8');
    assert.deepEqual(updated.captionStyle.keywords, ['clareza']);
    assert.equal(updated.scenes.length, 2);

    buildScenes(dir, updated);
    const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    assert.ok(html.includes('#0f172a'));
    assert.ok(html.includes('#38bdf8'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('draftScenesForProject gera cenas variadas aprovadas no QA de ritmo', () => {
  const { dir, videoJson } = makeTempProject();
  try {
    videoJson.duration = 20;
    const captions = [
      { words: [{ word: 'Você', start: 0.2, end: 0.6 }, { word: 'trabalha', start: 0.6, end: 1.2 }, { word: 'muito', start: 1.2, end: 1.7 }, { word: 'mas', start: 1.7, end: 2.0 }, { word: 'sente', start: 2.0, end: 2.5 }, { word: 'estagnação?', start: 2.5, end: 3.4 }] },
      { words: [{ word: 'Sem', start: 3.9, end: 4.3 }, { word: 'clareza', start: 4.3, end: 5.0 }, { word: 'de', start: 5.0, end: 5.2 }, { word: 'direção', start: 5.2, end: 6.0 }, { word: 'cada', start: 6.0, end: 6.5 }, { word: 'esforço', start: 6.5, end: 7.3 }, { word: 'se', start: 7.3, end: 7.6 }, { word: 'dispersa.', start: 7.6, end: 8.5 }] },
      { words: [{ word: 'Primeiro', start: 9.0, end: 9.6 }, { word: 'organizamos', start: 9.6, end: 10.5 }, { word: 'perfil', start: 10.5, end: 11.2 }, { word: 'depois', start: 11.2, end: 11.8 }, { word: 'definimos', start: 11.8, end: 12.6 }, { word: 'plano', start: 12.6, end: 13.2 }, { word: 'prático.', start: 13.2, end: 14.0 }] },
      { words: [{ word: 'Conheça', start: 14.5, end: 15.3 }, { word: 'a', start: 15.3, end: 15.5 }, { word: 'Mentoria', start: 15.5, end: 16.5 }, { word: 'Kaiketsu', start: 16.5, end: 17.5 }, { word: 'e', start: 17.5, end: 17.8 }, { word: 'dê', start: 17.8, end: 18.2 }, { word: 'o', start: 18.2, end: 18.4 }, { word: 'próximo', start: 18.4, end: 19.1 }, { word: 'passo.', start: 19.1, end: 19.8 }] },
    ];
    videoJson.captions = captions;
    fs.writeFileSync(path.join(dir, 'video.json'), JSON.stringify(videoJson, null, 2) + '\n');
    fs.writeFileSync(path.join(dir, 'legendas.json'), JSON.stringify({ reviewed: true, language: 'pt-BR', captions }, null, 2) + '\n');

    const res = draftScenesForProject(dir);
    assert.ok(res.sceneCount >= 4);
    assert.ok(res.uniqueTypes.length >= 3);
    assert.ok(res.backupPath && fs.existsSync(res.backupPath));

    const updated = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
    buildScenes(dir, updated);
    const qa = analyzeRhythm(dir);
    assert.equal(qa.pass, true, `QA falhou: ${qa.warnings.join('; ')}`);
    assert.ok(qa.firstChangeSec <= 1.5);
    assert.ok(qa.maxGap.span <= 3.5);
    assert.ok(qa.maxConsecutiveSameType < 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('dashboard handler responde HTML completo, APIs, nextStep e proteção de mídia', async () => {
  const invoke = async (method, url, jsonBody = null) => {
    let status = 0, body = '';
    const listeners = {};
    const req = {
      method,
      url,
      headers: {},
      on(ev, fn) {
        listeners[ev] = fn;
        if (ev === 'end') {
          if (jsonBody && listeners.data) listeners.data(JSON.stringify(jsonBody));
          fn();
        }
      },
    };
    const res = {
      writeHead(s) { status = s; },
      end(chunk) { body = String(chunk ?? ''); },
    };
    await handleDashboardRequest(path.resolve('.'), req, res);
    return { status, body };
  };

  const htmlRes = await invoke('GET', '/');
  assert.equal(htmlRes.status, 200);
  assert.ok(htmlRes.body.includes('Dublo'));
  assert.ok(htmlRes.body.includes('/api/assets/brand/dublo-mark-favicon.svg'));
  assert.ok(htmlRes.body.includes('Timeline NLE'));
  assert.ok(htmlRes.body.includes('nlePlayhead'));
  assert.ok(htmlRes.body.includes('nleVideo'));
  assert.ok(htmlRes.body.includes('startSceneResize'));
  assert.ok(htmlRes.body.includes('Cenário / Modo Visual'));
  assert.ok(htmlRes.body.includes('Editor de Cenas'));
  assert.ok(htmlRes.body.includes('splitSceneAtPlayhead'));
  assert.ok(htmlRes.body.includes('startPunchDrag'));
  assert.ok(htmlRes.body.includes('addPunchInAtPlayhead'));
  assert.ok(htmlRes.body.includes('Legendas'));
  assert.ok(htmlRes.body.includes('Studio Ao Vivo'));
  assert.ok(htmlRes.body.includes('Tempo real (SSE)'));
  assert.ok(htmlRes.body.includes('+ Novo Vídeo'));
  assert.ok(htmlRes.body.includes('openDoctorModal'));
  assert.ok(htmlRes.body.includes('Clonar Vídeo'));
  assert.ok(htmlRes.body.includes('Com meu Avatar'));
  assert.ok(htmlRes.body.includes('Só minha voz (sem aparecer)'));
  assert.ok(htmlRes.body.includes('closedby="any"'));
  const scriptMatch = htmlRes.body.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'DASHBOARD_HTML deve conter bloco <script>');
  assert.doesNotThrow(() => new Function(scriptMatch[1]), 'JS inline do dashboard deve compilar sem erros');
  assert.equal(/\besc\(/.test(scriptMatch[1]), false, 'Usar escHtml() e nunca esc() indefinido no dashboard');
  assert.equal((scriptMatch[1].match(/function splitSceneAtPlayhead/g) || []).length, 1, 'splitSceneAtPlayhead não deve estar duplicada');

  const capsRes = await invoke('GET', '/api/capabilities');
  assert.equal(capsRes.status, 200);
  const caps = JSON.parse(capsRes.body);
  assert.equal(typeof caps.heygenConfigured, 'boolean');
  assert.equal(typeof caps.ffmpegAvailable, 'boolean');

  const logoRes = await invoke('GET', '/api/assets/brand/dublo-mark-favicon.svg');
  assert.equal(logoRes.status, 200);
  assert.ok(logoRes.body.includes('<svg'));

  const badClone = await invoke('POST', '/api/clone/start', { mode: 'modo-invalido' });
  assert.equal(badClone.status, 400);

  const projRes = await invoke('GET', '/api/projects');
  assert.equal(projRes.status, 200);
  const projects = JSON.parse(projRes.body);
  assert.ok(Array.isArray(projects) && projects.length > 0);
  assert.ok(projects[0].nextStep && typeof projects[0].nextStep.action === 'string');

  const detailRes = await invoke('GET', `/api/project/${projects[0].slug}`);
  assert.equal(detailRes.status, 200);
  const detail = JSON.parse(detailRes.body);
  assert.equal(detail.slug, projects[0].slug);

  const brandsRes = await invoke('GET', '/api/brands');
  assert.equal(brandsRes.status, 200);
  const brands = JSON.parse(brandsRes.body);
  assert.ok(Array.isArray(brands) && brands.length >= 4);

  const tmpBrandId = `teste-brand-${Date.now()}`;
  const tmpBrandFile = path.join(path.resolve('.'), 'brands', `${tmpBrandId}.json`);
  try {
    const createBrandRes = await invoke('POST', '/api/brands', {
      id: tmpBrandId,
      name: 'Marca Teste',
      badge: 'TESTE',
      series: 'SÉRIE',
      audioPreset: 'editorial',
      theme: { background: '#0d1117', foreground: '#eef3f8', accent: '#38bdf8', secondary: '#64748b' },
      captionStyle: { variant: 'clean', maxWords: 3, maxChars: 22, fontSize: 50, uppercase: false },
    });
    assert.equal(createBrandRes.status, 200);
    const createdBrand = JSON.parse(createBrandRes.body);
    assert.equal(createdBrand.ok, true);
    assert.equal(createdBrand.brand.id, tmpBrandId);
    assert.ok(fs.existsSync(tmpBrandFile));
  } finally {
    fs.rmSync(tmpBrandFile, { force: true });
  }

  // Proteção contra path traversal em /api/media/
  const badMedia = await invoke('GET', '/api/media/..%2F..%2F/exports/secret.mp4');
  assert.equal(badMedia.status, 400);

  // Validação em /api/new com slug inválido
  const badNew = await invoke('POST', '/api/new', { slug: 'INVALID SLUG!', source: '/tmp/a.mp4' });
  assert.equal(badNew.status, 400);
});

test('project_editor salva cenas e legendas com validação, backup e rebuild', () => {
  const { dir, videoJson } = makeTempProject();
  try {
    fs.mkdirSync(path.join(dir, 'assets', 'broll'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'assets', 'broll', 'cena.mp4'), 'fake');
    const assets = listProjectAssets(dir);
    assert.ok(assets.includes('assets/gravacao.mp4'));
    assert.ok(assets.includes('assets/broll/cena.mp4'));

    const resScenes = saveProjectScenes(dir, {
      scenes: [
        { type: 'hook', start: 0, end: 4, eyebrow: 'INÍCIO', lines: [{ text: 'Editado na UI', at: 0.2, accent: true }] },
        { type: 'statement', start: 4, end: 12, eyebrow: 'MEIO', text: 'Fluxo salvo com sucesso.', at: 4.3 },
      ],
      punchIns: [{ at: 6.0, scale: 1.1, hold: 1.5 }],
      rebuild: true,
    });
    assert.equal(resScenes.ok, true);
    assert.equal(resScenes.sceneCount, 2);
    assert.ok(fs.existsSync(resScenes.backupPath));
    assert.ok(fs.readFileSync(path.join(dir, 'compositions', 'upper.html'), 'utf8').includes('Editado na UI'));

    const resCaps = saveProjectCaptions(dir, {
      captions: [
        {
          words: [
            { word: 'Clareza', start: 0.5, end: 1.1 },
            { word: 'total', start: 1.1, end: 1.6 },
          ],
        },
      ],
      captionStyle: { variant: 'clean', fontSize: 52, uppercase: true, keywords: ['total'] },
      rebuild: true,
    });
    assert.equal(resCaps.ok, true);
    assert.equal(resCaps.keywords, 1);
    const leg = JSON.parse(fs.readFileSync(path.join(dir, 'legendas.json'), 'utf8'));
    assert.equal(leg.reviewed, true);
    assert.equal(leg.captions[0].words[1].word, 'total');
    assert.ok(fs.readFileSync(path.join(dir, 'transcricao.txt'), 'utf8').includes('Clareza total'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('media_library salva uploads (imagem e b-roll normalizado) e lista biblioteca compartilhada', () => {
  const { dir } = makeTempProject();
  try {
    // Upload de imagem para screens
    const imgRes = saveUploadedAsset(dir, 'Print Tela.png', Buffer.from('fake-png-bytes'), 'screens');
    assert.equal(imgRes.ok, true);
    assert.equal(imgRes.relativePath, 'assets/screens/print-tela.png');
    assert.ok(fs.existsSync(path.join(dir, imgRes.relativePath)));

    // Upload de vídeo real para broll (deve normalizar com GOP 15)
    const tmpVid = path.join(dir, 'work', 'src.mp4');
    const gen = spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24:duration=1',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', tmpVid,
    ]);
    assert.equal(gen.status, 0);
    const vidBuf = fs.readFileSync(tmpVid);
    const vidRes = saveUploadedAsset(dir, 'Clipe Teste.mp4', vidBuf, 'broll');
    assert.equal(vidRes.ok, true);
    assert.equal(vidRes.normalized, true);
    assert.equal(vidRes.relativePath, 'assets/broll/clipe-teste.mp4');
    assert.ok(vidRes.meta.maxKeyframeGapSec <= 0.55);

    const media = listProjectMediaDetailed(dir);
    assert.ok(media.some((m) => m.path === 'assets/screens/print-tela.png' && m.kind === 'image'));
    assert.ok(media.some((m) => m.path === 'assets/broll/clipe-teste.mp4' && m.kind === 'video'));

    const lib = listSharedLibrary(path.resolve('.'));
    assert.ok(Array.isArray(lib));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('job_runner executa comando com streaming SSE de logs e progresso', async () => {
  const job = createJob({
    label: 'teste-sse',
    command: process.execPath,
    args: ['-e', 'console.log("Etapa 1 40%"); console.log("Etapa 2 100%");'],
    cwd: path.resolve('.'),
  });

  const chunks = [];
  await new Promise((resolve) => {
    const fakeReq = { on() {} };
    const fakeRes = {
      writeHead() {},
      write(chunk) { chunks.push(chunk); },
      end() { resolve(); },
    };
    attachSseClient(job, fakeReq, fakeRes);
    const timer = setInterval(() => {
      if (job.status !== 'running') {
        clearInterval(timer);
        resolve();
      }
    }, 20);
  });

  const fullSse = chunks.join('');
  assert.equal(job.status, 'done');
  assert.equal(job.progress, 100);
  assert.ok(fullSse.includes('Etapa 1 40%'));
  assert.ok(fullSse.includes('event: done'));
});

test('create_from_script lista fontes editoriais e cria storyboard completo a partir de roteiro', () => {
  const root = path.resolve('.');
  const ed = listEditorialSources(root);
  assert.ok(Array.isArray(ed.scripts) && ed.scripts.length >= 1);
  assert.ok(Array.isArray(ed.radarItems) && ed.radarItems.length >= 1);

  const testSlug = `teste-roteiro-${Date.now()}`;
  const destDir = path.join(root, 'videos', testSlug);
  try {
    const res = createProjectFromScript(root, {
      slug: testSlug,
      brand: '7mova',
      mode: 'storyboard',
      scriptText: 'Você trabalha duro mas sente a carreira estagnada? Com método e clareza você organiza seu perfil e define o próximo passo. Conheça a Mentoria Kaiketsu e conquiste novas oportunidades agora.',
    });
    assert.equal(res.ok, true);
    assert.equal(res.mode, 'storyboard');
    assert.ok(res.sceneCount >= 2);
    assert.ok(fs.existsSync(path.join(destDir, 'index.html')));
    assert.ok(fs.existsSync(path.join(destDir, 'roteiro-para-gravar.txt')));
    const v = JSON.parse(fs.readFileSync(path.join(destDir, 'video.json'), 'utf8'));
    assert.equal(v.brand, '7mova');
  } finally {
    fs.rmSync(destDir, { recursive: true, force: true });
  }
});

test('virtual-studio-3d gera subcomposição 3D com dissolução pixelada e Three.js local', () => {
  const { dir, videoJson } = makeTempProject();
  try {
    fs.writeFileSync(path.join(dir, 'assets', 'cutout-packed.mp4'), 'fake-mp4');
    videoJson.scenes = [
      {
        type: 'virtual-studio-3d',
        start: 0,
        end: 12,
        eyebrow: 'ESTÚDIO 3D',
        src: 'assets/cutout-packed.mp4',
        alphaFormat: 'packed',
        dissolveAt: 0.3,
        dissolveDuration: 1.4,
        illuminateAt: 1.2,
        backLines: [{ text: 'CONTEÚDO 2.0', at: 1.5, accent: true }],
      },
    ];
    buildScenes(dir, videoJson);
    const vstudioHtml = fs.readFileSync(path.join(dir, 'compositions', 's1-vstudio.html'), 'utf8');
    const idxHtml = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    assert.ok(vstudioHtml.includes('<canvas id="studio3d"'));
    assert.ok(vstudioHtml.includes('<canvas id="roomCanvas"'));
    assert.ok(vstudioHtml.includes('<canvas id="cutoutCanvas"'));
    assert.ok(vstudioHtml.includes("window.addEventListener('hf-seek'"));
    assert.ok(vstudioHtml.includes("from './assets/vendor/three.module.js'"));
    assert.ok(idxHtml.includes('data-composition-id="s1-vstudio" data-composition-src="compositions/s1-vstudio.html"'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('interpretNleCommand aplica plano da IA em cenas, keywords e ações com rebuild', async () => {
  const { dir, videoJson } = makeTempProject();
  try {
    videoJson.scenes = [
      { type: 'hook', start: 0, end: 5, eyebrow: 'GANCHO', title: 'Teste' },
      { type: 'statement', start: 5, end: 12, eyebrow: 'PONTO', title: 'Base' },
    ];
    fs.writeFileSync(path.join(dir, 'video.json'), JSON.stringify(videoJson, null, 2));

    const res = await interpretNleCommand({
      projectDir: dir,
      prompt: 'coloca a cena 2 em 3d e destaca a palavra teste',
      playheadSec: 6.2,
      selectedSceneIdx: 1,
      generateFn: async () => ({
        summary: 'Cena 2 alterada para virtual-studio-3d e palavra-chave adicionada.',
        scenes: [
          { type: 'hook', start: 0, end: 5, eyebrow: 'GANCHO', title: 'Teste' },
          { type: 'virtual-studio-3d', start: 5, end: 12, eyebrow: 'PONTO', title: 'Base' },
        ],
        punchIns: [{ at: 6.2, scale: 1.08, hold: 1.2 }],
        keywords: ['TESTE'],
        actions: ['cutout-auto'],
        selectSceneIdx: 1,
      }),
    });

    assert.equal(res.ok, true);
    assert.equal(res.mode, 'gemini');
    assert.equal(res.updatedScenes, true);
    assert.equal(res.updatedKeywords, true);
    assert.deepEqual(res.pendingActions, ['cutout-auto']);
    const saved = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
    assert.equal(saved.scenes[1].type, 'virtual-studio-3d');
    assert.equal(saved.punchIns.length, 1);
    assert.deepEqual(saved.captionStyle.keywords, ['TESTE']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('detectUserAiProvider prioriza CLI instalada do usuário sem exigir API key e interpretNleCommand executa via agy', async () => {
  const allFound = listUserAiProviders({
    findBinFn: (name) => (['agy', 'claude', 'codex', 'gemini'].includes(name) ? `/usr/local/bin/${name}` : null),
    apiKey: '',
  });
  assert.deepEqual(allFound.map((p) => p.id), ['agy', 'claude', 'codex', 'gemini']);

  const provider = detectUserAiProvider({
    findBinFn: (name) => (name === 'agy' ? '/usr/local/bin/agy' : null),
    apiKey: '',
    preferred: '',
  });
  assert.equal(provider?.id, 'agy');
  assert.equal(provider?.label, 'Antigravity (agy)');

  const extracted = extractJsonFromAiOutput(
    JSON.stringify({
      result: '```json\n{"summary":"Zoom adicionado.","punchIns":[{"at":3,"scale":1.08,"hold":1.2}]}\n```',
    })
  );
  assert.equal(extracted.summary, 'Zoom adicionado.');
  assert.equal(extracted.punchIns.length, 1);

  const { dir, videoJson } = makeTempProject();
  try {
    videoJson.scenes = [{ type: 'hook', start: 0, end: 12, eyebrow: 'GANCHO', title: 'Teste' }];
    fs.writeFileSync(path.join(dir, 'video.json'), JSON.stringify(videoJson, null, 2));

    let capturedArgs = null;
    const res = await interpretNleCommand({
      projectDir: dir,
      prompt: 'adiciona zoom aos 3s',
      playheadSec: 3,
      selectedSceneIdx: 0,
      providerOverride: provider,
      execFn: async (bin, args) => {
        capturedArgs = { bin, args };
        return {
          stdout: JSON.stringify({
            result: JSON.stringify({
              summary: 'Zoom aplicado via Antigravity CLI.',
              punchIns: [{ at: 3, scale: 1.08, hold: 1.2 }],
            }),
          }),
          stderr: '',
        };
      },
    });

    assert.equal(res.ok, true);
    assert.equal(res.mode, 'agy');
    assert.equal(res.providerLabel, 'Antigravity (agy)');
    assert.equal(capturedArgs.bin, '/usr/local/bin/agy');
    assert.ok(capturedArgs.args.includes('--output-format'));
    const saved = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
    assert.equal(saved.punchIns.length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('clone_video analisa referência, gera miniatura e cria projeto clonado storyboard', async () => {
  const root = path.resolve('.');
  const caps = getStudioCapabilities();
  assert.equal(typeof caps.ffmpegAvailable, 'boolean');
  assert.equal(slugifyTitle('Vídeo de Teste #01!'), 'video-de-teste-01');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-clone-test-'));
  const sampleMp4 = path.join(tmpDir, 'ref-sample.mp4');
  const testSlug = `teste-clone-${Date.now()}`;
  const destDir = path.join(root, 'videos', testSlug);
  let createdRefId = null;
  try {
    const gen = spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'testsrc2=size=360x640:rate=24:duration=1.5',
      '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest',
      sampleMp4,
    ]);
    assert.equal(gen.status, 0);

    const analysis = analyzeReferenceVideo(root, {
      filePath: sampleMp4,
      skipTranscribe: true,
    });
    createdRefId = analysis.refId;
    assert.equal(analysis.ok, true);
    assert.equal(analysis.fromLibrary, false);
    assert.ok(analysis.duration >= 1.2);
    assert.equal(analysis.width, 360);
    assert.equal(analysis.height, 640);
    assert.ok(analysis.thumbnail && analysis.thumbnail.startsWith('data:image/jpeg;base64,'));

    // Reenviar o mesmo arquivo deve retornar instantaneamente da biblioteca (deduplicação por hash)
    const cached = analyzeReferenceVideo(root, {
      filePath: sampleMp4,
      skipTranscribe: true,
    });
    assert.equal(cached.ok, true);
    assert.equal(cached.fromLibrary, true);
    assert.equal(cached.refId, analysis.refId);

    // Atualiza tags/notas/favorito na biblioteca
    const updated = updateReferenceMeta(root, analysis.refId, {
      tags: ['teste', 'dedupe'],
      notes: 'Nota de teste',
      favorite: true,
    });
    assert.equal(updated.favorite, true);
    assert.deepEqual(updated.tags, ['teste', 'dedupe']);

    const created = await createClonedProject(root, {
      slug: testSlug,
      refId: analysis.refId,
      mode: 'storyboard',
      brand: '7mova',
      scriptText: 'Você quer gravar mais rápido sem perder qualidade? Com este fluxo você escolhe entre seu avatar ou só sua voz. Experimente no estúdio agora.',
    }, () => {});

    assert.equal(created.ok, true);
    assert.equal(created.slug, testSlug);
    assert.ok(fs.existsSync(path.join(destDir, 'index.html')));
    assert.ok(fs.existsSync(path.join(destDir, 'referencia.json')));
    assert.ok(fs.existsSync(path.join(destDir, 'roteiro-para-gravar.txt')));

    // Verifica rastreio de uso do projeto gerado
    const afterUse = getReferenceById(root, analysis.refId);
    assert.ok(afterUse.usedInProjects.some((u) => u.slug === testSlug && u.brand === '7mova'));

    // Verifica busca na biblioteca e normalização de URLs
    const found = listReferences(root, { tag: 'dedupe', used: 'used', favorite: true });
    assert.ok(found.items.some((it) => it.refId === analysis.refId));

    const ig1 = parseCanonicalUrl('https://www.instagram.com/reels/DgXu7ypyADn/?igsh=abc123');
    const ig2 = parseCanonicalUrl('https://instagram.com/reel/DgXu7ypyADn');
    assert.equal(ig1.canonicalKey, 'instagram:DgXu7ypyADn');
    assert.equal(ig1.canonicalKey, ig2.canonicalKey);

    const yt1 = parseCanonicalUrl('https://youtu.be/dQw4w9WgXcQ?si=xyz');
    const yt2 = parseCanonicalUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ');
    assert.equal(yt1.canonicalKey, 'youtube:dQw4w9WgXcQ');
    assert.equal(yt1.canonicalKey, yt2.canonicalKey);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(destDir, { recursive: true, force: true });
    if (createdRefId) deleteReference(root, createdRefId);
  }
});

test('brand_from_url extrai sinais do site, baixa logo e gera Brand Kit via IA local', async () => {
  const html = `<!doctype html><html><head>
    <title>Norte Digital | Automação para Criadores</title>
    <meta name="description" content="Plataforma de automação de conteúdo e vídeo para criadores.">
    <meta name="theme-color" content="#0ea5e9">
    <link rel="icon" href="/favicon.svg">
  </head><body>
    <header><img src="/assets/logo-norte.svg" class="site-logo" alt="Norte Digital Logo"></header>
    <main><h1>Produza mais vídeos em menos tempo</h1><p>Ajudamos criadores a escalar produção.</p></main>
  </body></html>`;

  const signals = extractSiteSignals(html, 'https://nortedigital.example/sobre');
  assert.equal(signals.themeColor, '#0ea5e9');
  assert.equal(signals.logoCandidates[0].url, 'https://nortedigital.example/assets/logo-norte.svg');
  assert.ok(signals.textSummary.includes('Produza mais vídeos'));

  const fakeSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#0ea5e9"/></svg>');
  const root = path.resolve('.');
  const expectedLogo = path.join(root, 'brands', 'logos', 'norte-digital.svg');
  try {
    const res = await generateBrandFromUrl(root, {
      url: 'nortedigital.example',
      providerOverride: { id: 'claude', label: 'Claude Code', bin: '/usr/local/bin/claude' },
      fetchFn: async (targetUrl) => {
        if (String(targetUrl).endsWith('.svg')) {
          return {
            ok: true,
            status: 200,
            headers: new Headers({ 'content-type': 'image/svg+xml' }),
            arrayBuffer: async () => fakeSvg,
          };
        }
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'text/html' }),
          text: async () => html,
        };
      },
      execFn: async () => ({
        stdout: JSON.stringify({
          id: 'norte-digital',
          name: 'Norte Digital',
          description: 'Visual moderno focado em criadores e automação.',
          badge: 'NORTE',
          series: 'AUTOMAÇÃO DE CONTEÚDO',
          businessSummary: 'Plataforma que ajuda criadores a escalar vídeos com automação.',
          audience: 'Criadores de conteúdo',
          tone: 'Direto e prático',
          keywords: ['automação', 'vídeos', 'criadores'],
          audioPreset: 'dinamico',
          logoUrl: 'https://nortedigital.example/assets/logo-norte.svg',
          theme: { background: '#0b1120', foreground: '#f8fafc', accent: '#0ea5e9', secondary: '#64748b' },
          captionStyle: { variant: 'clean', maxWords: 3, maxChars: 22, fontSize: 50, uppercase: false },
        }),
        stderr: '',
      }),
    });

    assert.equal(res.ok, true);
    assert.equal(res.provider.id, 'claude');
    assert.equal(res.brand.id, 'norte-digital');
    assert.equal(res.brand.logoFile, 'logos/norte-digital.svg');
    assert.ok(res.brand.businessSummary.includes('criadores'));
    assert.ok(fs.existsSync(expectedLogo));
  } finally {
    fs.rmSync(expectedLogo, { force: true });
  }
});

test('brand_voice_session persiste conversa, atualiza Brand Kit e gera recomendação local', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dublo-voice-test-'));
  try {
    const s0 = createNewSession(tmpRoot);
    assert.ok(s0.id.startsWith('sessao-'));
    assert.equal(s0.messages.length, 1);

    const turn1 = await runBrandVoiceTurn(tmpRoot, s0, {
      userText: 'Sou da Veloce Tech, criamos sistemas de atendimento rápido para clínicas médicas.',
      providerOverride: null,
    });
    assert.equal(turn1.ok, true);
    assert.ok(turn1.session.brandDraft.businessSummary.includes('Veloce Tech'));

    // Simula edição manual no painel e reabertura da sessão
    turn1.session.brandDraft.name = 'Veloce Tech';
    turn1.session.brandDraft.id = 'veloce-tech';
    const turn2 = await runBrandVoiceTurn(tmpRoot, turn1.session, {
      userText: 'Nosso público são donos de clínicas odontológicas e médicas que perdem pacientes no WhatsApp.',
      providerOverride: null,
    });
    assert.equal(turn2.ok, true);
    assert.ok(turn2.session.recommendation && turn2.session.recommendation.title);

    const reloaded = loadOrCreateSession(tmpRoot, s0.id);
    assert.equal(reloaded.brandDraft.name, 'Veloce Tech');
    assert.ok(reloaded.messages.length >= 5);

    const saved = saveSessionBrandKit(tmpRoot, reloaded);
    assert.equal(saved.id, 'veloce-tech');
    assert.ok(fs.existsSync(path.join(tmpRoot, 'brands', 'veloce-tech.json')));

    // Valida síntese de fala local no macOS se `say` estiver disponível
    if (fs.existsSync('/usr/bin/say')) {
      const wav = synthesizeVoicePtBr('Teste rápido de voz da Dublo.');
      assert.ok(Buffer.isBuffer(wav) && wav.length > 1000);
      assert.equal(wav.subarray(0, 4).toString('ascii'), 'RIFF');
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
