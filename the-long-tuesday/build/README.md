Turn the repo into plain files a phone can open from a link, and publish them.

## Files

- `10-bundle-the-game.js`: Builds dist/: the page, its scripts and the story, ready to serve as plain files.
- `15-watch-and-serve.js`: npm run dev: the same as serve, and it rebuilds and reloads the page when a file changes.
- `20-serve-it-here.js`: npm run serve: look at dist/ on this computer, at http://localhost:8787. It answers /api/ too, with the same functions Cloudflare runs.
- `25-keep-to-the-streets.mjs`: For the headless walks: paths along the real streets, because a Sighting only comes up before a corner.
- `60-compose-the-scene-music.mjs`: Writes the music of a Sighting and a scene. Only needed when the piece is changed.
- `70-list-the-narration.mjs`: Every passage the recorded voices read, once for each word that can change in it.
- `72-record-the-narration.mjs`: npm run narrate: records what has no recording yet, each arc in one of the two voices, into `narration/`.
- `74-read-it-aloud.py`: The part of it that makes the sound, with Kokoro. Names and words it gets wrong are put right in the list at its top.
- `35-walk-past-headless.mjs`: Sightings with a small story of its own: one is turned toward, one is kept going past and seen once more, two arcs open, a name is in the menu. Builds and serves its own copy.
- `30-walk-it-headless.mjs`: Plays a walk in a headless browser at 390 px with a pretend phone, against a running copy of the game (needs Playwright; see the top of the file).
- `80-answer-addresses.test.js`: The test of the Pages Function behind street addresses (`functions/api/geocode.js`): Photon first, Nominatim when it fails, a day's cache, bad input refused.
- `82-answer-the-map.test.js`: The test of the Pages Function behind the live map (`functions/api/area.js`): only a block of the grid is accepted, at most four tiles are asked for at once, a map with a hole in it is refused, a block is kept 30 days.
- `84-limit-the-lookups.test.js` checks the hourly visitor limits and daily totals for both functions, including how they handle kept answers and protect network addresses.
- `45-walk-the-admin.mjs`: Plays the test walk in one tab and reads `/admin/` in another: states change, a trigger is marked, the map has the path, nothing is written and nothing leaves the site. Screenshots at 390 and 1280 px.
- `40-walk-to-a-destination.mjs`: Walks to a destination and ends there, refuses one that is too far or where you already stand, and carries on saves from when a walk had an end time.
- `50-show-the-screens.mjs`: Pictures of every screen at 390 px and on a laptop, with an address typed into "To" (answered from the saved fixture).

## Record the narration

`npm run narrate` records only what is new or changed, plays nothing, and sends nothing anywhere. It needs a Mac and, once, Python 3.11 and about 1.5 GB:

```bash
V=~/.cache/long-tuesday-voices; python3.11 -m venv $V/venv && $V/venv/bin/pip install kokoro==0.9.4 torch==2.8.0 soundfile
```

```bash
HF_HOME=~/.cache/long-tuesday-voices/models ~/.cache/long-tuesday-voices/venv/bin/python -c "from kokoro import KPipeline; [KPipeline(lang_code=v[0], repo_id='hexgrad/Kokoro-82M').load_voice(v) for v in ('am_michael', 'bm_fable')]"
```

To record a line again, for example after putting a name right in `74-read-it-aloud.py`, delete its files in `narration/` first. `npm run narrate -- --list` says which lines have no recording.

All the sound is in `narration/`, and nothing else is. The game reads with the device's own voice when the folder, or one of its files, is not there, so it can be deleted at any time. Git ignores the folder until `narration/.gitignore` is deleted.
