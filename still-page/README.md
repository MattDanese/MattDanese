# Still Page

Write a page, sit in silence, close the circle. A daily journal and meditation app for your phone.

Each day is an ensō, the Zen circle painted in one breath. Writing paints one half and sitting paints the other.

## Use it on your phone

1. Open the app's address in Safari (iPhone) or Chrome (Android).
2. **Share → Add to Home Screen**, then open it from there. Do this before you start writing: on iPhone the installed app keeps its own journal, separate from Safari.

It works offline. There is no account and no server.

## What it does

- **Write**: type freely, or write on paper and photograph the page. Optional timer (3 to 60 minutes), a full-page meter, and *Give me a prompt*, which draws from 500 prompts in 10 themes and does not repeat until you have seen them all.
- **Sit**: 1 to 60 minutes, seven ways of sitting, a synthesized bowl, optional interval bells. Uses clock time, so it stays right if the phone sleeps or the app restarts.
- **Either order**: write then sit, or sit then write. One flows straight into the other.
- **Calendar**: every day's circle, pages, photos and sits. Add or edit past days, add sits tracked by a ring or watch, search your pages.
- **Import old pages**: choose a folder (best for hundreds, iOS 18.4 or later) or a batch of photos, confirm the suggested date on each, stop and resume any time. Settings → Old journals.
- **Path**: ten stages from the Zen ox-herding pictures, totals, weekly minutes, seals.
- **Settings**: daily notification, Apple Health shortcut, night theme, backup and restore.

Why the streaks work the way they do: [docs/gamification.md](docs/gamification.md).

## Known limits of a web app

- **Apple Health**: only native apps can talk to it. The app hands each sit to an iPhone shortcut that you set up once (Settings → Apple Health). It cannot read from Health.
- **Locked phone**: iPhones pause web apps when the screen locks. The app keeps the screen on while you sit (needs iOS 18.4 or later when installed). If you lock it anyway, the time still counts but the closing bell does not ring.
- **Notifications**: these need a sender outside the phone. For testing that is a GitHub Action, see [push/README.md](push/README.md).
- **Data lives on one phone.** Save a backup after adding pages. Settings → Check my pages opens every photo and reports anything missing.

## Code

Plain JavaScript modules. No build step and no dependencies.

| File | Job |
| --- | --- |
| `js/logic.js` | Streaks, rest days, path, seals, intentions, timer. Pure functions |
| `js/prompts.js`, `js/practice.js` | The words: prompts, ways of sitting, teachings |
| `js/session.js` | The write, sit and celebrate flow |
| `js/views.js` | Today, Calendar, Path, Settings, first run |
| `js/importer.js` | Bulk import of old journal photos |
| `js/store.js`, `js/zip.js` | IndexedDB, photos, backup files |
| `js/enso.js`, `js/audio.js` | The brush and the bell |

```bash
cd still-page && python3 -m http.server 8000   # http://localhost:8000
node --test tests/*.test.js
```

After changing files, bump the cache version in `sw.js`. Fonts: Shippori Mincho and Zen Kaku Gothic New (SIL Open Font License).
