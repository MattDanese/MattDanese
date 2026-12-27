import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { crc32, makeZip, openZip } from '../js/zip.js';

const page = (day, x = {}) => ({ id: day, type: 'journal', day, createdAt: 1, text: '', words: 0, photos: ['p' + day], method: 'paper', ...x });

test('suggests the next day, follows someone working backwards, never the future', () => {
  const t = '2026-12-27';
  assert.equal(L.guessDay([], t), null);
  assert.equal(L.guessDay(['2024-02-28'], t), '2024-02-29');
  assert.equal(L.guessDay(['2024-01-16', '2024-01-19'], t), '2024-01-20');
  assert.equal(L.guessDay(['2024-01-19', '2024-01-16'], t), '2024-01-15');
  assert.equal(L.guessDay(['2024-01-16', '2024-01-16'], t), '2024-01-17');
  assert.equal(L.guessDay([t], t), t);
  assert.equal(L.daysBetween('2024-03-09', '2024-03-11'), 2);
});
test('page order: photo time, then numbered names, then as chosen', () => {
  const n = (f) => L.pageOrder(f).map((x) => x.name);
  assert.deepEqual(n([{ name: 'a', taken: '2026:12:27 10:00:02' }, { name: 'b', taken: '2026:12:27 10:00:01' }]), ['b', 'a']);
  assert.deepEqual(n([{ name: 'IMG_1000.jpg' }, { name: 'IMG_999.jpg' }]), ['IMG_999.jpg', 'IMG_1000.jpg']);
  assert.deepEqual(n([{ name: 'image.jpg' }, { name: 'image.jpg' }, { name: 'IMG_001.jpg' }]), ['image.jpg', 'image.jpg', 'IMG_001.jpg']);
});
test('reads the time a photo was taken', () => {
  const b = new Uint8Array(100), v = new DataView(b.buffer), t = 12;
  v.setUint16(0, 0xffd8); v.setUint16(2, 0xffe1); v.setUint16(4, 90); v.setUint32(6, 0x45786966);
  v.setUint16(t, 0x4949); v.setUint32(t + 4, 8, true);
  v.setUint16(t + 8, 1, true); v.setUint16(t + 10, 0x8769, true); v.setUint32(t + 18, 26, true);
  v.setUint16(t + 26, 1, true); v.setUint16(t + 28, 0x9003, true); v.setUint32(t + 36, 44, true);
  b.set(new TextEncoder().encode('2026:12:27 14:51:55'), t + 44);
  assert.equal(L.exifDate(b), '2026:12:27 14:51:55');
  assert.equal(L.exifDate(b.slice(0, 40)), null);
  assert.equal(L.exifDate(new Uint8Array(3)), null);
});
test('imported pages can be shown without counting', () => {
  const e = Array.from({ length: 40 }, (_, i) => page(L.addDays('2024-01-16', i), { source: 'import' }));
  e.push(page('2026-12-27'));
  const all = L.overview(e, '2026-12-27'), own = L.overview(e, '2026-12-27', (x) => x.source !== 'import');
  assert.equal(all.streak.total, 41);
  assert.equal(all.streak.best, 40);
  assert.equal(own.streak.total, 1);
  assert.equal(own.stage.index, 0);
  assert.equal(own.seals.find((s) => s.id === 's30').earned, false);
  assert.ok(own.days['2024-01-20'].practiced);
});
test('large journals are split, small ones are not', () => {
  assert.equal(L.backupParts([]).length, 1);
  const parts = L.backupParts(Array.from({ length: 1000 }, (_, i) => page(L.addDays('2024-01-16', i))));
  assert.equal(parts.length, 7);
  assert.equal(new Set(parts.flat().map((p) => p.id)).size, 1000);
});
test('zip round trip, and damage is noticed', async () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const data = [['a.json', '{"é":1}'], ['photos/b.jpg', 'xyz'.repeat(5000)], ['c', '']].map(([name, s]) => ({ name, bytes: new TextEncoder().encode(s) }));
  const blob = await makeZip(data), z = await openZip(blob);
  for (const f of data) assert.deepEqual(await z.get(f.name)(), f.bytes);
  const raw = new Uint8Array(await blob.arrayBuffer());
  raw[200] ^= 1;
  await assert.rejects(async () => { const y = await openZip(new Blob([raw])); for (const g of y.values()) await g(); });
  await assert.rejects(openZip(blob.slice(0, 500)));
});

test('a photo date is found in a HEIC, past the word Exif in its index', () => {
  const b = new Uint8Array(400), v = new DataView(b.buffer), put = (at, s) => [...s].forEach((c, i) => { b[at + i] = c.charCodeAt(0); });
  put(4, 'ftypheic'); put(40, 'Exif\0\0\0\0');
  const t = 106;
  put(100, 'Exif\0\0MM'); v.setUint16(t + 2, 42); v.setUint32(t + 4, 8);
  v.setUint16(t + 8, 1); v.setUint16(t + 10, 0x8769); v.setUint32(t + 18, 40);
  v.setUint16(t + 40, 1); v.setUint16(t + 42, 0x9003); v.setUint32(t + 50, 80);
  put(t + 80, '2026:12:26 10:05:00');
  assert.equal(L.exifDate(b), '2026:12:26 10:05:00');
  assert.equal(L.exifDate(b.slice(0, 120)), null);
});

test('a folder gives its photos in name order and ignores other files', () => {
  const f = (name, type = '') => ({ name, type });
  assert.deepEqual(L.folderPhotos([f('IMG_10.HEIC'), f('.DS_Store'), f('notes.txt', 'text/plain'), f('.IMG_3.HEIC.icloud'), f('IMG_9.jpg', 'image/jpeg')]).map((x) => x.name), ['IMG_9.jpg', 'IMG_10.HEIC']);
});

test('work overlaps but is saved in order, survives errors, and can halt', async () => {
  let live = 0, peak = 0;
  const out = [], prep = async (n) => { peak = Math.max(peak, ++live); await new Promise((r) => setTimeout(r, n % 3 ? 1 : 6)); live--; if (n === 4) throw new Error('x'); return n; };
  await L.inOrder([0, 1, 2, 3, 4, 5, 6, 7], 2, prep, ({ value, error }) => { out.push(error ? 'bad' : value); });
  assert.deepEqual(out, [0, 1, 2, 3, 'bad', 5, 6, 7]);
  assert.equal(peak, 2);
  const some = [];
  await L.inOrder([0, 1, 2, 3, 5, 6], 2, prep, ({ value }) => { some.push(value); return value !== 2; });
  assert.deepEqual(some, [0, 1, 2]);
});

test('one photo without a date does not disturb the order of the rest', () => {
  const f = (name, taken = null) => ({ name, taken });
  const got = L.pageOrder([f('IMG_4.HEIC', '2026:12:27 10:00:01'), f('IMG_3.HEIC', '2026:12:27 10:00:03'), f('IMG_5.HEIC'), f('IMG_9.HEIC', '2026:12:27 10:00:02')]);
  assert.deepEqual(got.map((x) => x.name), ['IMG_4.HEIC', 'IMG_5.HEIC', 'IMG_9.HEIC', 'IMG_3.HEIC']);
});

test('restoring adds what is missing and never changes a page that is here', () => {
  const mine = page('2024-01-16', { text: 'edited later', photos: ['a'] });
  const r = L.mergeRestore([mine], [page('2024-01-16', { text: 'old', photos: ['a', 'b'] }), page('2024-01-17', { photos: ['c'] }), { id: 'junk' }]);
  assert.deepEqual(r.add.map((e) => e.id), ['2024-01-17']);
  assert.equal(r.kept, 1);
  assert.deepEqual([...r.wanted].sort(), ['a', 'c']);
});

test('the page check finds missing photos, doubled days and long gaps', () => {
  const e = [page('2024-01-16'), page('2024-01-17', { photos: ['x', 'y'] }), page('2024-03-01', { photos: ['gone'] }), { id: 's', type: 'sit', day: '2024-03-02', createdAt: 1, seconds: 60 }];
  const a = L.audit(e, new Set(['p2024-01-16', 'x', 'y', 'w1']), ['w1', 'w2']);
  assert.deepEqual(a.missing, ['2024-03-01']);
  assert.deepEqual(a.crowded, [{ day: '2024-01-17', n: 2 }]);
  assert.deepEqual(a.gaps, [{ from: '2024-01-17', to: '2024-03-01', n: 43 }]);
  assert.deepEqual([a.pages, a.sits, a.days, a.photos, a.waiting, a.lostWaiting], [3, 1, 3, 4, 2, 1]);
  assert.equal(L.audit([], new Set()).first, null);
});

// Journals live only on the phone, under this database name and layout. If this test fails, an update
// is about to hide or lose real pages: add a migration that keeps every record instead of changing it.
test('updates keep reading the same database', () => {
  const src = readFileSync(new URL('../js/store.js', import.meta.url), 'utf8');
  assert.match(src, /indexedDB\.open\('still-page', 1\)/);
  assert.deepEqual([...src.matchAll(/createObjectStore\('(\w+)'(.*?)\);/g)].map((m) => m[1] + m[2]), ["entries, { keyPath: 'id' }", "photos, { keyPath: 'id' }", 'kv']);
  assert.doesNotMatch(src, /deleteDatabase|deleteObjectStore/);
});
