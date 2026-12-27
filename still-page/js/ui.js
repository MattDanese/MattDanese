// Shared state and small DOM helpers.
import { drawEnso } from './enso.js';
import { dayKey, overview, toDate } from './logic.js';
import * as store from './store.js';

export const DEFAULTS = {
  onboarded: false, order: 'journal', method: 'type', writeMinutes: 0, sitMinutes: 10, style: 'breath', interval: 'none', settle: 10,
  goal: 7, countImported: true, theme: 'auto', health: false, seen: [], promptTheme: '', remindAt: '07:00', cue: '', lastBackup: 0,
};
export const state = { entries: [], settings: { ...DEFAULTS }, today: dayKey(), view: null };

export function refresh() {
  state.today = dayKey();
  state.view = overview(state.entries, state.today, state.settings.countImported ? null : (e) => e.source !== 'import');
  noteForReminder();
  return state.view;
}
// A few facts the service worker uses to write the reminder, since it cannot run the app's logic.
let noted = '';
function noteForReminder() {
  const { streak, todayInfo: t } = state.view;
  const glance = { day: state.today, streak: streak.current, journal: t.journal, sit: t.sit, cue: state.settings.cue };
  const now = JSON.stringify(glance);
  if (now === noted) return;
  noted = now;
  store.putKV('glance', glance).catch(() => (noted = ''));
}
export async function setSetting(patch) {
  Object.assign(state.settings, patch);
  await store.putKV('settings', state.settings);
}
export async function saveEntry(e) {
  await store.putEntry(e);
  state.entries = [...state.entries.filter((x) => x.id !== e.id), e];
  refresh();
}
export async function removeEntry(e) {
  await store.deleteEntry(e);
  state.entries = state.entries.filter((x) => x.id !== e.id);
  refresh();
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const plural = (n, one, many = one + 's') => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export function dayName(key, long = false) {
  if (key === state.today && !long) return 'Today';
  const d = toDate(key);
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
}

// ---------- icons (24px line set) ----------
const I = {
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M14.5 5.5L8 12l6.5 6.5',
  next: 'M9.5 5.5L16 12l-6.5 6.5',
  swap: 'M8 4v15M8 19l-3.5-3.5M8 19l3.5-3.5M16 20V5M16 5l-3.5 3.5M16 5l3.5 3.5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  camera: 'M4 8.5h3.5L9 6h6l1.5 2.5H20V19H4zM12 16.5a3 3 0 100-6 3 3 0 000 6z',
  clock: 'M12 20a8 8 0 100-16 8 8 0 000 16zM12 8v4.5l3 1.8',
  spark: 'M12 4c.6 4.6 3 7 8 8-5 1-7.400 3.400-8 8-.6-4.600-3-7-8-8 5-1 7.400-3.400 8-8z',
  today: 'M8.600 19.300A8 8 0 1115 19.400',
  calendar: 'M4.500 6.500h15v13h-15zM4.500 10.500h15M8.500 4v4M15.500 4v4',
  path: 'M6 20c0-5 12-4 12-9s-9-3-9-7',
  settings: 'M4 7.500h9M17 7.500h3M4 16.500h3M11 16.500h9M15 5.500v4M9 14.500v4',
  plus: 'M12 5v14M5 12h14',
  down: 'M7 10l5 5 5-5',
};
export const icon = (name) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[name]}"/></svg>`;

// ---------- ensō canvases ----------
export const ensoTag = (day, info, size, cls = '') =>
  `<canvas class="enso ${cls}" style="width:${size}px;height:${size}px" data-size="${size}" data-day="${day}" data-w="${info?.journal ? 1 : 0}" data-s="${info?.sit ? 1 : 0}" aria-hidden="true"></canvas>`;
export const cssVar = (name, el = document.documentElement) => getComputedStyle(el).getPropertyValue(name).trim();
export function paint(canvas, over = {}) {
  drawEnso(canvas, { seed: canvas.dataset.day, write: +canvas.dataset.w, sit: +canvas.dataset.s, size: +canvas.dataset.size, color: cssVar('--ink', canvas), ghost: cssVar('--ghost', canvas), ...over });
}
export const paintAll = (root = document) => $$('canvas.enso', root).forEach((c) => paint(c));

// A file field laid over its button, so the tap lands on the field itself. iPhones are unreliable
// when a hidden field is opened from code, or sits behind an open sheet.
export const fileButton = (label, attrs, cls) => `<span class="${cls} file-btn">${label}<input type="file" ${attrs} aria-label="${esc(label.replace(/<[^>]*>/g, ''))}"></span>`;

// ---------- actions: any element with data-act ----------
const acts = {};
export const on = (map) => Object.assign(acts, map);
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && acts[el.dataset.act]) Promise.resolve(acts[el.dataset.act](el.dataset, el)).catch(fail);
});
export function fail(err) {
  console.error(err);
  toast(err?.message || 'Something went wrong. Please try again.');
}

// ---------- sheet ----------
const sheet = $('#sheet');
let onSheetClose = null;
export function openSheet(html, onClose = null) {
  onSheetClose = onClose;
  sheet.innerHTML = `<div class="sheet-in">${html}</div>`;
  if (!sheet.open) sheet.showModal();
}
export const closeSheet = () => sheet.open && sheet.close();
sheet.addEventListener('close', () => { const f = onSheetClose; onSheetClose = null; f?.(); });
sheet.addEventListener('click', (e) => e.target === sheet && closeSheet());
on({ closeSheet });

// Asks one question. Resolves with the chosen key, or null when dismissed.
export function ask(title, text, choices) {
  return new Promise((ok) => {
    let picked = null;
    openSheet(`<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}<div class="stack">${choices
      .map(([key, label, cls = '']) => `<button class="btn ${cls}" data-pick="${key}">${esc(label)}</button>`).join('')}</div>`, () => ok(picked));
    $$('[data-pick]', sheet).forEach((b) => b.addEventListener('click', () => { picked = b.dataset.pick; closeSheet(); }));
  });
}

const toastEl = $('#toast'); // kept, because opening a sheet can detach it
let toastTimer;
export function toast(msg) {
  const t = toastEl;
  t.textContent = msg;
  t.classList.add('on');
  // A modal dialog sits in the top layer, so the toast has to go inside it to be visible.
  (sheet.open ? sheet : document.body).append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 3400);
}

export async function shareFile(blob, name, title) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}
