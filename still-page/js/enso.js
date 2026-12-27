// Draws an ensō, the one-breath Zen circle, with a dry ink brush. Writing paints the left half and
// sitting paints the right half. The date seeds the brush, so every day has its own circle.
export function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const START = (108 * Math.PI) / 180; // just left of the bottom, moving clockwise
const SWEEP = (338 * Math.PI) / 180;
const HALF = 0.49; // where the stroke passes the top

export function drawEnso(canvas, { seed = 'enso', write = 0, sit = 0, color = '#1b2523', ghost = null, size = canvas.clientWidth || 100, weight = 1 }) {
  const dpr = Math.min(3, globalThis.devicePixelRatio || 1);
  const px = Math.round(size * dpr);
  if (canvas.width !== px || canvas.height !== px) canvas.width = canvas.height = px;
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, size, size);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  const r = rng(seed);
  const small = size < 80;
  const brush = size * (small ? 0.13 : 0.105) * weight;
  const R = size / 2 - brush * 0.95 - size * 0.02;
  const [p1, p2, p3] = [r() * 6.28, r() * 6.28, r() * 6.28];
  const lean = 0.018 + r() * 0.02;
  const radius = (t) => R * (1 + lean * Math.sin(t * 6.28 + p1) + 0.007 * Math.sin(t * 14 + p2) - 0.05 * t);
  const width = (t) => brush * (0.62 + 0.5 * Math.pow(1 - t, 1.4) + 0.1 * Math.sin(t * 9 + p3)) * Math.min(1, 0.45 + t * 9);
  const at = (t, off) => {
    const a = START + SWEEP * t, rr = radius(t) + off * width(t);
    return [size / 2 + Math.cos(a) * rr, size / 2 + Math.sin(a) * rr];
  };

  if (ghost) {
    c.strokeStyle = ghost;
    c.lineWidth = small ? 1.25 : 1.5;
    c.beginPath();
    for (let i = 0; i <= 80; i++) c.lineTo(...at(i / 80, 0));
    c.stroke();
  }

  const spans = [];
  if (write >= 1 && sit > 0) spans.push([0, HALF + (1 - HALF) * sit]);
  else {
    if (write > 0) spans.push([0, HALF * write]);
    if (sit > 0) spans.push([HALF, HALF + (1 - HALF) * sit]);
  }
  if (!spans.length) return;

  const bristles = small ? 9 : Math.round(Math.min(64, brush * 1.9));
  c.strokeStyle = color;
  for (let b = 0; b < bristles; b++) {
    const off = (b / (bristles - 1)) * 2 - 1;
    const edge = Math.abs(off);
    const alpha = small ? 0.75 : 0.42 + r() * 0.5 - edge * 0.12;
    const thick = r();
    const dry = r(); // how early this bristle runs out of ink
    const skipA = r() * 40, skipB = 14 + r() * 26;
    const inn = r() * 0.022 * edge, out = Math.pow(r(), 2) * (small ? 0.03 : 0.08);
    c.globalAlpha = alpha;
    c.lineWidth = Math.max(small ? 0.8 : 0.6, (brush / bristles) * (1.5 + thick * 1.7));
    for (const [t0, t1] of spans) {
      const a = t0 + inn, z = t1 - out * (t1 - t0);
      if (z <= a) continue;
      const steps = Math.max(2, Math.ceil((z - a) * (small ? 40 : 150)));
      let down = false;
      c.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = a + ((z - a) * i) / steps;
        // Past its ink, a bristle only touches the paper now and then.
        const thirst = small ? 0 : Math.max(0, t - 0.3 - (1 - dry) * 0.5) * 3.2;
        const lifted = thirst > 0 && Math.sin(t * skipB + skipA) + Math.sin(t * skipB * 2.7) * 0.6 > 1.25 - thirst * 1.7;
        if (lifted) { down = false; continue; }
        const [x, y] = at(t, off * 0.5);
        if (down) c.lineTo(x, y);
        else c.moveTo(x, y), (down = true);
      }
      c.stroke();
    }
  }
  c.globalAlpha = 1;
}
