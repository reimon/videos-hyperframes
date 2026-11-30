// Coordinates saved from the approved Studio framing, in the 1080 x 1920 canvas.
export function recordingStyle(layout = {}) {
  const frame = layout.recordingFrame;
  if (!frame) return '';
  const values = ['width', 'height', 'x', 'y'].map(key => Number(frame[key]));
  if (!values.every(Number.isFinite) || values[0] <= 0 || values[1] <= 0) {
    throw new Error('Enquadramento da gravação inválido.');
  }
  const [width, height, x, y] = values;
  return `width:${width}px;height:${height}px;min-width:0;min-height:0;max-width:none;max-height:none;box-sizing:border-box;translate:${x}px ${y}px;`;
}

export function motionStyle(config = {}) {
  const motion = {entranceSeconds: .45, exitSeconds: .18, risePixels: 22,
    entranceEase: 'power3.out', exitEase: 'power2.in', exitScale: .96, ...config};
  for (const key of ['entranceSeconds', 'exitSeconds', 'risePixels', 'exitScale']) {
    if (!Number.isFinite(motion[key]) || motion[key] <= 0) throw new Error(`Movimento inválido: ${key}`);
  }
  if (!['power3.out', 'power2.out', 'expo.out'].includes(motion.entranceEase) ||
      !['power2.in', 'power3.in'].includes(motion.exitEase)) throw new Error('Curva de animação inválida.');
  return motion;
}
