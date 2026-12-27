// A singing bowl made from a few decaying partials, so no audio files are needed.
let ctx;

// Must be called from a tap: phones only allow sound after one.
export function unlock() {
  try {
    ctx ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    // Lets the bell ring even when the iPhone is on silent.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    ctx.resume();
  } catch { /* no sound on this device */ }
}
export function release() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'auto';
    ctx?.suspend();
  } catch { /* ignore */ }
}

const PARTIALS = [[1, 0.5, 9], [1.004, 0.32, 8], [2.71, 0.26, 5.5], [5.15, 0.12, 3], [8.3, 0.05, 1.4]];
export async function bell({ strikes = 1, pitch = 208, volume = 0.7 } = {}) {
  if (!ctx) return;
  try { await ctx.resume(); } catch { return; }
  for (let s = 0; s < strikes; s++) {
    const t = ctx.currentTime + 0.05 + s * 3.2;
    for (const [ratio, level, decay] of PARTIALS) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = pitch * ratio;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * volume * 0.55, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + decay + 0.1);
    }
  }
}

// ---------- keep the screen on ----------
let lock = null, wanted = false;
async function acquire() {
  if (!wanted || lock || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
  try {
    const l = await navigator.wakeLock.request('screen');
    if (!wanted) return void l.release();
    lock = l;
    l.addEventListener('release', () => lock === l && (lock = null));
  } catch { /* low battery or not allowed */ }
}
export function keepAwake(on) {
  wanted = on;
  if (on) acquire();
  else lock?.release().catch(() => {}), (lock = null);
}
document.addEventListener('visibilitychange', acquire);
