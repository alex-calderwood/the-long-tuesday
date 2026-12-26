Turn the repo into plain files a phone can open from a link, and publish them.

## Files

- `10-bundle-the-game.js`: Builds dist/: the page, its scripts and the story, ready to serve as plain files.
- `20-serve-it-here.js`: npm run serve: look at dist/ on this computer, at http://localhost:8787. It answers /api/ too, with the same functions Cloudflare runs.
- `25-check-the-icon.mjs`: For the headless walks: the info icon covers no text, button or framed part, at two phone sizes and three scroll positions.
- `35-walk-past-headless.mjs`: Runs past a place and back with a small story of its own: a glimpse, silence, the scene, two arcs opened, a name in the menu. Builds and serves its own copy.
- `30-walk-it-headless.mjs`: Plays a walk in a headless browser at 390 px with a pretend phone, against a running copy of the game (needs Playwright; see the top of the file).
- `80-answer-addresses.test.js`: The test of the Pages Function behind street addresses (`functions/api/geocode.js`): Photon first, Nominatim when it fails, a day's cache, bad input refused.
- `82-answer-the-map.test.js`: The test of the Pages Function behind the live map (`functions/api/area.js`): only a block of the grid is accepted, the second server when the first fails, a block kept 30 days.
- `45-walk-the-admin.mjs`: Plays the test walk in one tab and reads `/admin/` in another: states change, a trigger is marked, the map has the path, nothing is written and nothing leaves the site. Screenshots at 390 and 1280 px.
- `90-keep-the-time-picker.mjs`: Release s3g: opens the time field on the run setup, makes the game redraw (a new location reading, the verdict), and checks the field is the same field with focus, so a phone's picker stays open.
- `40-walk-to-a-time.mjs loop`: Release s3i: a 40-minute walk with a time and no destination, on a fake clock over the real tiles: it must end at home inside the time.
- `50-show-three-ways.mjs`: The screens of release s3b at 390 px: three ways in Washington Square, three ways where the search had to widen, and a street address typed into "To" (the game's own /api/geocode answered from the saved fixture).
