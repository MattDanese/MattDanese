// A minimal ZIP writer and reader (stored, not compressed: photos are already JPEGs).
// Works in Blobs, so a large journal never has to fit in memory at once.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const text = new TextEncoder();
const DATE = (46 << 9) | (1 << 5) | 1; // fixed: 1 Jan 2026

// files: async iterable of { name, bytes: Uint8Array }
export async function makeZip(files) {
  const parts = [], central = [];
  let at = 0, n = 0, dir = 0;
  for await (const { name, bytes } of files) {
    const nm = text.encode(name), crc = crc32(bytes);
    const fields = (v) => { v.setUint16(0, 20, true); v.setUint16(2, 0x800, true); v.setUint16(8, DATE, true); v.setUint32(10, crc, true); v.setUint32(14, bytes.length, true); v.setUint32(18, bytes.length, true); v.setUint16(22, nm.length, true); };
    const h = new Uint8Array(30 + nm.length), hv = new DataView(h.buffer);
    hv.setUint32(0, 0x04034b50, true);
    fields(new DataView(h.buffer, 4));
    h.set(nm, 30);
    const c = new Uint8Array(46 + nm.length), cv = new DataView(c.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    fields(new DataView(c.buffer, 6));
    cv.setUint32(42, at, true);
    c.set(nm, 46);
    parts.push(new Blob([h, bytes]));
    central.push(c);
    at += h.length + bytes.length; dir += c.length; n++;
  }
  const e = new Uint8Array(22), ev = new DataView(e.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, n, true); ev.setUint16(10, n, true); ev.setUint32(12, dir, true); ev.setUint32(16, at, true);
  return new Blob([...parts, ...central, e], { type: 'application/zip' });
}

const slice = async (blob, a, b) => new Uint8Array(await blob.slice(a, b).arrayBuffer());
// Returns a map of name to a function that reads that one file.
export async function openZip(blob) {
  const from = Math.max(0, blob.size - 65557), tail = await slice(blob, from, blob.size), tv = new DataView(tail.buffer);
  let i = tail.length - 22;
  while (i >= 0 && tv.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) throw new Error('This backup is incomplete.');
  const count = tv.getUint16(i + 10, true), size = tv.getUint32(i + 12, true), start = tv.getUint32(i + 16, true);
  const dir = await slice(blob, start, start + size), dv = new DataView(dir.buffer), files = new Map();
  for (let p = 0, k = 0; k < count; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('This backup is damaged.');
    const crc = dv.getUint32(p + 16, true), len = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), at = dv.getUint32(p + 42, true), method = dv.getUint16(p + 10, true);
    files.set(new TextDecoder().decode(dir.subarray(p + 46, p + 46 + nl)), async () => {
      const h = new DataView((await slice(blob, at, at + 30)).buffer), body = at + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      const bytes = await slice(blob, body, body + len);
      if (method !== 0 || crc32(bytes) !== crc) throw new Error('This backup is damaged.');
      return bytes;
    });
    p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
  }
  return files;
}
