// All data stays on the device, in IndexedDB: entries, photos and settings.
import { validEntry } from './logic.js';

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
  if (urls.has(id)) return urls.get(id);
  const p = await wrap(store('photos').get(id));
  if (!p) return null;
  const url = URL.createObjectURL(new Blob([p.buf], { type: p.type }));
  urls.set(id, url);
  return url;
}
export const deletePhotos = (ids) => write(['photos'], (tx) => ids.forEach((id) => tx.objectStore('photos').delete(id)));

// Shrinks a camera photo to a readable page of a few hundred KB.
export async function addPhoto(file) {
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const scale = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.82));
    if (!blob) throw new Error('Could not read that photo');
    const id = newId();
    const buf = await blob.arrayBuffer();
    await write(['photos'], (tx) => tx.objectStore('photos').put({ id, buf, type: 'image/jpeg' }));
    return id;
  } finally {
    URL.revokeObjectURL(src);
  }
}
export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

// ---------- backup ----------
const toBase64 = (buf) =>
  new Promise((ok, no) => {
    const fr = new FileReader();
    fr.onload = () => ok(fr.result.split(',')[1]);
    fr.onerror = () => no(fr.error);
    fr.readAsDataURL(new Blob([buf]));
  });
const fromBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;

export async function exportBackup(settings) {
  const entries = await allEntries();
  const used = new Set(entries.flatMap((e) => e.photos || []));
  // Built in parts, because one string holding every photo could get very large.
  const parts = [`{"app":"still-page","version":1,"exportedAt":${Date.now()},"settings":${JSON.stringify(settings)},"entries":${JSON.stringify(entries)},"photos":[`];
  let first = true;
  for (const id of used) {
    const p = await wrap(store('photos').get(id));
    if (!p) continue;
    parts.push(new Blob([(first ? '' : ',') + JSON.stringify({ id: p.id, type: p.type, data: await toBase64(p.buf) })]));
    first = false;
  }
  parts.push(']}');
  return new Blob(parts, { type: 'application/json' });
}

// Merges: nothing already in the app is removed. The same entry id is overwritten by the backup.
export async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (data?.app !== 'still-page' || !Array.isArray(data.entries)) throw new Error('That is not a Still Page backup.');
  const entries = data.entries.filter(validEntry);
  const photos = (Array.isArray(data.photos) ? data.photos : [])
    .filter((p) => p && typeof p.id === 'string' && typeof p.data === 'string')
    .map((p) => ({ id: p.id, type: 'image/jpeg', buf: fromBase64(p.data) }));
  await write(['entries', 'photos'], (tx) => {
    entries.forEach((e) => tx.objectStore('entries').put(e));
    photos.forEach((p) => tx.objectStore('photos').put(p));
  });
  return entries.length;
}
