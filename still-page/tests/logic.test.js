// Run: node --test still-page/tests/*.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { PROMPTS, THEMES, drawPrompt } from '../js/prompts.js';

const START = '2026-03-02'; // a Monday
let n = 0;
const page = (day, x = {}) => ({ id: `j${n++}`, type: 'journal', day, createdAt: 1, text: 'hi', words: 1, photos: [], method: 'type', prompt: null, ...x });
const sit = (day, min = 10, x = {}) => ({ id: `s${n++}`, type: 'sit', day, createdAt: 1, seconds: min * 60, style: 'breath', ...x });
// 'j' page, 's' sit, 'f' both, '.' nothing; one character per day
const build = (s) => [...s].flatMap((c, i) => {
  const d = L.addDays(START, i);
  return c === 'j' ? [page(d)] : c === 's' ? [sit(d)] : c === 'f' ? [page(d), sit(d)] : [];
});
const run = (s) => L.streak(L.byDay(build(s)), L.addDays(START, s.length - 1));

test('days roll over at 3am and survive daylight saving', () => {
  assert.equal(L.dayKey(new Date(2026, 4, 10, 1, 30)), '2026-05-09');
  assert.equal(L.dayKey(new Date(2026, 4, 10, 3, 0)), '2026-05-10');
  assert.equal(L.dayKey(new Date(2026, 0, 1, 0, 5)), '2025-12-31');
  assert.equal(L.addDays('2026-03-07', 2), '2026-03-09');
  assert.equal(L.addDays('2026-10-31', 2), '2026-11-02');
  assert.equal(L.weekStart('2026-03-08'), START);
});

test('either practice keeps the streak, and an open today is not a miss', () => {
  assert.equal(run('jsf').current, 3);
  const s = run('jsf.');
  assert.equal(s.current, 3);
  assert.equal(s.doneToday, false);
  assert.equal(s.rest, 1);
});

test('a sit under a minute does not count', () => {
  assert.equal(L.streak(L.byDay([sit(START, 0.5)]), START).current, 0);
});

test('a rest day covers a miss, and seven practiced days earn another', () => {
  const s = run('jj.j');
  assert.equal(s.current, 3);
  assert.equal(s.rest, 0);
  assert.deepEqual(s.restDays, [L.addDays(START, 2)]);
  assert.equal(run('jjjjjjj').rest, 2);
  assert.equal(run('j'.repeat(30)).rest, 2);
  assert.equal(run('jjjjjjj..j').current, 8);
});

test('streak ends after rest days run out', () => {
  const s = run('jjj..j');
  assert.equal(s.current, 1);
  assert.equal(s.best, 3);
  assert.equal(s.total, 4);
  assert.equal(s.rest, 1);
});

test('two full circles in a row mend a recent break', () => {
  assert.deepEqual(run('jjj...').mend, { days: 3, left: 2 });
  assert.deepEqual(run('jjj..f').mend, { days: 3, left: 1 });
  const s = run('jjj..ff');
  assert.equal(s.current, 5);
  assert.equal(s.mend, null);
  assert.equal(run('jjj..jff').current, 3); // a half circle lets it go
  assert.deepEqual(run('jjj..j').mend, { days: 3, left: 2 }); // ...but not while the day is open
  assert.equal(run('jjj..f.f').current, 1); // missed in the middle
  assert.equal(run('jjj.....ff').current, 2); // gap too long
});

test('backfilling an old day repairs history', () => {
  const e = build('jjj..j');
  e.push(page(L.addDays(START, 3)));
  assert.equal(L.streak(L.byDay(e), L.addDays(START, 5)).current, 5);
});

test('path never goes backwards and matches lifetime days', () => {
  assert.equal(L.stage(0).index, 0);
  assert.equal(L.stage(7).index, 2);
  assert.equal(L.stage(5000).index, 9);
  assert.equal(L.stage(5000).next, null);
});

test('news reports the first practice, closed circle, seals and mending', () => {
  const a = L.overview([], START), b = L.overview([page(START)], START), c = L.overview(build('f'), START);
  assert.ok(L.news(a, b).firstToday);
  assert.deepEqual(L.news(a, b).seals.map((s) => s.id), ['first']);
  assert.equal(L.news(a, b).restEarned, false);
  assert.ok(L.news(b, c).closed && !L.news(b, c).firstToday);
  const today = L.addDays(START, 6), before = build('jjj..fj'), after = build('jjj..ff');
  assert.equal(L.news(L.overview(before, today), L.overview(after, today)).mended, 3);
});

test('coming back after a real gap earns a seal, a rest day does not', () => {
  const has = (s) => L.overview(build(s), L.addDays(START, s.length - 1)).seals.find((x) => x.id === 'back').earned;
  assert.equal(has('jj.j'), false);
  assert.equal(has('jj....j'), true);
});

test('three intentions, changing each week, stable within one', () => {
  const ids = (d) => L.intentions([], {}, d).map((i) => i.id);
  for (let w = 0; w < 60; w++) {
    const d = L.addDays(START, w * 7);
    assert.equal(new Set(ids(d)).size, 3);
    assert.deepEqual(ids(d), ids(L.addDays(d, 6)));
    assert.notDeepEqual(ids(d), ids(L.addDays(d, 7)));
  }
});

test('timer follows the clock through pause and sleep', () => {
  const s = { startedAt: 10_000, planned: 600 };
  assert.equal(L.sitState(s, 0).settling, 10);
  assert.equal(L.sitState(s, 0).elapsed, 0);
  assert.equal(L.sitState(s, 70_000).left, 540);
  assert.equal(L.sitState({ ...s, pausedAt: 70_000 }, 999_000).elapsed, 60);
  assert.equal(L.sitState({ ...s, pausedMs: 30_000 }, 100_000).elapsed, 60);
  assert.ok(L.sitState(s, 9e9).done);
  assert.equal(L.sitState(s, 9e9).elapsed, 600);
});

test('interval bells', () => {
  assert.deepEqual(L.bellTimes(1200, '5'), [300, 600, 900]);
  assert.deepEqual(L.bellTimes(1200, 'half'), [600]);
  assert.deepEqual(L.bellTimes(1200, 'none'), []);
});

test('formatting and words', () => {
  assert.equal(L.clock(3600), '1:00:00');
  assert.equal(L.clock(65), '1:05');
  assert.equal(L.duration(5400), '1 h 30 min');
  assert.equal(L.countWords('  one  two\nthree '), 3);
  assert.equal(L.countWords(''), 0);
});

test('weekly minutes', () => {
  const w = L.weeklyMinutes([sit(START, 10), sit(L.addDays(START, 7), 20)], L.addDays(START, 8), 2);
  assert.deepEqual(w.map((x) => x.minutes), [10, 20]);
});

test('backup validation', () => {
  assert.ok(L.validEntry(page(START)) && L.validEntry(sit(START)));
  for (const bad of [null, {}, page('today'), sit(START, NaN), page(START, { photos: 'x' }), page(START, { id: '"><img>' })]) assert.equal(L.validEntry(bad), false);
});

test('500 unique prompts, none repeated until all are seen', () => {
  assert.equal(PROMPTS.length, 500);
  assert.equal(new Set(PROMPTS.map((p) => p.text.toLowerCase())).size, 500);
  let seen = [];
  const got = new Set();
  for (let i = 0; i < 500; i++) { const r = drawPrompt(seen); seen = r.seen; got.add(r.prompt.id); }
  assert.equal(got.size, 500);
  const last = seen.at(-1), again = drawPrompt(seen);
  assert.equal(again.seen.length, 1);
  assert.notEqual(again.prompt.id, last);
  for (const t of THEMES) assert.equal(drawPrompt([], t.key).prompt.theme, t.key);
});
