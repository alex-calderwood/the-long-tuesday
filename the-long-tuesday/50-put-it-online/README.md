Turn the repo into plain files a phone can open from a link, and publish them.

## Files

- `10-bundle-the-game.js`: Builds dist/: the page, its scripts and the story, ready to serve as plain files.
- `20-serve-it-here.js`: npm run serve — look at dist/ on this computer, at http://localhost:8787
- `30-walk-it-headless.mjs`: Plays a walk in a headless browser at 390 px with a pretend phone, against a running copy of the game (needs Playwright; see the top of the file).
