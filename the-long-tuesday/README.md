# The Long Tuesday

Tell a surreal story that you earn by running or lifting, with every word written in advance.

The Long Tuesday is a web page for a phone. You open a link, pick run or lift, and see three real places nearby (or lift). Something is happening at each. Run past and you get a glimpse of it; go there and you get the scene. Each scene is a storylet, a piece of a small story, or arc, and some storylets open other arcs. `npm run check` says how many there are. Nothing is invented at play time: no AI and no sign-in. Your game stays in the phone's local storage; only a street address you type to run to leaves the phone.

## Add writing

Copy a file in `10-write-the-story/` and change its words. Run `npm run check` to see what is still missing. Full steps are in [10-write-the-story/HOW-TO-WRITE.md](10-write-the-story/HOW-TO-WRITE.md).

## How it works

### 10 Write the story

All the words live here as plain Markdown files: one per person, one per thing you can carry, a folder per arc with one file per storylet, one per goal, move and ending, so writers can add to them without touching code. Every storylet names the real work or event it is drawn from and who made it, with a link. The writing is being moved to this format; beats and short fragments (micro-events) in the old one play until they are rewritten, and the check counts them.

### 20 Check the story

Reading those files into one story and listing every gap keeps a half-written beat from ever reaching a player: every beat at every level, every person back at least once in another story (the cat most), every story able to close, nothing waiting on something that can never happen, no dashes for the voice to trip on, and every arc of micro-events able to be told start to finish and closed from anywhere.

### 30 Tell the story

The engine is the rules of a session: which storylets can come up, what a scene leaves you with (a name, a thing to carry, an arc opened), the ending. An arc that a storylet opens cannot start before it does. The walk itself is logged (places reached, run past, turned back for, standing still, loops), and shapes found in that log, such as running past three places in a row, are conditions a storylet can wait for. The old fragments still move one step at each arrival. It is kept free of any screen so the same story works for running and for lifting and can be tested on its own.

### 35 Find your way

When you run, the choices are made by walking: the phone's location says where you are, at least three real places nearby are offered as arrows with live distances (the search widens, step by step to 3 km, until there are three), and the beat waiting at the place you reach first is the one you play. A story choice is made only by going to a place or by turning; no button on the screen picks a story (in lifting, where there is nothing to walk to, the game puts forward the beat it ranks first), and the check refuses a page that has one.

A walk is played by moving, with no button to press on the way. The opening is told and the three ways come up once you have walked about 15 m or the telling is over. A scene stays while you stand there, and the next ways come when you walk about 25 m on, or 20 s after the voice has finished (with the voice off, after a reading time worked out from the word count). Walk away from all three places for about 60 m and new ones are picked. Ending a walk is "End the walk" in the menu. A phone cannot see you lift, so after a set each player says what happened. Nothing you fail ends the game.

What you hear is tied to where you are. Within about 60 m of a place you are running past, you get its glimpse, once. When it is 25 m behind you, whatever was left to say about it is dropped, except that a sentence being spoken finishes. Turn around and it is still there, for as long as you are within about 300 m. At the place, the scene is told whole, even if you run on; if you stay, or come back, there may be more.

### 37 Get there on time

Before a run you can set a place in New York and a time to be there by. A place or street is found offline, in an index made from the map tiles; a street address (a house number and a street) is sent to the game's own `/api/geocode` (a small Cloudflare Pages Function, `functions/api/geocode.js`), which asks the free Photon geocoder, and Nominatim if Photon fails. Only the words you typed leave the phone. Street distances come from the tiles' own street network, never the straight line. Each round offers only places you can visit and still arrive on time, at the pace this walk has measured. While there is time to spare, the ways wander; as it runs out, they bend toward the destination, which becomes the last way. Reaching it ends the story. If you fall behind, the game says so in a few words and sends you straight there. Without a destination the game plays exactly as before.

### 40 Show the game

The page opens on a landing picture with only the game's name, then turns the engine's state into plain screens a phone can read, with no copy that explains the game. "Menu" holds what you carry, what has happened and where, where you are headed, and the script: every line of talk so far. People go by what you can see of them until you learn their name. Reaching a goal and moving on is a wipe, boxes that grow and shrink, blinds or a slide, in the same two tones and with no words, and not at all when the phone asks for reduced motion. It speaks the pre-written lines aloud, asks for location only when you tap "Use my location", and keeps only your game in progress. The small "i" names the commit the page was built from. The name is one line in `40-show-the-game/05-name-the-game.js`.

### 45 Look behind the game

To try a walk without going out, `/admin/` opens the real game with a pretend position that you steer from a strip at the bottom. It is linked from nowhere in the player's game.

### 60 Map the city

OpenStreetMap data for New York City, cut into about 1,200 small static tiles (about 6 MB, 2 MB compressed), so there is no live map service, no key and no rate limit. Outside New York the game says so. Map data © OpenStreetMap contributors, ODbL.

### 50 Put it online

A small build copies the page, its scripts and the story into `dist/`, which is plain files that Cloudflare Pages serves at https://running-story.pages.dev. The live game is built from this repository's `main` and nothing else; https://running-story.pages.dev/version.json names the commit it was built from.

## Commands

- `npm test` runs every test (Node 20 or later, no dependencies).
- `npm run check` lists missing writing and exits 1 if there is any.
- `npm run build` makes `dist/`; it refuses to build a story with gaps.
- `npm run tiles` remakes the map tiles from OpenStreetMap files (see `60-map-the-city/README.md`).
- `npm run serve` shows `dist/` at http://localhost:8787.

## Licence

GPL-3.0-only. See `LICENSE` and `ATTRIBUTION.md`, which name the two projects whose ideas this builds on and the commits read.
