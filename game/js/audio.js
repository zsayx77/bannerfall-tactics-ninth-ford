// audio.js — tiny WebAudio chimes; no files, no network.
let ctx = null, enabled = true;
export function toggleSound() { enabled = !enabled; return enabled; }
export function soundOn() { return enabled; }
function tone(freq, dur, type = 'sine', gain = 0.06, when = 0) {
  if (!enabled) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
    o.connect(g).connect(ctx.destination);
    o.start(ctx.currentTime + when); o.stop(ctx.currentTime + when + dur);
  } catch (e) { /* audio is decoration */ }
}
export const sfx = {
  select: () => tone(660, 0.07),
  move: () => tone(330, 0.09, 'triangle'),
  hit: () => { tone(180, 0.14, 'square', 0.05); tone(90, 0.2, 'sawtooth', 0.04); },
  miss: () => tone(880, 0.12, 'sine', 0.04),
  heal: () => { tone(523, 0.14); tone(784, 0.2, 'sine', 0.05, 0.1); },
  die: () => { tone(220, 0.3, 'sawtooth', 0.05); tone(110, 0.45, 'sawtooth', 0.05, 0.12); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.07, i * 0.13)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.35, 'triangle', 0.07, i * 0.18)),
};
