// Bulk import of old journal pages. The date is handwritten on the page, so the app shows the top of
// each photo with a suggested date and the person confirms it. Every step is stored as it happens:
// closing the app in the middle loses nothing.
import { keepAwake } from './audio.js';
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
export const queued = async () => (await load()).items.map((i) => i.photo);

// The picker's input is held here until its photos are read, so the browser cannot discard it.
let source = null;
const PICK = 'data-import accept="image/*" multiple';
// The photo picker loads photos one by one and drops them all if one fails. A folder skips it (iOS 18.4 and later).
const FOLDER = 'data-import data-folder webkitdirectory';
const isField = (e) => e.target.matches?.('[data-import]');

// The screen stays on while iOS hands over the photos and while they are prepared.
document.addEventListener('click', (e) => isField(e) && keepAwake(true));
document.addEventListener('change', (e) => {
  if (!isField(e)) return;
  source = e.target;
  const folder = 'folder' in source.dataset, all = [...source.files];
  const files = folder ? L.folderPhotos(all) : all;
  if (files.length) take(files).catch(fail).finally(() => keepAwake(false));
  else nothing(folder && 'No photos in that folder. Open the folder that holds your pages, then tap Open.');
});
// Fires when the picker closes without handing anything over. It does not bubble.
document.addEventListener('cancel', (e) => isField(e) && nothing('folder' in e.target.dataset && 'No folder was chosen.'), true);
function nothing(why) {
  keepAwake(false);
  const p = $('#im-wait');
  if (p) p.textContent = why || 'No photos arrived. If you did choose some, one of them may have failed to load, and your iPhone then drops them all. A folder avoids this.';
}

const hashOf = async (file) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');

async function take(files) {
  await load();
  closeSheet();
  stop = false;
  const known = new Set([...state.entries.flatMap((e) => e.src || []), ...q.items.map((i) => i.hash)]);
  let repeats = 0, bad = 0, full = false;
  show(`<div class="setup"><p class="lead" id="im-say">Reading ${plural(files.length, 'photo')}…</p><div class="bar-line im-bar"><i style="transform:scaleX(0)"></i></div><p class="sub center" id="im-left">Keep the app open until this finishes.</p></div>
    <footer class="foot"><button class="link" data-act="imStop">Stop here</button></footer>`, 'session');
  const info = new Array(files.length);
  await L.inOrder(files, 8, async (f) => L.exifDate(new Uint8Array(await f.slice(0, 131072).arrayBuffer())), ({ value }, i) => { info[i] = { file: files[i], name: files[i].name, taken: value ?? null }; });
  const sorted = L.pageOrder(info);
  const began = Date.now();
  let made = 0;
  // Two at a time: one decodes while the other compresses. More would risk running a phone out of memory.
  await L.inOrder(sorted, 2, async ({ file }) => {
    if (stop) return null;
    const hash = await hashOf(file);
    return known.has(hash) ? { hash } : { hash, buf: await store.shrink(file) };
  }, async ({ value, error }, i) => {
    if (stop) return false;
    if (error) bad++;
    else if (!value.buf || known.has(value.hash)) repeats++;
    else {
      const item = { photo: store.newId(), hash: value.hash };
      try {
        await store.addImport(item.photo, value.buf, { ...q, items: [...q.items, item] });
      } catch (e) {
        if (e?.name !== 'QuotaExceededError') throw e;
        full = true;
        return false;
      }
      q.items.push(item);
      known.add(item.hash);
      made++;
    }
    const done = i + 1, say = $('#im-say');
    if (!say) return;
    say.textContent = `${done} of ${files.length} ready`;
    $('.im-bar i').style.transform = `scaleX(${done / files.length})`;
    if (made >= 5) {
      const left = Math.ceil(((Date.now() - began) / made) * (files.length - done) / 60000);
      $('#im-left').textContent = `Keep the app open. ${left > 1 ? `About ${left} minutes left.` : 'Less than a minute left.'}`;
    }
  });
  source = null;
  const notes = [full && 'Your phone is out of space for more photos. The ones so far are saved', repeats && `${plural(repeats, 'photo')} skipped, already imported`, bad && `${plural(bad, 'photo')} could not be read`].filter(Boolean);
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
    const pick = `${fileButton('Choose a folder', FOLDER, n ? 'btn ghost' : 'btn')}${fileButton('Choose photos', PICK, 'btn ghost')}`;
    const status = '<p class="sub" id="im-wait" role="status"></p>';
    if (n) return openSheet(`<h2>${plural(n, 'page')} waiting for a date</h2><div class="stack"><button class="btn" data-act="importGo">Continue</button></div><p class="sub">Or add more first. Pages you already have are skipped.</p>${status}<div class="stack">${pick}</div>`);
    openSheet(`<h2>Import old pages</h2><p class="sub"><b>A lot of pages:</b> put them in a folder first.</p>
      <ol class="how-list"><li>In Photos, select your pages. Tap Share, then Save to Files.</li><li>Choose On My iPhone, make a new folder, and save.</li><li>Come back, tap Choose a folder, and open that folder.</li></ol>
      <p class="sub"><b>Up to about 20:</b> tap Choose photos.</p><p class="sub">Then you check the date on each page. The photos stay on this phone, and you can stop at any point.</p>${status}<div class="stack">${pick}<button class="link" data-act="closeSheet">Not now</button></div>`);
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
    <footer class="foot"><button class="btn" data-act="importStart">Import more</button><button class="btn ghost" data-act="backup">Save a backup</button><button class="link" data-act="imDone">Done</button></footer>`, 'session');
}
