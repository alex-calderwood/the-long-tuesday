Turn the repo into plain files a phone can open from a link, and publish them.

## Files

- `10-bundle-the-game.js`: Builds dist/: the page, its scripts and the story, ready to serve as plain files.
- `15-watch-and-serve.js`: npm run dev: the same as serve, and it rebuilds and reloads the page when a file changes.
- `20-serve-it-here.js`: npm run serve: look at dist/ on this computer, at http://localhost:8787. It answers /api/ too, with the same functions Cloudflare runs.
- `25-keep-to-the-streets.mjs`: For the headless walks: paths along the real streets, because a Sighting only comes up before a corner.
- `60-compose-the-scene-music.mjs`: Writes the music of a Sighting and a scene. Only needed when the piece is changed.
- `35-walk-past-headless.mjs`: Sightings with a small story of its own: one is turned toward, one is kept going past and seen once more, two arcs open, a name is in the menu. Builds and serves its own copy.
- `30-walk-it-headless.mjs`: Plays a walk in a headless browser at 390 px with a pretend phone, against a running copy of the game (needs Playwright; see the top of the file).
- `80-answer-addresses.test.js`: The test of the Pages Function behind street addresses (`functions/api/geocode.js`): Photon first, Nominatim when it fails, a day's cache, bad input refused.
- `82-answer-the-map.test.js`: The test of the Pages Function behind the live map (`functions/api/area.js`): only a block of the grid is accepted, the second server when the first fails, a block kept 30 days.
- `45-walk-the-admin.mjs`: Plays the test walk in one tab and reads `/admin/` in another: states change, a trigger is marked, the map has the path, nothing is written and nothing leaves the site. Screenshots at 390 and 1280 px.
- `40-walk-to-a-destination.mjs`: Walks to a destination and ends there, refuses one that is too far or where you already stand, and carries on saves from when a walk had an end time.
- `50-show-the-screens.mjs`: Pictures of every screen at 390 px and on a laptop, with an address typed into "To" (answered from the saved fixture).
