// The four tabs: Today, Calendar, Path, Settings.
import * as L from './logic.js';
import { styleName } from './practice.js';
import { begin, healthURL, loadPhotos, waitingDraft } from './session.js';
import { queued, waiting } from './importer.js';
import * as push from './push.js';
import * as store from './store.js';
import { $, $$, DEFAULTS, ask, closeSheet, dayName, ensoTag, esc, fileButton, icon, on, openSheet, paintAll, plural, refresh, setSetting, shareFile, state, toast } from './ui.js';

const view = $('#view'), tabs = $('#tabs');
let tab = 'today';
let month = null, picked = null, query = '';
const s = () => state.settings;

export function go(name) {
  tab = name;
  if (name === 'calendar') { month = null; picked = state.today; query = ''; }
  render();
  scrollTo(0, 0);
}
export function render() {
  if (!s().onboarded) return onboarding();
  const v = refresh();
  document.body.classList.remove('welcome');
  tabs.innerHTML = [['today', 'Today'], ['calendar', 'Calendar'], ['path', 'Path'], ['settings', 'Settings']]
    .map(([k, n]) => `<button data-act="tab" data-t="${k}" ${k === tab ? 'aria-current="page"' : ''}>${icon(k)}<span>${n}</span></button>`).join('');
  view.innerHTML = { today, calendar, path, settings }[tab](v);
  view.className = tab;
  paintAll(view);
  loadPhotos(view);
  if (tab === 'calendar') $('#q').addEventListener('input', (e) => { query = e.target.value; results(); });
  if (tab === 'settings') bindSettings();
}
on({ tab: ({ t }) => go(t) });

// ---------- today ----------
function today(v) {
  const t = v.todayInfo, st = v.streak, order = s().order === 'sit' ? ['sit', 'journal'] : ['journal', 'sit'];
  const nextUp = order.find((k) => !t[k]);
  const rows = {
    journal: { name: 'Write', done: t.journal, sub: t.journal ? (t.words ? plural(t.words, 'word') : 'Page kept') : waitingDraft() ? 'You have a page in progress' : s().writeMinutes ? `${s().writeMinutes} minutes` : 'One full page' },
    sit: { name: 'Sit', done: t.sit, sub: t.sit ? L.duration(t.seconds) : plural(s().sitMinutes, 'minute') },
  };
  const row = (k) => `<button class="step ${rows[k].done ? 'done' : ''}" data-act="start" data-k="${k}"><span class="step-mark">${rows[k].done ? icon('check') : ''}</span><span class="step-name">${rows[k].name}</span><span class="step-sub">${rows[k].sub}</span></button>`;
  const label = nextUp === 'journal' ? (waitingDraft() ? 'Continue your page' : t.sit ? 'Write and close the circle' : 'Begin with your page') : t.journal ? 'Sit and close the circle' : 'Begin with your sit';

  let note = '';
  if (st.mend) note = `Welcome back. ${st.mend.left === 1 ? 'Write and sit today' : 'Write and sit two days in a row'} to pick up your ${st.mend.days}-day streak where you left it.`;
  else if (!st.total) note = 'Write a page, sit in silence, and the circle closes.';
  else if (!st.current) note = `Welcome back. The ${plural(st.total, 'day')} you practiced are still yours.`;
  else if (t.full) note = 'The circle is closed. See you tomorrow.';
  else if (t.practiced) note = 'Today is counted. The other half is there if you want it.';
  else if (st.restDays.includes(L.addDays(state.today, -1))) note = 'You missed yesterday, so a rest day covered it. Your streak is safe.';
  else note = s().cue ? `After I ${s().cue}, I practice.` : "Today's circle is open.";

  return `
    <header class="top"><h1>${esc(toDateLong(state.today))}</h1></header>
    <section class="hero">
      <div class="ring">${ensoTag(state.today, t, Math.round(Math.min(276, innerWidth - 96, Math.max(170, innerHeight * 0.31))))}
        <div class="ring-in"><b>${st.current}</b><span>${st.current === 1 ? 'day' : 'days in a row'}</span></div>
        ${t.full ? '<i class="stamp still" aria-hidden="true"></i>' : ''}</div>
      <p class="note">${esc(note)}</p>
    </section>
    <section class="steps">${row(order[0])}
      <button class="swap" data-act="swap" aria-label="Swap the order: ${rows[order[1]].name.toLowerCase()} first">${icon('swap')}</button>
      ${row(order[1])}</section>
    ${nextUp ? `<button class="btn main" data-act="start" data-k="${nextUp}">${label}</button>` : ''}
    <section class="week" aria-label="This week">${L.weekDays(state.today).map((d) => dayCell(d, v, 38, true)).join('')}</section>
    <section class="facts">
      <button data-act="newGoal"><b>${s().goal > st.current ? s().goal - st.current : s().goal}</b><span>${s().goal > st.current ? `${s().goal - st.current === 1 ? 'day' : 'days'} to your ${s().goal}-day goal` : 'day goal reached. Set the next'}</span></button>
      <button data-act="aboutRest"><b>${st.rest}</b><span>${st.rest === 1 ? 'rest day' : 'rest days'} in hand</span></button>
      <div><b>${st.total}</b><span>${st.total === 1 ? 'day' : 'days'} practiced in all</span></div>
    </section>
    ${unsaved() >= 10 ? `<section class="keep"><p>${plural(unsaved(), 'entry', 'entries')} ${s().lastBackup ? 'may not be in a backup' : 'exist only on this phone'}.</p><button class="chip" data-act="backup">Save a backup</button></section>` : ''}
    <section><h2>This week's intentions</h2><ul class="aims">${v.intentions.map((i) => `<li class="${i.done ? 'done' : ''}"><span>${esc(i.text)}</span><em>${i.done ? icon('check') + '<span class="sr">Kept</span>' : `${i.have} of ${i.need}${i.unit ? ' ' + i.unit : ''}`}</em></li>`).join('')}</ul></section>`;
}
const unsaved = () => state.entries.filter((e) => !state.backedUp.has(e.id)).length;
const toDateLong = (k) => L.toDate(k).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
function status(d, v) {
  const i = v.days[d];
  return i?.full ? 'wrote and sat' : i?.journal ? 'wrote' : i?.sit ? 'sat' : v.streak.restDays.includes(d) ? 'rest day' : d > state.today ? 'not yet' : 'no practice';
}
function dayCell(d, v, size, initial = false) {
  const date = L.toDate(d), i = v.days[d], rest = v.streak.restDays.includes(d), future = d > state.today;
  return `<button class="cell ${d === state.today ? 'now' : ''} ${rest ? 'rest' : ''} ${i?.full ? 'full' : ''} ${future ? 'future' : ''}" data-act="pick" data-day="${d}" ${future ? 'disabled' : ''} ${!initial && d === picked ? 'aria-pressed="true"' : ''}
    aria-label="${esc(date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))}: ${status(d, v)}">
    ${initial ? `<small>${date.toLocaleDateString(undefined, { weekday: 'narrow' })}</small>` : ''}<span class="cell-in">${i?.practiced ? ensoTag(d, i, size) : ''}<span class="num">${initial ? '' : date.getDate()}</span></span></button>`;
}
on({
  newGoal: () => openSheet(`<h2>What are you committing to?</h2><div class="grid3">${L.nextGoals(state.view.streak.current).map((g) => `<button class="chip big" data-act="goalSet" data-g="${g}" aria-pressed="${g === s().goal}">${g} days</button>`).join('') || '<p>You have passed every goal here. Keep going.</p>'}</div>`),
  goalSet: async ({ g }) => { closeSheet(); await setSetting({ goal: +g }); render(); },
  start: ({ k }) => begin(k),
  swap: async () => { await setSetting({ order: s().order === 'sit' ? 'journal' : 'sit' }); render(); },
  aboutRest: () => openSheet(`<h2>Rest days</h2><p>If you miss a day, a rest day covers it and your streak carries on. You earn one for every seven days you practice, and you can hold two.</p>
    <p>If you run out and miss up to three days, write and sit two days in a row to bring the streak back. Life happens. Coming back is the skill.</p>
    <div class="stack"><button class="btn" data-act="closeSheet">Got it</button></div>`),
});

// ---------- calendar ----------
function calendar(v) {
  picked ||= state.today;
  month ||= picked.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const first = `${month}-01`, count = new Date(y, m, 0).getDate(), lead = (L.toDate(first).getDay() + 6) % 7;
  const days = Array.from({ length: count }, (_, i) => L.addDays(first, i));
  const n = days.filter((d) => v.days[d]?.practiced).length;
  return `
    <header class="top cal-top"><h1><button data-act="jump">${esc(L.toDate(first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}<span class="sr">. Choose another month</span>${icon('down')}</button></h1>
      <div><button class="icon-btn" data-act="month" data-by="-1" aria-label="Previous month">${icon('back')}</button><button class="icon-btn" data-act="month" data-by="1" aria-label="Next month" ${month >= state.today.slice(0, 7) ? 'disabled' : ''}>${icon('next')}</button></div></header>
    <p class="sub">${n ? `${plural(n, 'day')} practiced` : 'No practice this month'}</p>
    <div class="month"><div class="dow" aria-hidden="true">${L.weekDays(state.today).map((d) => `<span>${L.toDate(d).toLocaleDateString(undefined, { weekday: 'narrow' })}</span>`).join('')}</div>
      <div class="cells">${'<span></span>'.repeat(lead)}${days.map((d) => dayCell(d, v, 42)).join('')}</div></div>
    <input type="search" id="q" placeholder="Search your pages" aria-label="Search your pages" value="${esc(query)}">
    <section id="detail">${detail(v)}</section>`;
}
function detail(v) {
  const list = (v.days[picked]?.entries || []).slice().sort((a, b) => a.createdAt - b.createdAt);
  return `<h2>${esc(dayName(picked))}</h2>
    ${list.length ? list.map(card).join('') : `<p class="sub">${v.streak.restDays.includes(picked) ? 'A rest day covered this one.' : 'Nothing here yet.'}</p>`}
    <div class="adders"><button class="chip" data-act="addPage" data-day="${picked}">${icon('plus')}Add a page</button><button class="chip" data-act="addSit" data-day="${picked}">${icon('plus')}Add a sit</button></div>`;
}
const card = (e, dated = false) => `<button class="entry" data-act="openEntry" data-id="${esc(e.id)}">${dated === true ? `<small>${esc(dayName(e.day))}</small>` : ''}${e.type === 'sit'
  ? `<b>Sat for ${L.duration(e.seconds)}</b><span>${esc(styleName(e.style))}</span>`
  : `${e.prompt ? `<b>${esc(e.prompt.text)}</b>` : ''}${e.text ? `<span class="excerpt">${esc(e.text.slice(0, 280))}</span>` : e.photos.length ? '' : '<span>Written on paper</span>'}${e.photos.length ? `<span class="thumbs">${e.photos.slice(0, 4).map((p) => `<img data-photo="${esc(p)}" alt="Journal page">`).join('')}</span>` : ''}`}</button>`;
function results() {
  const q = query.trim().toLowerCase(), box = $('#detail');
  if (!q) box.innerHTML = detail(state.view);
  else {
    const hits = state.entries.filter((e) => e.type === 'journal' && `${e.text} ${e.prompt?.text || ''}`.toLowerCase().includes(q)).sort((a, b) => (a.day < b.day ? 1 : -1));
    box.innerHTML = `<h2>${hits.length ? plural(hits.length, 'page') : 'No pages found'}</h2>${hits.length ? hits.slice(0, 60).map((e) => card(e, true)).join('') : '<p class="sub">Search looks at typed text, prompts and photo notes.</p>'}`;
  }
  loadPhotos(box);
}
on({
  jump: () => {
    const v = state.view, now = state.today.slice(0, 7), counts = {};
    for (const d in v.days) if (v.days[d].practiced) counts[d.slice(0, 7)] = (counts[d.slice(0, 7)] || 0) + 1;
    const from = Math.min(+now.slice(0, 4), ...Object.keys(counts).map((m) => +m.slice(0, 4))), years = [];
    for (let y = +now.slice(0, 4); y >= from; y--) years.push(y);
    openSheet(`<h2>Go to a month</h2>${years.map((y) => `<h3>${y}</h3><div class="months">${Array.from({ length: 12 }, (_, i) => {
      const m = `${y}-${String(i + 1).padStart(2, '0')}`, n = counts[m] || 0;
      return `<button data-act="jumpTo" data-m="${m}" ${m > now ? 'disabled' : ''} aria-label="${esc(L.toDate(`${m}-01`).toLocaleDateString(undefined, { month: 'long' }))} ${y}, ${plural(n, 'day')}" aria-pressed="${m === month}">${esc(L.toDate(`${m}-01`).toLocaleDateString(undefined, { month: 'short' }))}<small>${n || ''}</small></button>`;
    }).join('')}</div>`).join('')}<div class="stack"><button class="link" data-act="closeSheet">Close</button></div>`);
  },
  jumpTo: ({ m }) => { closeSheet(); month = m; picked = m === state.today.slice(0, 7) ? state.today : `${m}-01`; render(); },
  pick: ({ day }) => {
    const was = tab;
    picked = day; query = '';
    if (was !== 'calendar') { tab = 'calendar'; month = day.slice(0, 7); }
    render();
    if (was === 'calendar') $(`.cell[data-day="${day}"]`)?.focus({ preventScroll: true });
    else scrollTo(0, 0);
  },
  month: ({ by }) => { const [y, m] = (month || state.today).split('-').map(Number); const d = new Date(y, m - 1 + +by, 15); month = L.dayKey(d).slice(0, 7); picked = month === state.today.slice(0, 7) ? state.today : `${month}-01`; render(); },
});

// ---------- path ----------
function path(v) {
  const { stage, totals: t, streak: st } = v, weeks = L.weeklyMinutes(state.entries, state.today), max = Math.max(10, ...weeks.map((w) => w.minutes));
  const span = stage.next ? (st.total - stage.at) / (stage.next.at - stage.at) : 1;
  const range = (w) => `${short(w.from)} to ${short(w.to)}`;
  return `
    <header class="top"><h1>${esc(stage.name)}</h1></header>
    <p class="path-text">${esc(stage.text)}</p>
    ${stage.next ? `<div class="bar-line" role="img" aria-label="${st.total} of ${stage.next.at} days"><i style="transform:scaleX(${span})"></i></div><p class="sub">${plural(stage.next.at - st.total, 'more day')} of practice to the next picture</p>` : ''}
    <ol class="ox">${L.PATH.map((p, i) => `<li class="${i < stage.index ? 'past' : i === stage.index ? 'here' : ''}" ${i === stage.index ? 'aria-current="step"' : ''}><span>${esc(p.name)}</span><em>${p.at ? `day ${p.at}` : 'start'}</em></li>`).join('')}</ol>
    <p class="sub">These are the ten ox-herding pictures, a Zen map of practice about nine hundred years old. The ox is your own mind. Days you have practiced never go away, so you cannot slip back.</p>

    <section><h2>Your practice</h2><dl class="stats">
      <div><dt>Time sitting</dt><dd>${L.duration(t.seconds)}</dd></div><div><dt>Pages kept</dt><dd>${t.pages.toLocaleString()}</dd></div>
      <div><dt>Circles closed</dt><dd>${t.circles.toLocaleString()}</dd></div><div><dt>Longest streak</dt><dd>${plural(st.best, 'day')}</dd></div>
      <div><dt>Longest sit</dt><dd>${L.duration(t.longest)}</dd></div><div><dt>Words typed</dt><dd>${t.words.toLocaleString()}</dd></div></dl></section>

    <section><h2>Minutes sitting, last eight weeks</h2>
      <div class="chart">${weeks.map((w, i) => `<button data-act="bar" data-say="${esc(`${range(w)}: ${w.minutes} min`)}" aria-label="${esc(`${range(w)}: ${w.minutes} minutes`)}" ${i === 7 ? 'aria-pressed="true"' : ''}><i style="height:${w.minutes ? Math.max(3, (w.minutes / max) * 100) : 0}%"></i></button>`).join('')}</div>
      <p class="sub" id="bar-say" aria-live="polite">This week: ${weeks[7].minutes} min</p></section>

    <section><h2>Seals</h2><div class="seals">${v.seals.map((x) => `<div class="${x.earned ? 'earned' : ''}"><i class="seal ${x.earned ? 'on' : ''}" aria-hidden="true">${x.mark}</i><b>${esc(x.name)}</b><span>${x.earned ? 'Earned' : esc(x.how)}</span></div>`).join('')}</div></section>`;
}
const short = (k) => L.toDate(k).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
on({ bar: ({ say }, el) => { $('#bar-say').textContent = say; $$('.chart button').forEach((b) => b.setAttribute('aria-pressed', b === el)); } });

// ---------- settings ----------
const select = (key, label, options) => `<label class="field row"><span>${label}</span><select data-set="${key}">${options.map(([k, n]) => `<option value="${k}" ${String(s()[key]) === String(k) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
const mins = (list, zero) => list.map((m) => [m, m ? `${m} min` : zero]);
function settings(v) {
  const last = s().lastBackup, goals = [...new Set([s().goal, ...L.nextGoals(v.streak.current)])].sort((a, b) => a - b);
  return `
    <header class="top"><h1>Settings</h1></header>
    <section><h2>Daily practice</h2>
      ${select('order', 'Start with', [['journal', 'Writing'], ['sit', 'Sitting']])}
      ${select('method', 'I usually write', [['type', 'On my phone'], ['paper', 'On paper']])}
      ${select('writeMinutes', 'Writing timer', mins([0, 3, 5, 10, 15, 20, 30, 45, 60], 'Off'))}
      ${select('sitMinutes', 'Length of sit', mins([...new Set([5, 10, 15, 20, 30, 45, 60, s().sitMinutes])].sort((a, b) => a - b)))}
      ${select('settle', 'Time to settle first', [[0, 'None'], [5, '5 sec'], [10, '10 sec'], [30, '30 sec'], [60, '1 min']])}
      ${select('goal', 'Streak goal', goals.map((g) => [g, `${g} days`]))}
      <button class="link" data-act="tryBell">Hear the bell</button></section>
    <section><h2>Daily reminder</h2><p class="sub">A habit sticks best to something you already do. Tapping the notification opens the app.</p>
      <label class="field"><span>After I…</span><input type="text" data-set="cue" maxlength="80" placeholder="pour my morning coffee" value="${esc(s().cue)}"></label>
      <label class="field row"><span>Remind me at</span><input type="time" data-set="remindAt" value="${esc(s().remindAt)}"></label>
      <div id="push"></div></section>
    <section><h2>Apple Health</h2><p class="sub">Web apps cannot reach Apple Health directly, but a shortcut on your iPhone can pass each sit along as Mindful Minutes.</p>
      <label class="check"><input type="checkbox" data-set="health" ${s().health ? 'checked' : ''}> Offer to save each sit to Apple Health</label>
      <p class="sub">If your ring already sends the same sit to Health, leave this off or the minutes will count twice.</p>
      <button class="link" data-act="healthHow">Set up the shortcut</button></section>
    <section><h2>Old journals</h2><p class="sub">Bring in photos of pages you wrote before you had the app, and file each one under its own date.</p>
      <button class="chip" data-act="importStart">${icon('camera')}<span id="import-label">Import old pages</span></button>
      <label class="check"><input type="checkbox" data-set="countImported" ${s().countImported ? 'checked' : ''}> Count them in my streak, Path and seals</label></section>
    <section><h2>Appearance</h2>${select('theme', 'Theme', [['auto', 'Match my phone'], ['light', 'Paper'], ['dark', 'Night']])}</section>
    <section><h2>Your data</h2><p class="sub">Your pages, photos and sits are stored only on this phone. Nobody else can read them, and nobody can recover them if the phone is lost, so keep a backup.</p>
      <p class="sub">${last ? `Last backup: ${new Date(last).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}` : 'No backup yet'}${unsaved() ? `. ${plural(unsaved(), 'entry', 'entries')} added since, or not confirmed` : ''}</p>
      <div class="adders"><button class="chip" data-act="backup">Save a backup</button>${fileButton('Restore a backup', 'id="restore" accept=".zip,.json,application/zip,application/json" multiple', 'chip')}</div>
      <button class="chip" data-act="checkPages">Check my pages</button>
      <button class="link danger" data-act="wipe">Delete everything</button></section>
    <section><h2>If it gets heavy</h2><p class="sub">Writing and silence can bring up hard things. If a sit makes you feel worse, open your eyes, feel your feet, and stop. That is good practice, not failure. If it keeps happening, talk to someone you trust or a mental health professional. In the US you can call or text 988 at any hour.</p></section>`;
}
function bindSettings() {
  pushStatus();
  waiting().then((n) => { if (n && $('#import-label')) $('#import-label').textContent = `Continue import, ${plural(n, 'page')} left`; });
  $$('[data-set]', view).forEach((el) => el.addEventListener('change', async () => {
    const k = el.dataset.set;
    const val = el.type === 'checkbox' ? el.checked : typeof DEFAULTS[k] === 'number' ? +el.value : el.value.trim();
    await setSetting({ [k]: val });
    if (k === 'theme') applyTheme();
    if (k === 'remindAt') pushStatus();
    if (k === 'cue' || k === 'countImported') refresh();
  }));
  $('#restore').addEventListener('change', async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    try {
      let res, added = 0, pics = 0;
      const seen = new Set();
      for (const [i, f] of files.entries()) {
        toast(files.length > 1 ? `Restoring file ${i + 1} of ${files.length}…` : 'Restoring…');
        res = await store.importBackup(f);
        seen.add(res.part);
        added += res.entries;
        pics += res.photos;
      }
      state.entries = await store.allEntries();
      if (seen.size >= res.parts) await markBackedUp(res.ids);
      refresh();
      render();
      toast(`${added ? `${plural(added, 'entry', 'entries')} restored.` : pics ? `${plural(pics, 'photo')} restored.` : 'Everything in that backup is already here.'}${res.parts > seen.size ? ` This backup has ${res.parts} files. Restore the others to bring back every photo.` : ''}`);
    } catch (err) { toast(err instanceof SyntaxError ? 'That file is not a Still Page backup.' : err.message); }
  });
}
async function showPushCode() {
  pushCode = await push.code(s().remindAt);
  openSheet(`<h2>Connect the daily sender</h2><p>Your phone is ready. While you are testing, GitHub sends the reminder, and it needs this code from your phone.</p>
    <ol class="how-list"><li><button class="chip" data-act="pushCopy">Copy the code</button><textarea id="code" class="code" readonly rows="2" aria-label="Reminder code">${esc(pushCode)}</textarea></li>
    <li><a href="${SECRETS}" target="_blank" rel="noopener">Open your GitHub secrets</a> and sign in. Name it <b>STILL_PAGE_PUSH</b>, paste the code as the secret, and save.</li>
    <li><a href="${RUN}" target="_blank" rel="noopener">Open the sender</a>, tap <b>Run workflow</b>, and lock your phone. A test arrives within a minute or so.</li></ol>
    <p class="sub">Do this again if you change the time or your time zone, updating the same secret. Keep the code private: anyone who has it can send reminders to this phone. It cannot read your journal.</p>
    <div class="stack"><button class="link" data-act="closeSheet">Close</button></div>`);
}
export function applyTheme() {
  const t = s().theme, dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name=theme-color]').content = dark ? '#121918' : '#e9ede8';
  paintAll(view);
}
const SECRETS = 'https://github.com/MattDanese/MattDanese/settings/secrets/actions/new', RUN = 'https://github.com/MattDanese/MattDanese/actions/workflows/still-page-reminder.yml';
async function pushStatus() {
  const st = await push.status(s().remindAt).catch(() => 'off'), box = $('#push');
  if (!box) return;
  const tools = '<button class="link" data-act="pushPreview">Show it now</button> <button class="link quiet" data-act="pushOff">Turn off</button>';
  box.innerHTML = {
    unsupported: '<p class="sub gap">Notifications only work in the installed app. On iPhone: Share, then Add to Home Screen, and open it from there.</p>',
    denied: '<p class="sub gap">Notifications are blocked. Allow them in iPhone Settings → Notifications → Still Page, then come back.</p>',
    off: `<button class="chip" data-act="pushOn">${icon('clock')}Turn on notifications</button>`,
    stale: `<p class="gap">One step left: give the code to your sender.</p><button class="chip" data-act="pushCode">Finish setup</button><div class="links">${tools}</div>`,
    on: `<p class="gap">Daily at ${esc(new Date(`${state.today}T${s().remindAt}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }))}, once GitHub has your code.</p><div class="links"><button class="link" data-act="pushCode">Setup steps</button> ${tools}</div>`,
  }[st];
}
let pushCode = '';
let ready = null; // the backup file waiting to be saved
async function markBackedUp(ids) {
  state.backedUp = new Set([...state.backedUp, ...ids]);
  await store.putKV('backedUp', [...state.backedUp]);
}
async function backupPart(i) {
  const parts = L.backupParts(state.entries), of = parts.length > 1 ? ` ${i + 1} of ${parts.length}` : '';
  let open = true;
  openSheet(`<h2>Back up your journal</h2><p id="bk">Preparing file${of}…</p>${parts.length > 1 && !i ? '<p class="sub">Your journal is large, so it is split into several files. Keep them all.</p>' : ''}<div class="stack" id="bk-go"></div>`, () => { open = false; ready = null; });
  const undated = i ? 0 : await waiting();
  if (undated && open) $('#bk').insertAdjacentHTML('afterend', `<p class="sub">${plural(undated, 'imported page')} without a date ${undated === 1 ? 'is' : 'are'} not included. Date them, then back up again.</p>`);
  const blob = await store.exportPart(parts[i], i + 1, parts.length);
  if (!open) return;
  ready = blob;
  $('#bk').textContent = `File${of} is ready, ${Math.max(0.1, blob.size / 1e6).toFixed(blob.size > 1e7 ? 0 : 1)} MB. Choose Save to Files, somewhere outside this phone if you can, like iCloud Drive.`;
  $('#bk-go').innerHTML = `<button class="btn" data-act="backupSave" data-i="${i}">Save file${of}</button>`;
}
on({
  tryBell: async () => { const a = await import('./audio.js'); a.unlock(); a.bell(); },
pushOn: async () => { await push.turnOn(); await push.preview(); await pushStatus(); await showPushCode(); },
  pushPreview: () => push.preview(),
  pushOff: async () => { await push.turnOff(); await pushStatus(); toast('Reminders are off on this phone.'); },
  pushCode: () => showPushCode(),
  pushCopy: async () => {
    // Copy first: iPhones only allow it directly inside the tap.
    try { await navigator.clipboard.writeText(pushCode); } catch { $('#code').select(); return toast('Select the code and copy it.'); }
    await push.markCopied(s().remindAt);
    toast('Copied.');
    pushStatus();
  },
  healthHow: () => openSheet(`<h2>Connect Apple Health</h2><p>You do this once, in the Shortcuts app on your iPhone.</p>
    <ol class="how-list"><li>Tap + to make a new shortcut and name it exactly <b>Still Page</b>.</li>
    <li>Add the action <b>Adjust Date</b>. Set it to subtract <b>Shortcut Input</b> minutes from <b>Current Date</b>.</li>
    <li>Add the action <b>Log Health Sample</b> and choose <b>Mindful Minutes</b>. Use the adjusted date as the start and Current Date as the end. If your iPhone asks for a duration instead, use Shortcut Input, in minutes.</li>
    <li>Come back here and run the test. Allow access when your iPhone asks.</li></ol>
    <div class="stack"><a class="btn" href="${healthURL(1)}">Test with 1 minute</a><button class="link" data-act="closeSheet">Close</button></div>
    <p class="sub">The test adds one real minute, which you can delete in Health.</p>`),
backup: () => backupPart(0),
  checkPages: async () => {
    let open = true;
    openSheet('<h2>Check my pages</h2><p id="ck" role="status">Opening every photo…</p><div id="ck-out"></div><div class="stack"><button class="btn" data-act="closeSheet">Close</button></div>', () => { open = false; });
    const { good, bytes } = await store.goodPhotos((n, of) => { if (open) $('#ck').textContent = `Opening photo ${n} of ${of}…`; });
    const a = L.audit(state.entries, good, await queued()), safe = await navigator.storage?.persisted?.().catch(() => false);
    if (!open) return;
    const day = (d) => L.toDate(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    const list = (all, f) => `${all.slice(0, 12).map(f).join('<br>')}${all.length > 12 ? `<br>and ${all.length - 12} more` : ''}`;
    const row = (k, val) => `<div><dt>${k}</dt><dd>${val}</dd></div>`, bad = a.missing.length + a.lostWaiting;
    $('#ck').textContent = bad ? `${plural(bad, 'page')} ${bad === 1 ? 'has' : 'have'} a photo that will not open. Restoring a backup can bring it back.` : 'Every photo opens. Nothing is missing.';
    $('#ck-out').innerHTML = `<dl class="check-list">${row('Pages', `${a.pages.toLocaleString()} on ${plural(a.days, 'day')}`)}${row('Photos', `${a.photos.toLocaleString()}, ${Math.round(bytes / 1e6).toLocaleString()} MB`)}${row('Sits', a.sits.toLocaleString())}
      ${a.first ? row('From', day(a.first)) + row('To', day(a.last)) : ''}${row('Waiting for a date', a.waiting)}${row('Not in a backup', unsaved() || 'None')}${row('Protected storage', safe ? 'On' : 'Not granted')}</dl>
      ${a.missing.length ? `<h3>Photo will not open</h3><p>${list(a.missing, day)}</p>` : ''}
      ${a.crowded.length ? `<h3>Days with more than one page</h3><p class="sub">Fine if you wrote twice. If not, one of the dates may be wrong.</p><p>${list(a.crowded, (c) => `${day(c.day)}: ${c.n} pages`)}</p>` : ''}
      ${a.gaps.length ? `<h3>Longest gaps</h3><p class="sub">Two weeks or more without a page.</p><p>${list(a.gaps, (g) => `${day(g.from)} to ${day(g.to)}`)}</p>` : ''}`;
  },
  backupSave: async ({ i }) => {
    // Share straight from the tap: iPhones refuse if the file is still being built.
    const parts = L.backupParts(state.entries).length, n = +i;
    if (!(await shareFile(ready, `still-page-${state.today}${parts > 1 ? `-part-${n + 1}-of-${parts}` : ''}.zip`, 'Still Page backup'))) return;
    if (n + 1 < parts) return backupPart(n + 1);
    ready = null;
    await setSetting({ lastBackup: Date.now() });
    await markBackedUp(state.entries.map((e) => e.id));
    closeSheet();
    render();
    toast('Backup saved.');
  },
  wipe: async () => {
    openSheet(`<h2>Delete everything?</h2><p>This erases ${plural(state.entries.length, 'entry', 'entries')} and every photo on this phone. It cannot be undone.${unsaved() ? ` ${plural(unsaved(), 'entry', 'entries')} may not be in a backup.` : ''}</p>
      <label class="field"><span>Type DELETE to confirm</span><input type="text" id="wipe-word" autocapitalize="characters" autocomplete="off" autocorrect="off"></label>
      <div class="stack"><button class="btn" data-act="closeSheet">Keep my journal</button><button class="link danger" data-act="wipeNow">Delete everything</button></div>`);
  },
  wipeNow: async () => {
    if ($('#wipe-word')?.value.trim().toUpperCase() !== 'DELETE') return toast('Nothing was deleted. Type DELETE first.');
    await store.wipe();
    localStorage.removeItem('stillpage.draft');
    localStorage.removeItem('stillpage.sit');
    location.reload();
  },
});

// ---------- first run ----------
let step = 0;
function onboarding() {
  document.body.classList.add('welcome');
  tabs.innerHTML = '';
  view.className = 'onboard';
  const opt = (key, val, name, sub) => `<button class="option" data-act="oSet" data-key="${key}" data-val="${val}" aria-pressed="${String(s()[key]) === String(val)}"><b>${name}</b>${sub ? `<span>${sub}</span>` : ''}</button>`;
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const pages = [
    `<div class="hello">${ensoTag('welcome-3', { journal: 1, sit: 1 }, Math.min(230, innerWidth - 120))}<h1>Still Page</h1><p>Write a page. Sit in silence. Each half paints part of a circle, and tomorrow you paint another.</p>
      ${installed ? '' : '<p class="sub">Add this to your Home Screen before you start writing. On iPhone: Share, then Add to Home Screen. The installed app keeps its own journal, separate from the browser.</p>'}</div>`,
    `<h1>Which comes first?</h1><div class="options">${opt('order', 'journal', 'Write, then sit', 'Empty the mind onto the page, then rest in the quiet.')}${opt('order', 'sit', 'Sit, then write', 'Get quiet first, then see what has surfaced.')}</div>
      <h2>Where do you write?</h2><div class="options two">${opt('method', 'type', 'On my phone')}${opt('method', 'paper', 'On paper', 'Keep a photo')}</div>`,
    `<h1>How long will you sit?</h1><div class="options three">${[5, 10, 15, 20, 30, 60].map((m) => opt('sitMinutes', m, `${m} min`)).join('')}</div><p class="sub">New to this? Choose five. Short and daily beats long and rare.</p>
      <h2>Your first goal</h2><div class="options three">${[3, 7, 14].map((g) => opt('goal', g, `${g} days`)).join('')}</div><p class="sub">Writing or sitting keeps your streak. If you miss a day, a rest day covers it.</p>`,
  ];
  view.innerHTML = `<div class="ob">${pages[step]}</div><footer class="foot"><button class="btn" data-act="oNext">${step === 2 ? `Commit to ${s().goal} days` : step ? 'Next' : 'Begin'}</button>${step ? '<button class="link" data-act="oBack">Back</button>' : ''}</footer>`;
  paintAll(view);
}
on({
  oSet: async ({ key, val }) => { await setSetting({ [key]: typeof DEFAULTS[key] === 'number' ? +val : val }); onboarding(); $(`[data-key="${key}"][data-val="${val}"]`)?.focus({ preventScroll: true }); },
  oBack: () => { step--; onboarding(); },
  oNext: async () => { if (step < 2) { step++; onboarding(); scrollTo(0, 0); return; } await setSetting({ onboarded: true }); step = 0; go('today'); },
});
