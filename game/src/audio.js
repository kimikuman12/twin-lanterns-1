// Tiny WebAudio chimes, synthesized: no files, no network.
let ctx = null;
function ensure() {
  try {
    ctx ??= new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch { return null; }
}
function tone(freq, at, dur, gain = 0.08, type = 'sine') {
  const ac = ensure(); if (!ac) return;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ac.currentTime + at);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + at + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(ac.currentTime + at); osc.stop(ac.currentTime + at + dur + 0.05);
}
export const sfx = {
  found(streak = 1) { const base = 660 + Math.min(streak, 8) * 55; tone(base, 0, 0.35); tone(base * 1.5, 0.07, 0.4, 0.06); },
  miss() { tone(180, 0, 0.22, 0.07, 'triangle'); },
  hint() { tone(1180, 0, 0.3, 0.05); tone(1560, 0.12, 0.35, 0.04); },
  won() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.55, 0.07)); },
};
