Turn the repo into plain files a phone can open from a link, and publish them.

## Files

- `10-bundle-the-game.js`: Builds dist/: the page, its scripts and the story, ready to serve as plain files.
- `20-serve-it-here.js`: npm run serve — look at dist/ on this computer, at http://localhost:8787
- `30-walk-it-headless.mjs`: Plays a walk in a headless browser at 390 px with a pretend phone, against a running copy of the game (needs Playwright; see the top of the file).
- `80-answer-addresses.test.js`: The test of the Pages Function behind street addresses (`functions/api/geocode.js`): Photon first, Nominatim when it fails, a day's cache, bad input refused.
- `90-keep-the-time-picker.mjs`: Release s3g: opens the time field on the run setup, makes the game redraw (a new location reading, the verdict), and checks the field is the same field with focus, so a phone's picker stays open.
- `40-walk-to-a-time.mjs loop`: Release s3i: a 40-minute walk with a time and no destination, on a fake clock over the real tiles: it must end at home inside the time.
- `60-show-the-transitions.mjs`: Release s3c: each of the four ways of moving between screens caught mid-animation as screencast frames, then the screen it lands on, and the reduced-motion case.
- `70-show-the-arcs.mjs`: Release s3d: a practice session where every arrival shows a micro-event under the beat, each arc told in order, and the last screen settling the arcs still open.
- `50-show-three-ways.mjs`: The screens of release s3b at 390 px: three ways in Washington Square, three ways where the search had to widen, and a street address typed into "To" (the game's own /api/geocode answered from the saved fixture).
