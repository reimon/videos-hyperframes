// Operações puras compartilhadas pelo editor e pelos testes.
(() => {
  const types = new Set(['live-cursor', 'clone-row', 'orbit-ring', 'code-body']);
  const normalize = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  function insert(scenes, effect, duration) {
    const start = Number(effect.start), end = Number(effect.end), dur = Number(duration);
    if (!types.has(effect.type) || !Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(dur) || start < 0 || end <= start || end > dur) throw new Error('Intervalo ou efeito inválido.');
    let prev = 0;
    for (const s of scenes) {
      if (!Number.isFinite(Number(s.start)) || !Number.isFinite(Number(s.end)) || Number(s.end) <= Number(s.start) || Number(s.start) < prev - 0.002) throw new Error('Corrija os intervalos existentes antes de inserir o efeito.');
      prev = Number(s.end);
    }
    const out = [];
    for (const s of scenes) {
      const a = Number(s.start), b = Number(s.end);
      if (b <= start || a >= end) { out.push(structuredClone(s)); continue; }
      // Retomar uma composição animada com eventos internos reiniciaria animações. Não alterar silenciosamente.
      const hasTimedEvents = Array.isArray(s.items) || Array.isArray(s.steps) || Array.isArray(s.events) || Array.isArray(s.backLines) || s.type === 'codigo';
      if (b > end && a < end && hasTimedEvents) throw new Error('A cena após o efeito contém animações que podem reiniciar. Divida ou ajuste a cena antes de inserir.');
      if (a < start) out.push({ ...structuredClone(s), end: start });
      if (b > end) out.push({ ...structuredClone(s), start: end });
    }
    const inserted = structuredClone(effect);
    out.push(inserted);
    out.sort((a,b) => a.start - b.start);
    return { scenes: out, index: out.indexOf(inserted) };
  }
  function occurrences(captions, word) {
    const q = normalize(word);
    if (!q) return [];
    return captions.flatMap((c, ci) => (c.words || []).flatMap((w, wi) => normalize(w.word) === q && w.start != null && w.end != null && Number.isFinite(Number(w.start)) && Number.isFinite(Number(w.end)) && Number(w.end) > Number(w.start) ? [{ start:Number(w.start), end:Number(w.end), word:w.word, caption:ci, index:wi }] : []));
  }
  globalThis.LayerEffects = { insert, occurrences, normalize, types };
})();
