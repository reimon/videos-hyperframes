import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import './layer_effects.js';
import { interpretNleCommand } from './ai_command.mjs';

const { insert, occurrences } = globalThis.LayerEffects;

function makeNleTempProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-le-'));
  fs.mkdirSync(path.join(dir, 'assets', 'fonts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'compositions'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'assets', 'cutout-packed.mp4'), 'fake-mp4');
  fs.writeFileSync(path.join(dir, 'assets', 'clean-bg.png'), 'fake-png');
  fs.writeFileSync(path.join(dir, 'assets', 'gravacao.mp4'), 'fake-mp4');
  const captions = Array.from({ length: 28 }, (_, i) => ({
    start: i * 0.5,
    end: i * 0.5 + 0.4,
    words: [{ word: i === 26 ? 'Planejamento' : i === 2 || i === 10 ? 'foco' : `palavra${i}`, start: i * 0.5, end: i * 0.5 + 0.35 }],
  }));
  const video = {
    slug: 'teste-layer-effects',
    brand: 'editorial-claro',
    composition: 'scenes',
    recording: 'assets/gravacao.mp4',
    duration: 15,
    scenes: [
      { type: 'statement', start: 0, end: 7, text: 'A' },
      { type: 'statement', start: 7, end: 15, text: 'B' },
    ],
  };
  fs.writeFileSync(path.join(dir, 'video.json'), JSON.stringify(video, null, 2));
  fs.writeFileSync(path.join(dir, 'legendas.json'), JSON.stringify({ captions }, null, 2));
  return dir;
}

test('insere no intervalo e preserva cenas adjacentes', () => {
  const source = [{ type: 'statement', start: 0, end: 2, text: 'A' }, { type: 'statement', start: 2, end: 4, text: 'B' }];
  const result = insert(source, { type: 'code-body', start: 1, end: 4 }, 5);
  assert.deepEqual(result.scenes.map((s) => [s.type, s.start, s.end]), [['statement', 0, 1], ['code-body', 1, 4]]);
  assert.equal(source[0].end, 2);
  assert.equal(result.index, 1);
});

test('insere atravessando múltiplas cenas e em lacunas', () => {
  const withGap = [{ type: 'statement', start: 0, end: 2, text: 'A' }, { type: 'statement', start: 5, end: 8, text: 'B' }];
  const r1 = insert(withGap, { type: 'orbit-ring', start: 2.5, end: 4.5 }, 10);
  assert.deepEqual(r1.scenes.map((s) => [s.type, s.start, s.end]), [['statement', 0, 2], ['orbit-ring', 2.5, 4.5], ['statement', 5, 8]]);
  const r2 = insert(withGap, { type: 'live-cursor', start: 1, end: 6 }, 10);
  assert.deepEqual(r2.scenes.map((s) => [s.type, s.start, s.end]), [['statement', 0, 1], ['live-cursor', 1, 6], ['statement', 6, 8]]);
});

test('rejeita retomada de cena animada sem alterar a fonte', () => {
  const source = [{ type: 'list', start: 0, end: 5, items: [{ at: 3, text: 'A' }] }];
  assert.throws(() => insert(source, { type: 'code-body', start: 1, end: 2 }, 5), /reiniciar/);
  assert.equal(source[0].end, 5);
});

test('valida fim e encontra todas as palavras normalizadas', () => {
  assert.throws(() => insert([], { type: 'code-body', start: 5, end: 6 }, 5), /inválido/);
  const captions = Array.from({ length: 30 }, (_, i) => ({ words: [{ word: 'Ação,', start: i, end: i + 0.2 }] }));
  assert.equal(occurrences(captions, 'acao').length, 30);
});

test('interpretNleCommand aplica efeitos por tempo e por palavra após as 25 primeiras legendas', async () => {
  const dir = makeNleTempProject();
  try {
    const r1 = await interpretNleCommand({ projectDir: dir, prompt: 'coloca live cursor nos primeiros 2 segundos', providerOverride: null });
    assert.equal(r1.updatedScenes, true);
    let saved = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
    assert.equal(saved.scenes[0].type, 'live-cursor');
    assert.equal(saved.scenes[0].start, 0);
    assert.equal(saved.scenes[0].end, 2);

    const r2 = await interpretNleCommand({ projectDir: dir, prompt: 'adiciona clone row quando eu falo planejamento', providerOverride: null });
    assert.equal(r2.updatedScenes, true);
    saved = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
    assert.ok(saved.scenes.some((s) => s.type === 'clone-row' && s.start === 13));

    const rRepeat = await interpretNleCommand({ projectDir: dir, prompt: 'coloca orbit ring quando eu falo foco', providerOverride: null });
    assert.equal(rRepeat.needsChoice, true);
    assert.equal(rRepeat.occurrences.length, 2);
    assert.equal(rRepeat.updatedScenes, false);

    const beforeMissing = fs.readFileSync(path.join(dir, 'video.json'), 'utf8');
    const rMissing = await interpretNleCommand({ projectDir: dir, prompt: 'coloca code body quando eu falo inexistente', providerOverride: null });
    assert.equal(rMissing.ok, false);
    assert.equal(rMissing.updatedScenes, false);
    assert.equal(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'), beforeMissing);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
