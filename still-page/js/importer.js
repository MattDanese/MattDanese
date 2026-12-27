// Bulk import of old journal pages. The date is handwritten on the page, so the app shows the top of
// each photo with a suggested date and the person confirms it. Every step is stored as it happens:
// closing the app in the middle loses nothing.
import * as L from './logic.js';
import { hide, show } from './session.js';
import * as store from './store.js';
import { $, ask, closeSheet, esc, fail, fileButton, icon, on, openSheet, plural, refresh, removeEntry, saveEntry, state, toast } from './ui.js';

let q = null; // { items: [{ photo, hash }], last: [day before last, last], added }
let undo = []; // only for this sitting
let day = null, busy = false, stop = false;

const save = () => store.putKV('import', q);
async function load() {
  q ||= (await store.getKV('import')) || { items: [], last: [], added: 0 };
  // If the app was closed between saving a page and updating the list, the page is already filed.
  const filed = new Set(state.entries.flatMap((e) => e.photos || []));
  q.items = q.items.filter((i) => !filed.has(i.photo));
  return q;
}
export const waiting = async () => (await load()).items.length;

// The picker's input is held here until its photos are read, so the browser cannot discard it.
let source = null;
const PICK = 'data-import accept="image/*" multiple';
document.addEventListener('change', (e) => {
  if (!e.target.matches?.('[data-import]')) return;
  source = e.target;
  const files = [...source.files];
  if (files.length) take(files).catch(fail);
  else nothing();
});
// Fires when the picker closes without handing anything over. It does not bubble.
document.addEventListener('cancel', (e) => e.target.matches?.('[data-import]') && nothing(), true);
function nothing() {
  const p = $('#im-wait');
  if (p) p.textContent = 'No photos arrived. If you did choose some, try 5 at a time on Wi-Fi: photos stored in iCloud have to download first.';
}

async function take(files) {
  await load();
  closeSheet();
  stop = false;
  const known = new Set([...state.entries.flatMap((e) => e.src || []), ...q.items.map((i) => i.hash)]);
  let repeats = 0, bad = 0;
  show(`<div class="setup"><p class="lead" id="im-say">Reading your photos…</p><div class="bar-line im-bar"><i style="transform:scaleX(0)"></i></div><p class="sub center">Keep the app open until this finishes.</p></div>
    <footer class="foot"><button class="link" data-act="imStop">Stop here</button></footer>`, 'session');
  const sorted = L.pageOrder(await Promise.all(files.map(async (f) => ({ file: f, name: f.name, taken: L.exifDate(new Uint8Array(await f.slice(0, 131072).arrayBuffer())) }))));
  for (const [i, { file }] of sorted.entries()) {
    if (stop) break;
    $('#im-say').textContent = `Preparing page ${i + 1} of ${files.length}`;
    $('.im-bar i').style.transform = `scaleX(${(i + 1) / files.length})`;
    try {
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
      if (known.has(hash)) { repeats++; continue; }
      const photo = await store.addPhoto(file);
      known.add(hash);
      q.items.push({ photo, hash });
      await save();
    } catch (e) {
      if (e?.name === 'QuotaExceededError') { toast('Your phone is out of space for more photos. The ones so far are saved.'); break; }
      bad++;
    }
  }
  source = null;
  const notes = [repeats && `${plural(repeats, 'photo')} skipped, already imported`, bad && `${plural(bad, 'photo')} could not be read`].filter(Boolean);
  if (notes.length) toast(`${notes.join('. ')}.`);
  undo = [];
  review();
}

function review(keepDay = null) {
  const item = q.items[0];
  if (!item) return finished();
  day = keepDay ?? L.guessDay(q.last, state.today);
  show(`
    <header class="bar"><button class="icon-btn" data-act="imClose" aria-label="Finish later">${icon('close')}</button><b>${plural(q.items.length, 'page')} left</b>
      <button class="link quiet" data-act="imBack" ${undo.length ? '' : 'disabled'}>Undo</button></header>
    <div class="im-photo" tabindex="0" aria-label="Journal page. Scroll to see the rest."><img alt="Journal page to date"></div>
    <div class="im-form">
      <div class="im-date"><button class="icon-btn" data-act="imStep" data-by="-1" aria-label="One day earlier">${icon('back')}</button>
        <label><span id="im-day"></span><input type="date" id="im-pick" max="${state.today}" aria-label="Date on this page"></label>
        <button class="icon-btn" data-act="imStep" data-by="1" aria-label="One day later">${icon('next')}</button></div>
      <p class="sub center" id="im-note"></p>
      <input type="text" id="im-title" maxlength="120" placeholder="Title, if the page has one" aria-label="Title (optional)" enterkeyhint="done">
      <button class="btn" data-act="imSave"></button>
      <div class="im-more"><button class="link quiet" data-act="imSame" ${q.last.length ? '' : 'hidden'}>Same day as last page</button><button class="link quiet" data-act="imSkip">Skip photo</button></div>
    </div>`, 'session importing');
  const box = $('.im-photo'), img = $('img', box);
  img.onload = () => { box.scrollLeft = img.clientWidth * 0.12; };
  store.photoURL(item.photo).then((u) => { if (u) img.src = u; }).catch(fail);
  $('#im-pick').addEventListener('change', (e) => setDay(e.target.value));
  $('#im-title').addEventListener('keydown', (e) => e.key === 'Enter' && e.target.blur());
  setDay(day);
}
function setDay(d) {
  if (d && d > state.today) d = state.today;
  day = d || null;
  $('#im-pick').value = day || '';
  $('#im-day').textContent = day ? L.toDate(day).toLocaleDateString(undefined, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' }) : 'Choose the date';
  const b = $('[data-act=imSave]');
  b.textContent = day ? 'Date is right' : 'Choose the date on this page';
  const has = day && state.view.days[day]?.journal, prev = q.last.at(-1), gap = day && prev ? L.daysBetween(prev, day) : 0;
  $('#im-note').textContent = !day ? 'Type it once. The next pages are suggested for you.' : has ? 'This day already has a page. This photo joins it.' : Math.abs(gap) > 31 ? `${Math.abs(gap)} days ${gap > 0 ? 'after' : 'before'} the last page. Is the year right?` : '';
}

async function file() {
  const item = q.items[0];
  if (!day) return $('#im-pick').showPicker?.();
  const title = $('#im-title').value.trim();
  const old = state.entries.find((e) => e.day === day && e.source === 'import');
  const text = [old?.text, title].filter(Boolean).join('\n');
  const entry = old
    ? { ...old, text, words: L.countWords(text), photos: [...old.photos, item.photo], src: [...(old.src || []), item.hash] }
    : { id: store.newId(), type: 'journal', day, createdAt: L.toDate(day).getTime(), text, words: L.countWords(text), prompt: null, photos: [item.photo], method: 'paper', source: 'import', src: [item.hash] };
  await saveEntry(entry);
  undo.push({ item, id: entry.id, old, last: q.last, day, title });
  q.items.shift();
  q.last = [...q.last, day].slice(-2);
  q.added++;
  await save();
  review();
}
// One tap at a time, so a double tap cannot file two pages.
const once = (fn) => async (...a) => { if (busy) return; busy = true; try { await fn(...a); } finally { busy = false; } };

on({
  importStart: async () => {
    const n = await waiting();
    if (n) return openSheet(`<h2>${plural(n, 'page')} waiting for a date</h2><div class="stack"><button class="btn" data-act="importGo">Continue</button>${fileButton('Add more photos', PICK, 'btn ghost')}</div><p class="sub" id="im-wait" role="status">After you tap the check, your iPhone can take a minute to hand over the photos, longer if they are in iCloud. Leave it open.</p>`);
    openSheet(`<h2>Import old pages</h2><ol class="how-list"><li>Photograph your pages in order, one page per photo, with the date in the picture.</li><li>Choose the photos here. Start with 5 to 10, then go up.</li><li>For each page, check the date the app suggests and tap. Missed days take one extra tap.</li></ol>
      <p class="sub">The photos stay on this phone. You can stop at any point and carry on later.</p><p class="sub" id="im-wait" role="status">After you tap the check, your iPhone can take a minute to hand over the photos, longer if they are in iCloud. Leave it open.</p><div class="stack">${fileButton('Choose photos', PICK, 'btn')}<button class="link" data-act="closeSheet">Not now</button></div>`);
  },
  importGo: async () => { closeSheet(); await load(); undo = []; review(); },
  imStop: () => { stop = true; },
  imClose: () => { hide(); if (q.items.length) toast(`${plural(q.items.length, 'page')} saved for later. Continue from Settings.`); },
  imStep: ({ by }) => setDay(day ? L.addDays(day, +by) : state.today),
  imSame: () => setDay(q.last.at(-1)),
  imSave: once(file),
  imBack: once(async () => {
    const u = undo.pop();
    if (!u) return;
    if (u.old) await saveEntry(u.old);
    else await removeEntry({ id: u.id, photos: [] }); // the photo goes back in the list, so keep it
    q.items.unshift(u.item);
    q.last = u.last;
    q.added--;
    await save();
    review(u.day);
    $('#im-title').value = u.title;
  }),
  imSkip: once(async () => {
    if ((await ask('Skip this photo?', 'It is removed from the app. The original stays in your photo library.', [['yes', 'Skip photo'], ['no', 'Go back', 'ghost']])) !== 'yes') return;
    const [item] = q.items.splice(0, 1);
    await save();
    await store.deletePhotos([item.photo]);
    review();
  }),
  imDone: hide,
});

function finished() {
  const n = q.added;
  q.added = 0;
  save().catch(fail);
  if (!n) return hide();
  refresh();
  const total = state.entries.filter((e) => e.source === 'import').length;
  show(`<div class="setup done"><h1>${plural(n, 'page')} added.</h1><p class="lead">You have ${plural(total, 'old day')} in your calendar now.</p><p class="sub center">These pages are only on this phone. Save a backup before you put the notebooks away.</p></div>
    <footer class="foot">${fileButton('Import more', PICK, 'btn')}<button class="btn ghost" data-act="backup">Save a backup</button><button class="link" data-act="imDone">Done</button></footer>`, 'session');
}
