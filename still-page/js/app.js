import { rescueDraft, resumeSit, sessionOpen, setLeave } from './session.js';
import * as store from './store.js';
import { DEFAULTS, fail, refresh, state } from './ui.js';
import { applyTheme, render } from './views.js';

async function start() {
  try {
    await store.open();
    state.entries = await store.allEntries();
    state.backedUp = new Set(await store.getKV('backedUp'));
    state.settings = { ...DEFAULTS, ...(await store.getKV('settings')) };
  } catch (err) {
    console.error(err);
    document.getElementById('view').innerHTML = '<h1>Still Page cannot open its storage</h1><p>Your browser is blocking it. Turn off private browsing, or add the app to your Home Screen, and open it again.</p>';
    return;
  }
  refresh();
  applyTheme();
  setLeave(render);
  if (!resumeSit()) await rescueDraft().catch(fail);
  render();
}

// The app can stay open in the background overnight.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !state.view || sessionOpen()) return;
  const was = state.today;
  refresh();
  if (state.today === was) return;
  await rescueDraft().catch(fail);
  render();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => state.view && applyTheme());

start();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
