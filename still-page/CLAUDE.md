# Still Page: rules for changes

This copy is the owner's personal journal and holds years of real pages. It stays in use for good, even if a
public App Store version is built later.

## Never lose a page
- The journal exists only on the owner's phone (IndexedDB `still-page`, version 1: `entries`, `photos`, `kv`). There is no server copy.
- Do not rename the database or its stores, and do not delete or rewrite records in an update. If the layout must change, add a migration that keeps every record, and test it on a large journal first.
- The data is tied to the address `mattdanese.github.io`. Moving or renaming the site, the repository or the GitHub account can cut the phone off from its journal. Before any such move: full backup, restore at the new address, check the counts.
- Do not advise removing the app from the Home Screen or clearing website data. Either can erase the journal.
- Old backups (JSON v1, ZIP v2) must always restore. Restoring adds what is missing and never changes existing pages.
- Before shipping a change to storage, import or backup: fill the live version with 400+ pages, update to the new one, and compare every record.
- This repository is public. Never commit journal photos, text or backups.

## A public App Store version
- Build it as a separate app with its own code folder, storage and address. Do not convert this one.
- Its way in for existing journals is the backup file, so keep that format documented and stable.

## Releasing
- The owner asked for finished, tested changes to be merged to `main` and put live without asking each time. Ask first about anything that could affect saved pages or cost money.
- Bump `CACHE` in `sw.js` when files change, then check that the live files match.
- Tests: `node --test tests/*.test.js`
