// The daily session: write, sit, close the circle. Full-screen, one thing at a time.
import * as audio from './audio.js';
import * as L from './logic.js';
import { FEELINGS, STYLES, lineFor, styleName } from './practice.js';
import { THEMES, drawPrompt } from './prompts.js';
import * as store from './store.js';
import { $, $$, ask, closeSheet, dayName, ensoTag, esc, fail, icon, on, openSheet, paint, plural, refresh, removeEntry, saveEntry, setSetting, state, toast } from './ui.js';

const DRAFT = 'stillpage.draft', SIT = 'stillpage.sit';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const keep = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch { /* storage full */ } };

const root = $('#session');
let flow = null; // { before, news: [], day } while a guided session is running
let ticker = null;
let leave = () => {}; // re-renders the tab underneath

export const setLeave = (fn) => (leave = fn);
export const sessionOpen = () => !root.hidden;

export function show(html, cls) {
  clearInterval(ticker);
  root.className = cls;
  root.innerHTML = html;
  root.hidden = false;
  root.scrollTop = 0;
  $('#app').inert = true;
  fitViewport();
}
export function hide() {
  clearInterval(ticker);
  audio.keepAwake(false);
  root.hidden = true;
  root.innerHTML = '';
  $('#app').inert = false;
  flow = null;
  leave();
}
// Keeps the toolbar above the on-screen keyboard.
function fitViewport() {
  const v = window.visualViewport;
  if (!v || root.hidden) return;
  root.style.setProperty('--vh', `${v.height}px`);
  root.style.setProperty('--vt', `${v.offsetTop}px`);
}
window.visualViewport?.addEventListener('resize', fitViewport);
window.visualViewport?.addEventListener('scroll', fitViewport);

// ---------- flow ----------
export function begin(first) {
  flow = { day: state.today, news: [] };
  first === 'sit' ? sitSetup() : journal({ day: state.today });
}
async function record(entry) {
  const before = state.view;
  await saveEntry(entry);
  flow?.news.push(L.news(before, state.view));
}
// After one half, move straight on to the other, or finish.
function next(done) {
  if (!flow) return hide();
  const t = state.view.days[flow.day] || {};
  if (done === 'journal' && !t.sit) return sitSetup(true);
  if (done === 'sit' && !t.journal) return journal({ day: flow.day, after: true });
  celebrate();
}
const halfWay = () => (flow?.news.length ? celebrate() : hide());

// ---------- journal ----------
let draft = null;
const saveDraft = () => draft && !draft.entryId && keep(DRAFT, draft.text.trim() || draft.photos.length ? draft : null);
const hasContent = (d) => !!d && (!!d.text.trim() || d.photos.length > 0);
export const waitingDraft = () => hasContent(read(DRAFT));

const entryFrom = (d, old) => ({
  ...(old || { id: store.newId(), type: 'journal', createdAt: Date.now() }),
  day: d.day, text: d.text.trim(), words: L.countWords(d.text), prompt: d.prompt, photos: d.photos, method: d.method,
});

// A page left open on an earlier day was still written on that day, so keep it there.
export async function rescueDraft() {
  const d = read(DRAFT);
  if (!hasContent(d) || d.day >= state.today || sessionOpen()) return;
  await saveEntry(entryFrom(d));
  keep(DRAFT, null);
  toast(`Your unfinished page is saved on ${dayName(d.day)}.`);
}

export function journal({ day, entry = null, after = false }) {
  const saved = entry ? null : read(DRAFT);
  const s = state.settings;
  if (entry) draft = { entryId: entry.id, day: entry.day, text: entry.text, prompt: entry.prompt, photos: [...entry.photos], method: entry.method, original: [...entry.photos] };
  else if (hasContent(saved) && saved.day === day) draft = { ...saved, timer: null };
  else draft = { day, text: '', prompt: null, photos: [], method: s.method, timer: null };
  if (!entry && s.writeMinutes && day === state.today) startWriteTimer(s.writeMinutes);
  draft.after = after;
  drawJournal();
}

function drawJournal() {
  const d = draft, paper = d.method === 'paper';
  const p = d.prompt;
  show(`
    <header class="bar">
      <button class="icon-btn" data-act="jClose" aria-label="Close">${icon('close')}</button>
      <div class="seg" role="group" aria-label="How you are writing">
        <button data-act="jMethod" data-m="type" aria-pressed="${!paper}">Type</button>
        <button data-act="jMethod" data-m="paper" aria-pressed="${paper}">On paper</button>
      </div>
      <button class="link strong" data-act="jSave">Save</button>
    </header>
    <div class="sheet-page ${paper ? 'is-paper' : ''}">
      ${d.day !== state.today ? `<p class="for-day">For ${esc(dayName(d.day))}</p>` : ''}
      ${p ? `<div class="prompt"><p>${esc(p.text)}</p>
        <div class="prompt-tools"><button class="link" data-act="jPrompt">Another one</button>
        <label class="pick">From <select id="ptheme" aria-label="Prompt theme"><option value="">any theme</option>${THEMES.map((t) => `<option value="${t.key}" ${t.key === s().promptTheme ? 'selected' : ''}>${t.name.toLowerCase()}</option>`).join('')}</select></label>
        <button class="link quiet" data-act="jNoPrompt">Remove</button></div></div>` : ''}
      ${paper ? paperBody(d, p) : `<textarea id="text" aria-label="Journal entry" placeholder="${p ? 'Start anywhere.' : 'Whatever comes to mind. Do not lift the pen.'}" autocapitalize="sentences">${esc(d.text)}</textarea>${photoStrip(d)}`}
    </div>
    <footer class="tools">
      <div class="page-meter" ${paper ? 'hidden' : ''} role="img"><i></i></div>
      <div class="tool-row">
        ${p ? '' : `<button class="chip" data-act="jPrompt">${icon('spark')}Give me a prompt</button>`}
        <button class="chip" data-act="jTimer" id="wtimer">${icon('clock')}<span>Timer</span></button>
        <span class="words" id="words"></span>
      </div>
    </footer>
    <input type="file" id="photo" accept="image/*" multiple hidden>`, 'session journal');

  const text = $('#text', root);
  text?.addEventListener('input', () => { d.text = text.value; meter(); saveDraft(); });
  $('#photo', root).addEventListener('change', takePhotos);
  $('#ptheme', root)?.addEventListener('change', async (e) => { await setSetting({ promptTheme: e.target.value }); givePrompt(); });
  if (text && !paper && !p && !d.text) text.focus({ preventScroll: true });
  meter();
  loadPhotos();
  tickWrite();
  ticker = setInterval(tickWrite, 500);
}
const s = () => state.settings;

const paperBody = (d, p) => `
  ${p ? '' : '<p class="paper-lead">Open your journal and fill one page. Write whatever comes, without stopping to fix it.</p>'}
  <button class="photo-drop" data-act="jPhoto">${icon('camera')}<span>${d.photos.length ? 'Add another page' : 'Take a photo of your page'}</span></button>
  ${photoStrip(d)}
  <label class="field"><span>A few words to find it by later (optional)</span><textarea id="text" class="short" rows="2">${esc(d.text)}</textarea></label>`;
const photoStrip = (d) => d.photos.length ? `<div class="strip">${d.photos.map((id, i) => `<figure><img data-photo="${esc(id)}" alt="Journal page ${i + 1}"><button class="icon-btn" data-act="jDropPhoto" data-id="${esc(id)}" aria-label="Remove photo ${i + 1}">${icon('close')}</button></figure>`).join('')}</div>` : '';

export const loadPhotos = (el = root) =>
  $$('img[data-photo]', el).forEach(async (img) => { const url = await store.photoURL(img.dataset.photo).catch(() => null); if (url) img.src = url; else img.alt = 'Photo not found'; });

function meter() {
  const n = L.countWords(draft.text), full = n >= L.PAGE_WORDS;
  const m = $('.page-meter', root);
  if (!m || draft.method === 'paper') return void ($('#words', root).textContent = '');
  m.firstElementChild.style.transform = `scaleX(${Math.min(1, n / L.PAGE_WORDS)})`;
  m.classList.toggle('full', full);
  const label = full ? `${n} words, a full page` : plural(n, 'word');
  m.setAttribute('aria-label', label);
  $('#words', root).textContent = label;
}

async function takePhotos(e) {
  const files = [...e.target.files];
  e.target.value = '';
  if (!files.length) return;
  toast(files.length > 1 ? 'Saving your photos…' : 'Saving your photo…');
  const d = draft;
  try {
    // Stored straight away: phones sometimes restart a web app after using the camera.
    for (const f of files) { d.photos.push(await store.addPhoto(f)); saveDraft(); }
  } catch { toast('That photo could not be read. Try taking it again.'); }
  if (draft === d && sessionOpen()) drawJournal();
}

async function givePrompt() {
  const r = drawPrompt(s().seen, s().promptTheme || null);
  draft.prompt = { id: r.prompt.id, text: r.prompt.text };
  await setSetting({ seen: r.seen });
  saveDraft();
  drawJournal();
}

function startWriteTimer(minutes) {
  draft.timer = { end: Date.now() + minutes * 60000 };
  audio.unlock();
  audio.keepAwake(true);
}
function tickWrite() {
  const el = $('#wtimer', root);
  if (!el || !draft) return;
  const t = draft.timer;
  el.classList.toggle('live', !!t);
  if (!t) return void (el.lastElementChild.textContent = 'Timer');
  const left = (t.end - Date.now()) / 1000;
  el.lastElementChild.textContent = L.clock(Math.max(0, left));
  if (left <= 0) {
    draft.timer = null;
    audio.bell({ pitch: 262, volume: 0.45 });
    audio.keepAwake(false);
    toast('Time. Finish your sentence, there is no rush.');
    tickWrite();
  }
}

async function closeJournal() {
  const d = draft;
  if (d.entryId) {
    // Editing: photos added since opening are not part of the saved entry.
    const old = state.entries.find((e) => e.id === d.entryId);
    const changed = d.text.trim() !== old.text || d.photos.join() !== old.photos.join() || d.prompt?.id !== old.prompt?.id || d.method !== old.method;
    if (changed) {
      const a = await ask('Save your changes?', '', [['save', 'Save changes'], ['drop', 'Discard changes', 'ghost']]);
      if (!a) return;
      if (a === 'save') return saveJournal();
      await store.deletePhotos(d.photos.filter((p) => !old.photos.includes(p)));
    }
  } else if (hasContent(d)) {
    const a = await ask('Leave this page?', 'You can keep it and carry on later today.', [['keep', 'Keep for later'], ['drop', 'Discard page', 'danger']]);
    if (!a) return;
    if (a === 'drop') { await store.deletePhotos(d.photos); keep(DRAFT, null); }
  }
  draft = null;
  halfWay();
}

async function saveJournal() {
  const d = draft;
  if (!d || d.saving) return;
  if (!hasContent(d)) {
    if (d.method !== 'paper') return toast('Write a line first. One is enough.');
    if ((await ask('Save without a photo?', 'The page will count for today. You can add a photo later.', [['yes', 'Save without a photo'], ['photo', 'Take a photo', 'ghost']])) !== 'yes') return;
  }
  d.saving = true;
  try {
    const old = d.entryId && state.entries.find((e) => e.id === d.entryId);
    const e = entryFrom(d, old);
    await record(e);
    if (old) await store.deletePhotos(d.original.filter((p) => !d.photos.includes(p)));
    keep(DRAFT, d.entryId ? read(DRAFT) : null);
    draft = null;
    audio.keepAwake(false);
    if (flow) next('journal');
    else { hide(); toast('Page saved.'); }
  } finally { d.saving = false; }
}

on({
  jClose: closeJournal,
  jSave: saveJournal,
  jMethod: async ({ m }) => { draft.method = m; if (!draft.entryId) await setSetting({ method: m }); drawJournal(); },
  jPrompt: givePrompt,
  jNoPrompt: () => { draft.prompt = null; saveDraft(); drawJournal(); },
  jPhoto: () => $('#photo', root).click(),
  jDropPhoto: async ({ id }) => {
    draft.photos = draft.photos.filter((p) => p !== id);
    if (!draft.original?.includes(id)) await store.deletePhotos([id]);
    saveDraft();
    drawJournal();
  },
  jTimer: () => openSheet(`<h2>How long do you want to write?</h2><div class="grid3">${[0, 3, 5, 10, 15, 20, 30, 45, 60]
    .map((m) => `<button class="chip big" data-act="jSetTimer" data-m="${m}">${m ? `${m} min` : 'No timer'}</button>`).join('')}</div>
    <label class="check"><input type="checkbox" id="wdefault" ${s().writeMinutes ? 'checked' : ''}> Start this timer every time I write</label>`),
  jSetTimer: async ({ m }) => {
    const every = $('#wdefault').checked;
    closeSheet();
    if (+m) startWriteTimer(+m);
    else { draft.timer = null; audio.keepAwake(false); }
    tickWrite();
    await setSetting({ writeMinutes: every ? +m : 0 });
  },
});

// ---------- sit: setup ----------
function sitSetup(after = false) {
  audio.keepAwake(false);
  const { sitMinutes: m, style, interval } = s();
  show(`
    <header class="bar"><button class="icon-btn" data-act="sBack" aria-label="Close">${icon('close')}</button><span></span><span></span></header>
    <div class="setup">
      <p class="lead">${after ? 'Page saved. Now let it settle.' : 'Sit down. Let your back be long and your hands be heavy.'}</p>
      <div class="mins"><button class="icon-btn" data-act="sStep" data-by="-1" aria-label="One minute less"><span aria-hidden="true">−</span></button>
        <output id="mins"><b>${m}</b><span>minutes</span></output>
        <button class="icon-btn" data-act="sStep" data-by="1" aria-label="One minute more"><span aria-hidden="true">+</span></button></div>
      <input type="range" id="range" min="1" max="60" value="${m}" aria-label="Minutes to sit">
      <div class="presets">${[5, 10, 15, 20, 30, 45, 60].map((x) => `<button class="chip" data-act="sSet" data-m="${x}" aria-pressed="${x === m}">${x}</button>`).join('')}</div>
      <label class="field row"><span>Way of sitting</span><select id="style">${STYLES.map((x) => `<option value="${x.key}" ${x.key === style ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <p class="how" id="how"></p>
      <label class="field row"><span>Bells along the way</span><select id="interval">${[['none', 'None'], ['half', 'At halfway'], ['1', 'Every minute'], ['5', 'Every 5 minutes'], ['10', 'Every 10 minutes']]
        .map(([k, n]) => `<option value="${k}" ${k === interval ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    </div>
    <footer class="foot"><button class="btn" data-act="sStart">Start sitting</button>
      <button class="link" data-act="sBack">${after ? 'Not now' : 'Back'}</button></footer>`, 'session night');
  const how = () => ($('#how', root).textContent = STYLES.find((x) => x.key === s().style)?.text || '');
  how();
  $('#range', root).addEventListener('input', (e) => setMinutes(+e.target.value));
  $('#style', root).addEventListener('change', async (e) => { await setSetting({ style: e.target.value }); how(); });
  $('#interval', root).addEventListener('change', (e) => setSetting({ interval: e.target.value }).catch(fail));
}
function setMinutes(m) {
  m = Math.min(60, Math.max(1, m));
  setSetting({ sitMinutes: m }).catch(fail);
  $('#mins b', root).textContent = m;
  $('#range', root).value = m;
  $$('.presets .chip', root).forEach((c) => c.setAttribute('aria-pressed', +c.dataset.m === m));
}

// ---------- sit: running ----------
let sit = null;
export function resumeSit() {
  const saved = read(SIT);
  if (!saved) return false;
  sit = saved;
  flow = saved.flow ? { day: saved.day, news: [] } : null;
  L.sitState(sit, Date.now()).done ? sitDone() : drawSit();
  return true;
}

function drawSit() {
  audio.keepAwake(true);
  show(`
    <button class="sit-face" data-act="sTap" aria-label="Show or hide the time">
      ${ensoTag(sit.day + 'sit', null, Math.min(320, innerWidth - 56))}
      <span class="sit-time" id="time" role="timer"></span>
    </button>
    <div class="sit-ctl">
      <button class="btn ghost" data-act="sPause">${sit.pausedAt ? 'Continue' : 'Pause'}</button>
      <button class="btn ghost" data-act="sEnd">End early</button>
    </div>`, 'session night sitting');
  const canvas = $('canvas', root), time = $('#time', root);
  const bells = L.bellTimes(sit.planned, sit.interval);
  let last = -1, started = Date.now() >= sit.startedAt;
  const now0 = L.sitState(sit, Date.now()).elapsed;
  let rung = bells.filter((b) => b <= now0).length;
  let calm = Date.now();
  root.onpointerdown = () => { calm = Date.now(); root.classList.remove('quiet'); };

  const tick = () => {
    const st = L.sitState(sit, Date.now());
    if (st.settling > 0) return void (time.textContent = `Settle in… ${Math.ceil(st.settling)}`);
    if (!started) { started = true; audio.bell(); }
    if (st.done) return finishSit();
    if (bells[rung] <= st.elapsed) {
      while (bells[rung] <= st.elapsed) rung++;
      audio.bell({ volume: 0.35, pitch: 262 });
    }
    time.textContent = L.clock(st.left);
    // The controls fade after a few seconds so there is nothing to look at.
    if (!sit.pausedAt && Date.now() - calm > 6000) root.classList.add('quiet');
    const p = Math.max(0.012, st.elapsed / sit.planned);
    if (Math.abs(p - last) > 0.0015) {
      last = p;
      // The whole circle paints itself over the length of the sit.
      paint(canvas, p <= 0.49 ? { write: p / 0.49 } : { write: 1, sit: Math.max(0.001, (p - 0.49) / 0.51) });
    }
  };
  paint(canvas);
  tick();
  ticker = setInterval(tick, 250);
}

function finishSit() {
  clearInterval(ticker);
  // Only ring if we are on time. After a long lock-screen sleep the moment has passed.
  const late = (Date.now() - sit.startedAt - (sit.pausedMs || 0)) / 1000 - sit.planned;
  if (late < 5) audio.bell({ strikes: 3 });
  sit.seconds = sit.planned;
  sitDone();
}

function sitDone() {
  audio.keepAwake(false);
  root.onpointerdown = null;
  const seconds = sit.seconds ?? Math.floor(L.sitState(sit, Date.now()).elapsed);
  sit.seconds = seconds;
  const mins = Math.max(1, Math.round(seconds / 60));
  show(`
    <div class="setup done">
      ${ensoTag(sit.day + 'sit', { journal: 1, sit: 1 }, 150)}
      <h1>You sat for ${plural(mins, 'minute')}.</h1>
      <p class="lead" id="reply">How was it? There is no better or worse answer.</p>
      <div class="presets wrap">${FEELINGS.map((f) => `<button class="chip" data-act="sFeel" data-k="${f.key}" aria-pressed="false">${f.name}</button>`).join('')}</div>
      ${s().health ? `<a class="chip big" href="${healthURL(mins)}">Save ${mins} min to Apple Health</a>` : ''}
    </div>
    <footer class="foot"><button class="btn" data-act="sSave">Keep this sit</button>
      <button class="link quiet" data-act="sDiscard">Discard it</button></footer>`, 'session night');
  paint($('canvas', root));
}
export const healthURL = (mins) => `shortcuts://run-shortcut?name=${encodeURIComponent('Still Page')}&input=text&text=${mins}`;

on({
  sBack: halfWay,
  sSet: ({ m }) => setMinutes(+m),
  sStep: ({ by }) => setMinutes(s().sitMinutes + +by),
  sStart: () => {
    audio.unlock();
    sit = { startedAt: Date.now() + s().settle * 1000, planned: s().sitMinutes * 60, pausedMs: 0, style: s().style, interval: s().interval, day: flow?.day || state.today, flow: !!flow };
    keep(SIT, sit);
    drawSit();
  },
  sTap: () => { audio.unlock(); root.classList.toggle('no-time'); },
  sPause: (_, el) => {
    audio.unlock();
    if (sit.pausedAt) {
      const gap = Date.now() - sit.pausedAt;
      // Paused while still settling: move the start instead of counting a pause.
      if (sit.pausedAt < sit.startedAt) sit.startedAt += gap;
      else sit.pausedMs += gap;
      sit.pausedAt = undefined;
    } else sit.pausedAt = Date.now();
    el.textContent = sit.pausedAt ? 'Continue' : 'Pause';
    keep(SIT, sit);
  },
  sEnd: async () => {
    const secs = Math.floor(L.sitState(sit, Date.now()).elapsed);
    if (secs < L.MIN_SIT_SECONDS) {
      const a = await ask('Stop here?', 'Less than a minute has passed, so this sit will not be saved.', [['stay', 'Keep sitting'], ['stop', 'Stop', 'ghost']]);
      if (a === 'stop') dropSit();
      return;
    }
    const a = await ask('End early?', 'The urge to get up often passes if you watch it for three breaths.', [['stay', 'Keep sitting'], ['end', `End and keep ${L.duration(secs)}`, 'ghost']]);
    if (a === 'end' && sit) { sit.seconds = Math.floor(L.sitState(sit, Date.now()).elapsed); keep(SIT, { ...sit, pausedAt: Date.now() }); clearInterval(ticker); sitDone(); }
  },
  sFeel: ({ k }, el) => {
    sit.feeling = k;
    $$('[data-act=sFeel]', root).forEach((b) => b.setAttribute('aria-pressed', b === el));
    $('#reply', root).textContent = FEELINGS.find((f) => f.key === k).reply;
  },
  sSave: async () => {
    if (!sit || sit.saving) return;
    sit.saving = true;
    const { day, seconds, planned, style, feeling, startedAt } = sit;
    try {
      await record({ id: store.newId(), type: 'sit', day, createdAt: startedAt, seconds, planned, style, feeling: feeling || null, source: 'timer' });
    } catch (e) { sit.saving = false; throw e; }
    keep(SIT, null);
    sit = null;
    audio.release();
    next('sit');
  },
  sDiscard: async () => { if ((await ask('Discard this sit?', 'It will not be added to your calendar.', [['no', 'Keep it'], ['yes', 'Discard', 'danger']])) === 'yes') dropSit(); },
});
function dropSit() {
  keep(SIT, null);
  sit = null;
  root.onpointerdown = null;
  audio.release();
  halfWay();
}

// ---------- celebration ----------
function celebrate() {
  audio.keepAwake(false);
  const all = flow.news, day = flow.day, v = refresh();
  const info = v.days[day], st = v.streak;
  const any = (k) => all.some((n) => n[k]);
  const list = (k) => all.flatMap((n) => n[k]);
  const mended = Math.max(0, ...all.map((n) => n.mended));
  const stageNow = all.map((n) => n.stage).filter(Boolean).at(-1);
  const goalMet = st.current >= s().goal;
  const goals = L.nextGoals(st.current);
  const half = info && !info.full;
  const newsLines = [
    mended && `Your ${mended}-day streak is mended and carries on.`,
    any('restEarned') && 'You earned a rest day. It covers a day you miss.',
    ...list('intentions').map((i) => `Weekly intention kept: ${i.text.toLowerCase()}.`),
  ].filter(Boolean);
  const seals = list('seals');

  show(`
    <div class="party">
      <div class="ring">${ensoTag(day, info, Math.min(290, innerWidth - 80))}
        <div class="ring-in"><b>${st.current}</b><span>${st.current === 1 ? 'day' : 'days in a row'}</span></div>
        ${info?.full ? '<i class="stamp" aria-hidden="true"></i>' : ''}</div>
      <h1>${info?.full ? 'The circle is closed.' : 'Half the circle is painted.'}</h1>
      <p class="lead">${esc(lineFor(day))}</p>
      ${seals.length ? `<div class="won">${seals.map((x) => `<div><i class="seal on">${x.mark}</i><span>${esc(x.name)}</span></div>`).join('')}</div>` : ''}
      ${stageNow ? `<div class="stage-up"><h2>${esc(stageNow.name)}</h2><p>${esc(stageNow.text)}</p></div>` : ''}
      ${newsLines.length ? `<ul class="plain">${newsLines.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      ${goalMet && goals.length ? `<div class="goal"><p>You reached your ${s().goal}-day goal. What next?</p><div class="presets wrap">${goals.map((g) => `<button class="chip" data-act="goalPick" data-g="${g}">${g} days</button>`).join('')}</div></div>` : ''}
    </div>
    <footer class="foot">${half && day === state.today ? `<button class="btn" data-act="cOther" data-k="${info.journal ? 'sit' : 'journal'}">${info.journal ? 'Sit and close the circle' : 'Write and close the circle'}</button><button class="link" data-act="cDone">Done for now</button>` : '<button class="btn" data-act="cDone">Done</button>'}</footer>`, 'session celebrate');

  const canvas = $('canvas', root);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return paint(canvas);
  const t0 = performance.now(), len = info?.full ? 1700 : 1000;
  const frame = (t) => {
    if (!canvas.isConnected) return;
    const p = Math.min(1, (t - t0) / len), e = 1 - Math.pow(1 - p, 3);
    const span = Math.max(0.01, e);
    if (info?.full) paint(canvas, span <= 0.49 ? { write: span / 0.49, sit: 0 } : { write: 1, sit: Math.max(0.001, (span - 0.49) / 0.51) });
    else paint(canvas, { write: info?.journal ? span : 0, sit: info?.sit ? span : 0 });
    if (p < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
on({
  cDone: hide,
  cOther: ({ k }) => { flow = { day: state.today, news: [] }; k === 'sit' ? sitSetup() : journal({ day: state.today }); },
  goalPick: async ({ g }, el) => { await setSetting({ goal: +g }); el.closest('.goal').innerHTML = `<p>Next: ${g} days. One at a time.</p>`; },
});

// ---------- adding and removing from the calendar ----------
on({
  zoom: (_, el) => {
    const on = el.getAttribute('aria-pressed') !== 'true', img = el.firstElementChild, box = img.getBoundingClientRect();
    const e = window.event, fx = e?.clientX ? (e.clientX - box.left) / box.width : 0.5, fy = e?.clientY ? (e.clientY - box.top) / box.height : 0.3;
    el.setAttribute('aria-pressed', on);
    if (!on) return;
    // Keep the tapped spot in view.
    el.scrollLeft = img.clientWidth * fx - el.clientWidth / 2;
    el.scrollTop = img.clientHeight * fy - el.clientHeight / 2;
    el.scrollIntoView({ block: 'nearest' });
  },
  addPage: ({ day }) => { flow = null; journal({ day }); },
  addSit: ({ day }) => {
    openSheet(`<h2>Add a sit</h2><p>For time you tracked somewhere else, like your ring or watch.</p>
      <label class="field"><span>Minutes</span><input type="number" id="am" inputmode="numeric" min="1" max="600" value="${s().sitMinutes}"></label>
      <label class="field"><span>Way of sitting</span><select id="as">${STYLES.map((x) => `<option value="${x.key}" ${x.key === s().style ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <div class="stack"><button class="btn" data-act="addSitSave" data-day="${day}">Add to ${esc(day === state.today ? 'today' : dayName(day))}</button></div>`);
  },
  addSitSave: async ({ day }) => {
    const m = Math.round(+$('#am').value);
    if (!(m >= 1 && m <= 600)) return toast('Enter a number of minutes from 1 to 600.');
    const style = $('#as').value;
    closeSheet();
    flow = day === state.today ? { day, news: [] } : null;
    await record({ id: store.newId(), type: 'sit', day, createdAt: Date.now(), seconds: m * 60, planned: m * 60, style, feeling: null, source: 'manual' });
    if (flow) celebrate();
    else { leave(); toast(`${m} minutes added.`); }
  },
  openEntry: ({ id }) => {
    const e = state.entries.find((x) => x.id === id);
    if (!e) return;
    if (e.type === 'sit') {
      const f = FEELINGS.find((x) => x.key === e.feeling);
      openSheet(`<h2>${L.duration(e.seconds)} of sitting</h2><p>${esc(dayName(e.day, true))}. ${esc(styleName(e.style))}${f ? `, felt ${f.name.toLowerCase()}` : ''}.${e.source === 'manual' ? ' Added by hand.' : ''}</p>
        <div class="stack"><button class="btn danger" data-act="dropEntry" data-id="${esc(id)}">Delete this sit</button><button class="link" data-act="closeSheet">Close</button></div>`);
    } else {
      openSheet(`<p class="for-day">${esc(dayName(e.day, true))}</p>${e.prompt ? `<h2>${esc(e.prompt.text)}</h2>` : ''}
        ${e.text ? `<div class="entry-text">${esc(e.text)}</div>` : ''}
        ${e.photos.map((p, i) => `<button class="zoom" data-act="zoom" aria-pressed="false" aria-label="Journal page ${i + 1}. Tap to zoom"><img class="full" data-photo="${esc(p)}" alt=""></button>`).join('')}
        ${!e.text && !e.photos.length ? '<p>Written on paper. No photo yet.</p>' : ''}
        <div class="stack"><button class="btn" data-act="editEntry" data-id="${esc(id)}">${e.photos.length || e.method !== 'paper' ? 'Edit' : 'Add a photo'}</button>
        <button class="btn ghost danger" data-act="dropEntry" data-id="${esc(id)}">Delete</button><button class="link" data-act="closeSheet">Close</button></div>`);
      loadPhotos($('#sheet'));
    }
  },
  editEntry: ({ id }) => { closeSheet(); flow = null; const e = state.entries.find((x) => x.id === id); journal({ day: e.day, entry: e }); },
  dropEntry: async ({ id }) => {
    const e = state.entries.find((x) => x.id === id);
    closeSheet();
    await new Promise((r) => setTimeout(r, 30)); // let the first sheet close before asking
    if ((await ask(e.type === 'sit' ? 'Delete this sit?' : 'Delete this page?', 'It cannot be brought back.', [['no', 'Keep it'], ['yes', 'Delete', 'danger']])) !== 'yes') return;
    await removeEntry(e);
    leave();
    toast('Deleted.');
  },
});
