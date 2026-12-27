// Pure practice logic. No DOM, no storage. Everything (streaks, rest days, path, seals) is
// derived from the list of entries, so adding or deleting an old entry always stays consistent.

export const DAY_STARTS_AT = 3; // hours. A page written at 1am still belongs to the evening before.
export const PAGE_WORDS = 250; // about one handwritten page
export const MIN_SIT_SECONDS = 60;
export const REST_EVERY = 7; // practiced days needed to earn a rest day
export const REST_MAX = 2;
export const MEND_GAP = 3; // longest gap (uncovered days) that can still be mended
export const MEND_DAYS = 2; // full circles in a row that mend a streak

// ---------- days ----------
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function dayKey(date = new Date()) {
  const d = new Date(date);
  if (d.getHours() < DAY_STARTS_AT) d.setDate(d.getDate() - 1);
  return keyOf(d);
}
// Noon avoids every daylight-saving edge.
export const toDate = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
export function addDays(key, n) {
  const d = toDate(key);
  d.setDate(d.getDate() + n);
  return keyOf(d);
}
export const weekStart = (key) => addDays(key, -((toDate(key).getDay() + 6) % 7)); // Monday
export const weekDays = (key) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(key), i));

export const countWords = (text) => (text.trim().match(/\S+/g) || []).length;

// ---------- per-day summary ----------
export function byDay(entries) {
  const days = {};
  for (const e of entries) {
    const d = (days[e.day] ||= { journal: false, sit: false, seconds: 0, words: 0, entries: [] });
    d.entries.push(e);
    if (e.type === 'journal') {
      d.journal = true;
      d.words += e.words || 0;
    } else {
      d.seconds += e.seconds || 0;
      d.sit = d.seconds >= MIN_SIT_SECONDS;
    }
  }
  for (const d of Object.values(days)) {
    d.practiced = d.journal || d.sit;
    d.full = d.journal && d.sit;
  }
  return days;
}

// ---------- streak ----------
// One practice of either kind keeps the streak. Missed days are covered by rest days when there
// are any. If not, the streak can be mended by closing the full circle two days in a row.
export function streak(days, today) {
  const keys = Object.keys(days).filter((k) => days[k].practiced && k <= today).sort();
  const out = { current: 0, best: 0, total: keys.length, rest: 1, toNextRest: REST_EVERY, restDays: [], mend: null, doneToday: !!days[today]?.practiced, last: keys.at(-1) || null };
  if (!keys.length) return out;

  let run = 0, rest = 1, since = 0;
  let broken = null; // { prev, gap, full } a streak that could still be mended
  for (let d = keys[0]; d <= today; d = addDays(d, 1)) {
    const day = days[d];
    if (day?.practiced) {
      if (run === 0) rest = Math.max(rest, 1); // everyone starts again with a rest day in hand
      run++;
      since++;
      if (since === REST_EVERY) {
        since = 0;
        rest = Math.min(REST_MAX, rest + 1);
      }
      if (broken) {
        if (day.full) broken.full++;
        else if (d !== today) broken = null;
        if (broken && broken.full >= MEND_DAYS) {
          run += broken.prev;
          broken = null;
        }
      }
      out.best = Math.max(out.best, run);
    } else if (d === today) {
      // Today is still open. Nothing is lost yet.
    } else if (run > 0 && rest > 0 && !broken) {
      rest--;
      out.restDays.push(d);
    } else {
      if (run > 0 && !broken) broken = { prev: run, gap: 0, full: 0 };
      else if (run > 0) broken = null; // missed again in the middle of mending
      if (broken && ++broken.gap > MEND_GAP) broken = null;
      run = 0;
      since = 0;
    }
  }
  out.current = run;
  out.rest = rest;
  out.toNextRest = rest >= REST_MAX ? 0 : REST_EVERY - since;
  if (broken) out.mend = { days: broken.prev, left: MEND_DAYS - broken.full };
  return out;
}

export const GOALS = [3, 7, 14, 30, 50, 100, 200, 365];
export const nextGoals = (current) => GOALS.filter((g) => g > current).slice(0, 4);

// ---------- totals ----------
export function totals(entries, days) {
  const sits = entries.filter((e) => e.type === 'sit');
  const pages = entries.filter((e) => e.type === 'journal');
  const seconds = sits.reduce((a, e) => a + (e.seconds || 0), 0);
  return {
    seconds, sits: sits.length, pages: pages.length,
    words: pages.reduce((a, e) => a + (e.words || 0), 0),
    paper: pages.filter((e) => e.method === 'paper').length,
    longest: sits.reduce((a, e) => Math.max(a, e.seconds || 0), 0),
    circles: Object.values(days).filter((d) => d.full).length,
  };
}

export function weeklyMinutes(entries, today, weeks = 8) {
  const start = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => {
    const from = addDays(start, -7 * (weeks - 1 - i));
    const to = addDays(from, 6);
    const s = entries.filter((e) => e.type === 'sit' && e.day >= from && e.day <= to).reduce((a, e) => a + e.seconds, 0);
    return { from, to, minutes: Math.round(s / 60) };
  });
}

// ---------- the path ----------
// The ten ox-herding pictures, a Zen map of practice. Measured in days practiced over a lifetime,
// so it never goes backwards.
export const PATH = [
  { at: 0, name: 'Searching for the ox', text: 'Something is missing and you have started to look. That wish to look is already the practice.' },
  { at: 3, name: 'Finding the footprints', text: 'A few days in, there are traces: a longer breath, an honest sentence. You have not seen it, but you know it passed here.' },
  { at: 7, name: 'Glimpsing the ox', text: 'For a moment the mind was quiet, and you noticed. Now it is no longer only an idea.' },
  { at: 14, name: 'Catching the ox', text: 'The mind pulls hard. Restlessness, boredom and excuses are not failures of practice. They are the rope going tight.' },
  { at: 30, name: 'Taming the ox', text: 'You no longer wait to feel like it. You sit down, and the feeling comes or it does not.' },
  { at: 60, name: 'Riding the ox home', text: 'Less effort now. You and your mind are travelling in roughly the same direction.' },
  { at: 100, name: 'The ox forgotten', text: 'You stop checking whether it is working. There is only the page, and then the cushion.' },
  { at: 180, name: 'Both forgotten', text: 'An empty circle. For a while there is no one practicing, and nothing to practice.' },
  { at: 270, name: 'Returning to the source', text: 'Rivers are rivers again. Nothing special happened, and everything is a little clearer.' },
  { at: 365, name: 'Entering the marketplace', text: 'You go back among people with open hands. This was never only for you.' },
];
export function stage(totalDays) {
  let i = PATH.length - 1;
  while (PATH[i].at > totalDays) i--;
  return { index: i, ...PATH[i], next: PATH[i + 1] || null };
}

// ---------- seals ----------
const hours = (n) => n * 3600;
export const SEALS = [
  { id: 'first', mark: '1', name: 'First mark', how: 'Practice once', test: (s) => s.total >= 1 },
  { id: 'circle', mark: '○', name: 'Closed circle', how: 'Write and sit on the same day', test: (s) => s.circles >= 1 },
  { id: 's3', mark: '3', name: 'Three days', how: 'Reach a 3-day streak', test: (s) => s.best >= 3 },
  { id: 's7', mark: '7', name: 'One week', how: 'Reach a 7-day streak', test: (s) => s.best >= 7 },
  { id: 's14', mark: '14', name: 'Two weeks', how: 'Reach a 14-day streak', test: (s) => s.best >= 14 },
  { id: 's30', mark: '30', name: 'One month', how: 'Reach a 30-day streak', test: (s) => s.best >= 30 },
  { id: 's100', mark: '100', name: 'Hundred days', how: 'Reach a 100-day streak', test: (s) => s.best >= 100 },
  { id: 's365', mark: '365', name: 'Around the sun', how: 'Reach a 365-day streak', test: (s) => s.best >= 365 },
  { id: 'back', mark: '↩', name: 'Begin again', how: 'Come back after a gap', test: (s) => s.returned },
  { id: 'paper', mark: '✎', name: 'Ink on paper', how: 'Save a handwritten page', test: (s) => s.paper >= 1 },
  { id: 'p50', mark: '50', name: 'Fifty pages', how: 'Save 50 journal entries', test: (s) => s.pages >= 50 },
  { id: 'long', mark: '30′', name: 'Half an hour', how: 'Sit for 30 minutes at once', test: (s) => s.longest >= hours(0.5) },
  { id: 'hour', mark: '60′', name: 'The full hour', how: 'Sit for 60 minutes at once', test: (s) => s.longest >= hours(1) },
  { id: 'h10', mark: '10h', name: 'Ten hours', how: 'Sit for 10 hours in total', test: (s) => s.seconds >= hours(10) },
  { id: 'h50', mark: '50h', name: 'Fifty hours', how: 'Sit for 50 hours in total', test: (s) => s.seconds >= hours(50) },
];

// ---------- weekly intentions ----------
const INTENTIONS = [
  { id: 'circles', text: 'Write and sit on the same day, three times', need: 3, have: (w) => w.days.filter((d) => d.full).length },
  { id: 'five', text: 'Practice on five days', need: 5, have: (w) => w.days.filter((d) => d.practiced).length },
  { id: 'sit40', text: 'Sit for 40 minutes in total', need: 40, unit: 'min', have: (w) => Math.floor(w.sits.reduce((a, e) => a + e.seconds, 0) / 60) },
  { id: 'write4', text: 'Write on four days', need: 4, have: (w) => w.days.filter((d) => d.journal).length },
  { id: 'prompts', text: 'Answer two prompts', need: 2, have: (w) => w.pages.filter((e) => e.prompt).length },
  { id: 'styles', text: 'Try two different ways of sitting', need: 2, have: (w) => new Set(w.sits.map((e) => e.style).filter(Boolean)).size },
  { id: 'paper', text: 'Keep one page written by hand', need: 1, have: (w) => w.pages.filter((e) => e.method === 'paper').length },
  { id: 'long', text: 'Sit once for 15 minutes or more', need: 1, have: (w) => w.sits.filter((e) => e.seconds >= 900).length },
  { id: 'free', text: 'Fill one page without a prompt', need: 1, have: (w) => w.pages.filter((e) => !e.prompt && (e.method === 'paper' || e.words >= PAGE_WORDS)).length },
];
export function intentions(entries, days, today) {
  const keys = weekDays(today);
  const mine = entries.filter((e) => e.day >= keys[0] && e.day <= keys[6]);
  const week = { days: keys.map((k) => days[k]).filter(Boolean), sits: mine.filter((e) => e.type === 'sit'), pages: mine.filter((e) => e.type === 'journal') };
  const n = Math.round(toDate(keys[0]).getTime() / 6048e5);
  // Three neighbors in the list, moving on by three each week, so the set changes every week.
  return [0, 1, 2].map((i) => {
    const it = INTENTIONS[(n * 3 + i) % INTENTIONS.length];
    const have = Math.min(it.need, it.have(week));
    return { id: it.id, text: it.text, need: it.need, unit: it.unit || '', have, done: have >= it.need };
  });
}

// ---------- everything at once ----------
// `counts` decides which entries feed the streak, Path and seals. The calendar always shows everything.
export function overview(entries, today, counts = null) {
  const days = byDay(entries);
  const mine = counts ? entries.filter(counts) : entries;
  const counted = counts ? byDay(mine) : days;
  const st = streak(counted, today);
  const sum = totals(entries, days);
  const keys = Object.keys(counted).filter((k) => counted[k].practiced).sort();
  const rested = new Set(st.restDays);
  const returned = keys.some((k, i) => {
    if (!i) return false;
    for (let d = addDays(keys[i - 1], 1); d < k; d = addDays(d, 1)) if (!rested.has(d)) return true;
    return false;
  });
  const facts = { ...st, ...(counts ? totals(mine, counted) : sum), returned };
  return {
    days, streak: st, totals: sum, stage: stage(st.total), today, todayInfo: days[today] || { journal: false, sit: false, practiced: false, full: false, seconds: 0, words: 0, entries: [] },
    seals: SEALS.map((s) => ({ ...s, earned: !!s.test(facts) })), intentions: intentions(entries, days, today),
  };
}

// What changed between two overviews, for the moment after saving.
export function news(before, after) {
  const had = new Set(before.seals.filter((s) => s.earned).map((s) => s.id));
  const didBefore = new Set(before.intentions.filter((i) => i.done).map((i) => i.id));
  return {
    firstToday: !before.streak.doneToday && after.streak.doneToday,
    closed: !before.todayInfo.full && after.todayInfo.full,
    mended: !!before.streak.mend && !after.streak.mend && after.streak.current > before.streak.current + 1 ? before.streak.mend.days : 0,
    seals: after.seals.filter((s) => s.earned && !had.has(s.id)),
    stage: after.stage.index > before.stage.index ? after.stage : null,
    restEarned: after.streak.rest > before.streak.rest && before.streak.total > 0,
    intentions: after.intentions.filter((i) => i.done && !didBefore.has(i.id)),
  };
}

// ---------- timer ----------
// Based on clock time, so it stays right even if the phone suspends the page.
export function sitState(sit, now) {
  const end = sit.pausedAt ?? now;
  const elapsed = Math.max(0, (end - sit.startedAt - (sit.pausedMs || 0)) / 1000);
  return { elapsed: Math.min(elapsed, sit.planned), left: Math.max(0, sit.planned - elapsed), done: elapsed >= sit.planned, settling: sit.startedAt > end ? (sit.startedAt - end) / 1000 : 0 };
}
export const bellTimes = (planned, every) => {
  if (every === 'half') return planned >= 120 ? [planned / 2] : [];
  const step = Number(every) * 60;
  const out = [];
  if (step > 0) for (let t = step; t < planned - 20; t += step) out.push(t);
  return out;
};

export function clock(seconds) {
  const s = Math.ceil(seconds);
  const h = Math.floor(s / 3600);
  return (h ? `${h}:${pad(Math.floor((s % 3600) / 60))}` : `${Math.floor(s / 60)}`) + `:${pad(s % 60)}`;
}
export function duration(seconds) {
  const m = Math.round(seconds / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

// ---------- importing old pages ----------
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
// The next page is probably the next day, or the day before for someone working backwards.
export function guessDay(last, today) {
  if (!last.length) return null;
  const [a, b] = last.length > 1 ? last : [null, last[0]];
  const d = addDays(b, a && a > b ? -1 : 1);
  return d > today ? today : d;
}
// Page order: by the time each photo was taken, else by numbered file names, else as chosen.
export function pageOrder(files) {
  if (files.every((f) => f.taken)) return files.slice().sort((a, b) => (a.taken < b.taken ? -1 : a.taken > b.taken ? 1 : 0));
  // A few without a date: each stays beside the photo it follows by name, and the rest go by date.
  if (files.filter((f) => f.taken).length > files.length / 2) {
    const named = files.slice().sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
    let near = named.find((f) => f.taken).taken;
    return named.map((f) => ({ f, at: (near = f.taken || near), late: f.taken ? 0 : 1 }))
      .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.late - b.late)).map((x) => x.f);
  }
  const shape = (n) => n.replace(/\d+/g, '#');
  const numbered = files.every((f) => /\d{3}/.test(f.name) && shape(f.name) === shape(files[0].name)) && new Set(files.map((f) => f.name)).size === files.length;
  return numbered ? files.slice().sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })) : files;
}
// Reads "DateTimeOriginal" from the start of a JPEG or HEIC. Returns null when there is none.
export function exifDate(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  // The marker is "Exif", two zeros, then the byte order. HEIC files can also use the word alone in their index.
  for (let p = b.indexOf(0x45); p >= 0 && p + 14 < b.length; p = b.indexOf(0x45, p + 1)) {
    if (v.getUint32(p) !== 0x45786966 || v.getUint16(p + 4) !== 0) continue;
    const t = p + 6, order = v.getUint16(t);
    if (order !== 0x4949 && order !== 0x4d4d) continue;
    try {
      const le = order === 0x4949;
      const find = (ifd, tag) => { for (let i = 0, n = v.getUint16(ifd, le); i < n; i++) if (v.getUint16(ifd + 2 + i * 12, le) === tag) return v.getUint32(ifd + 10 + i * 12, le); };
      const sub = find(t + v.getUint32(t + 4, le), 0x8769), at = sub && find(t + sub, 0x9003);
      const s = at && String.fromCharCode(...b.subarray(t + at, t + at + 19));
      if (/^\d{4}(:\d\d){2} (\d\d:){2}\d\d$/.test(s)) return s;
    } catch { /* cut short */ }
  }
  return null;
}
// A folder arrives in no particular order and can hold other files.
export function folderPhotos(files) {
  const seen = files.filter((f) => !f.name.startsWith('.') && (/^image\//.test(f.type) || /\.(jpe?g|hei[cf]|png|webp)$/i.test(f.name)));
  return seen.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}
// Runs `prepare` on a few items at once but `commit` strictly in order, one at a time.
export async function inOrder(items, width, prepare, commit) {
  let next = 0, tail = Promise.resolve(), halted = false;
  const lane = async () => {
    while (!halted && next < items.length) {
      const i = next++;
      const ready = prepare(items[i], i).then((value) => ({ value }), (error) => ({ error }));
      const mine = (tail = tail.then(async () => { const r = await ready; if (!halted && (await commit(r, i)) === false) halted = true; }));
      await mine;
    }
  };
  await Promise.all(Array.from({ length: width }, lane));
}

// ---------- backup ----------
export const PART = 150; // photos per backup file, about 75 MB
// Splits photos by date. Every file also carries all the text, so each one restores on its own.
export function backupParts(entries) {
  const all = entries.slice().sort((a, b) => (a.day < b.day ? -1 : 1)).flatMap((e) => (e.photos || []).map((id) => ({ id, day: e.day })));
  const parts = [];
  for (let i = 0; i < all.length; i += PART) parts.push(all.slice(i, i + PART));
  return parts.length ? parts : [[]];
}

export function validEntry(e) {
  return !!e && typeof e.id === 'string' && /^[\w-]{1,64}$/.test(e.id) && /^\d{4}-\d{2}-\d{2}$/.test(e.day) && Number.isFinite(e.createdAt) &&
    ((e.type === 'sit' && Number.isFinite(e.seconds) && e.seconds >= 0) ||
      (e.type === 'journal' && typeof e.text === 'string' && Array.isArray(e.photos) && e.photos.every((p) => typeof p === 'string')));
}

// ---------- looking after a large journal ----------
// `stored` holds the ids of photos that really open, `queued` the ones still waiting for a date.
export function audit(entries, stored, queued = []) {
  const pages = entries.filter((e) => e.type === 'journal'), used = new Set(entries.flatMap((e) => e.photos || []));
  const byDay = {};
  for (const e of pages) byDay[e.day] = (byDay[e.day] || 0) + Math.max(1, e.photos.length);
  const days = Object.keys(byDay).sort(), gaps = [];
  for (let i = 1; i < days.length; i++) { const n = daysBetween(days[i - 1], days[i]) - 1; if (n >= 14) gaps.push({ from: days[i - 1], to: days[i], n }); }
  return {
    pages: pages.length, sits: entries.length - pages.length, days: days.length, first: days[0] || null, last: days.at(-1) || null, photos: used.size,
    missing: pages.filter((e) => e.photos.some((p) => !stored.has(p))).map((e) => e.day).sort(),
    waiting: queued.length, lostWaiting: queued.filter((p) => !stored.has(p)).length,
    crowded: days.filter((d) => byDay[d] > 1).map((day) => ({ day, n: byDay[day] })), gaps: gaps.sort((a, b) => b.n - a.n),
  };
}
// Restoring never changes a page that is already here: it may have been edited since the backup.
export function mergeRestore(current, incoming) {
  const have = new Set(current.map((e) => e.id)), add = incoming.filter((e) => validEntry(e) && !have.has(e.id));
  return { add, kept: incoming.filter((e) => have.has(e?.id)).length, wanted: new Set([...current, ...add].flatMap((e) => e.photos || [])) };
}
