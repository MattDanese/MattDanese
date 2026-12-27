// All data stays on the device, in IndexedDB: entries, photos and settings.
import { mergeRestore } from './logic.js';
import { makeZip, openZip } from './zip.js';

let db;
const wrap = (req) => new Promise((ok, no) => ((req.onsuccess = () => ok(req.result)), (req.onerror = () => no(req.error))));

export async function open() {
  const req = indexedDB.open('still-page', 1);
  req.onupgradeneeded = () => {
    req.result.createObjectStore('entries', { keyPath: 'id' });
    req.result.createObjectStore('photos', { keyPath: 'id' });
    req.result.createObjectStore('kv');
  };
  db = await wrap(req);
  navigator.storage?.persist?.().catch(() => {});
}
const store = (name, mode = 'readonly') => db.transaction(name, mode).objectStore(name);
// Resolve on transaction commit, not on request success, so "Saved" really means saved.
function write(names, fn) {
  return new Promise((ok, no) => {
    const tx = db.transaction(names, 'readwrite');
    tx.oncomplete = () => ok();
    tx.onerror = tx.onabort = () => no(tx.error || new Error('Could not save'));
    fn(tx);
  });
}

export const allEntries = () => wrap(store('entries').getAll());
export const putEntry = (e) => write(['entries'], (tx) => tx.objectStore('entries').put(e));
export const deleteEntry = (e) =>
  write(['entries', 'photos'], (tx) => {
    tx.objectStore('entries').delete(e.id);
    for (const p of e.photos || []) tx.objectStore('photos').delete(p);
  });
export const getKV = (k) => wrap(store('kv').get(k));
export const putKV = (k, v) => write(['kv'], (tx) => tx.objectStore('kv').put(v, k));
export const wipe = () => write(['entries', 'photos', 'kv'], (tx) => ['entries', 'photos', 'kv'].forEach((n) => tx.objectStore(n).clear()));

// ---------- photos ----------
const urls = new Map();
export async function photoURL(id) {
  if (urls.has(id)) {
    const url = urls.get(id);
    urls.delete(id); // move to the end: the oldest go first
    urls.set(id, url);
    return url;
  }
  const p = await wrap(store('photos').get(id));
  if (!p) return null;
  const url = URL.createObjectURL(new Blob([p.buf], { type: p.type }));
  urls.set(id, url);
  // Keep recent photos only. Pictures already on screen stay when their address is released.
  if (urls.size > 80) { const [old, u] = urls.entries().next().value; urls.delete(old); URL.revokeObjectURL(u); }
  return url;
}
// Opens every stored photo, one at a time, and returns the ids that hold a real picture.
export async function goodPhotos(tick) {
  const ids = await wrap(store('photos').getAllKeys()), good = new Set();
  let bytes = 0;
  for (const [i, id] of ids.entries()) {
    const p = await wrap(store('photos').get(id)).catch(() => null), b = p?.buf && new Uint8Array(p.buf);
    if (b?.length > 100 && b[0] === 0xff && b[1] === 0xd8) good.add(id), (bytes += b.length);
    if (i % 20 === 0) tick?.(i + 1, ids.length);
  }
  return { good, bytes };
}
export const deletePhotos = (ids) => write(['photos'], (tx) => ids.forEach((id) => tx.objectStore('photos').delete(id)));

// Shrinks a camera photo to a readable page of a few hundred KB.
export async function shrink(file) {
  const src = URL.createObjectURL(file);
  const img = new Image();
  let timer;
  try {
    img.src = src;
    // One photo that never loads must not hold up the rest.
    await Promise.race([img.decode(), new Promise((_, no) => { timer = setTimeout(() => no(new Error('That photo took too long to open')), 30000); })]);
    const scale = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.82));
    canvas.width = canvas.height = 0; // phones are slow to free large canvases
    if (!blob) throw new Error('Could not read that photo');
    return await blob.arrayBuffer();
  } finally {
    clearTimeout(timer);
    img.src = '';
    URL.revokeObjectURL(src);
  }
}
export async function addPhoto(file) {
  const id = newId(), buf = await shrink(file);
  await write(['photos'], (tx) => tx.objectStore('photos').put({ id, buf, type: 'image/jpeg' }));
  return id;
}
// The photo and the import list are saved together, so closing the app never leaves one without the other.
export const addImport = (id, buf, list) =>
  write(['photos', 'kv'], (tx) => {
    tx.objectStore('photos').put({ id, buf, type: 'image/jpeg' });
    tx.objectStore('kv').put(list, 'import');
  });
export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

// ---------- backup ----------
const fromBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;

// One backup file: all the writing, plus this part's photos as ordinary JPEGs named by date.
export async function exportPart(photos, part, parts) {
  const entries = await allEntries();
  const names = photos.map((p) => ({ id: p.id, file: `photos/${p.day}-${p.id.slice(0, 8)}-${p.id.slice(-4)}.jpg` }));
  return makeZip((async function* () {
    yield { name: 'journal.json', bytes: new TextEncoder().encode(JSON.stringify({ app: 'still-page', version: 2, part, parts, exportedAt: Date.now(), entries, photos: names })) };
    for (const n of names) {
      const p = await wrap(store('photos').get(n.id));
      if (p) yield { name: n.file, bytes: new Uint8Array(p.buf) };
    }
  })());
}

// Merges: nothing already in the app is removed or changed.
export async function importBackup(file) {
  const zip = new Uint8Array(await file.slice(0, 2).arrayBuffer())[0] === 0x50 ? await openZip(file) : null; // 'P' of 'PK'
  const data = JSON.parse(zip ? new TextDecoder().decode(await zip.get('journal.json')?.()) || 'null' : await file.text());
  if (data?.app !== 'still-page' || !Array.isArray(data.entries)) throw new Error('That is not a Still Page backup.');
  const put = (p) => write(['photos'], (tx) => tx.objectStore('photos').put({ ...p, type: 'image/jpeg' }));
  const { add, kept, wanted } = mergeRestore(await allEntries(), data.entries);
  const have = new Set(await wrap(store('photos').getAllKeys()));
  let photos = 0;
  for (const p of Array.isArray(data.photos) ? data.photos : []) {
    if (typeof p?.id !== 'string' || have.has(p.id) || !wanted.has(p.id)) continue;
    if (zip) { const get = zip.get(p.file); if (get) await put({ id: p.id, buf: (await get()).buffer }), photos++; }
    else if (typeof p.data === 'string') await put({ id: p.id, buf: fromBase64(p.data) }), photos++;
  }
  await write(['entries'], (tx) => add.forEach((e) => tx.objectStore('entries').put(e)));
  return { entries: add.length, kept, photos, ids: data.entries.map((e) => e?.id), part: data.part || 1, parts: data.parts || 1 };
}
