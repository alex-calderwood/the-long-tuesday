# Attribution

The Long Tuesday ("running-story") is a new work, licensed **GPL-3.0-only** (see `LICENSE`). It is built on the ideas of two earlier projects. No code was copied from either; the app was written fresh.

## propper

- **Project:** `alex-calderwood/propper` by Alex Calderwood, a run-and-story prototype.
- **Commit inspected:** `9ef2752` ("Started to get location").
- **License evidence:** the inspected `LICENSE` file is the GNU GPL version 3 text. Its `package.json` separately says `ISC`. This project treats the material as GPL-3.0 and does not infer an "or later" grant.
- **Ideas taken:** story blocks with a cue, a discovery and a failure; Propp-style story functions; distance and time challenges; narration read aloud on a phone; a swipe-style flow.

## Clue Run

- **Project:** Clue Run, an earlier local prototype (Swift) by Eric Bolton.
- **Its own attribution:** `ATTRIBUTION.md` there records that Clue Run adapts propper's story-block model under GPL-3.0-only.
- **Ideas taken:** holding a pace for a stretch earns something; combining two things you found; a timer "practice" mode for when movement cannot be measured; a recap that says what you know so far.

## RiTa

- **Library:** [RiTa](https://rednoise.org/rita) 4.1.0 by Daniel C. Howe, with its companion RiScript 1.2.5, as `language/rita.js`.
- **Licence:** GPL-3.0. The licences of the smaller libraries inside the file are in `language/LICENSES.txt`.
- **Used for:** choosing words from the shared word sets, "a" or "an", and plurals. How the file was made is in `language/README.md`. RiTa itself was not changed.

## Music

- **Track:** "Endless Moons", from the [Free Surreal/Dream Music Pack](https://opengameart.org/content/free-surrealdream-music-pack) by tricksntraps on OpenGameArt.
- **Licence:** CC0 1.0 (public domain), as the page said on 2026-12-25. No credit is asked for; it is given anyway.
- **Changed here:** a 160-second stretch, joined end to start, in one channel, as `ui/music/endless-moons.m4a`.

The music of a Sighting and a scene, `ui/music/quiet-corner.m4a`, was made for this game by `build/60-compose-the-scene-music.mjs`.

## Narration

- **Voices:** "Michael" (`am_michael`) and "Fable" (`bm_fable`) of [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) 1.0 by hexgrad, a speech model. They are made by a computer, and read the words exactly as they are written.
- **Licence:** Apache 2.0. The model is not part of this repository, only the recordings made with it, in `narration/`.
- **Made by:** `npm run narrate`, on our own computer.
- The names of the recordings are made with cyrb53, a public-domain hash by bryc.

## What is new here

The arcs and storylets, the people who come back across them, the rules for when an arc begins, the walk to a place, the moves for lifting, the look of the pages, and the code. It was vibecoded with Claude, as an experiment, by Alex Calderwood and Eric Bolton.
