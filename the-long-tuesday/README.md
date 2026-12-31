# The Long Tuesday

Tell a surreal story that you earn by running or lifting, in sentences written in advance.

The Long Tuesday is a web page for a phone, and works anywhere OpenStreetMap has streets. You open a link, pick run or lift, and set off for a place you choose, or in a loose direction. On the way the game brings up things happening at real places nearby. Each takes over the screen as a Sighting. Turn toward it and you get the scene when you arrive; keep going and it is gone. Each scene is a storylet, a piece of a small story, or arc, and some storylets open other arcs. `npm run check` says how many there are. No AI writes anything while you play. Some words, such as a color, are picked from lists. There is no sign-in. Your game stays in the phone's local storage; an address you type to run to leaves the phone and, outside New York, so does roughly where you are, to fetch the map.

Why the game is the way it is: [DESIGN.md](DESIGN.md).

## Add writing

Copy a file in `story/` and change its words. Run `npm run check` to see what is still missing. Full steps are in [story/HOW-TO-WRITE.md](story/HOW-TO-WRITE.md).

## How it works

Each part has its own folder. Files inside are numbered in reading order, with gaps left to add one in between; the numbers are not versions. In `story/` they also matter to the game: arcs, storylets, people and the rest are read in that order.

### `story/`: write the story

All the words live here as plain Markdown files: one per person, one per thing you can carry, a folder per arc with one file per storylet, one per goal, move and ending, so writers can add to them without touching code. Every storylet names the real work or event it is drawn from and who made it, with a link.

### `check/`: check the story

Reading those files into one story and listing every gap keeps a half-written storylet from ever reaching a player: every storylet with its parts and its inspiration, everybody who appears back at least once, every arc able to finish, nothing waiting on something that can never happen, and no dashes for the voice to trip on. A person no storylet has yet is listed, not refused.

### `engine/`: tell the story

The engine is the rules of a session: which storylets can come up, what a scene leaves you with (a name, a thing to carry, an arc opened), the ending. An arc that a storylet opens cannot start before it does. The walk itself is logged (places reached, run past, turned back for, standing still, loops), and shapes found in that log, such as going past three things in a row, are conditions a storylet can wait for. It is kept free of any screen so the same story works for running and for lifting and can be tested on its own.

### `navigation/`: find your way

When you run, the choices are made by walking. There are always three to five places to walk to where the map has them, each with a number on the map and in a short list: the next place of your route, places nearby where a storylet waits, and a Sighting you turned toward. A walk starts with one compass that points the way: to your next stop or your destination, or, on a loop with no places, which way to head until you are 100 m from the start and it points back, under what you set out to do. Under it a tilted map of the streets around you, turned the way you face, has a yellow arrow pointing the same way. After a short distance, 60 m at first and then 20 to 40 m after each new thing, the game brings up a Sighting: a storylet at a real place down a side street ahead. It comes up 45 seconds or more before the corner where you would turn, so that there is time to read it, and the wait is longer on a street with few corners. It takes over the whole screen and says where it is, what you can see there, and which street to turn onto. You answer by walking. Turn toward it, and it is added under your destination with its own compass. Keep going, and it is gone for this walk, with the arc it belongs to; an arc you have already been to is seen once more first. Only the distance you walk brings one up, never the time. No button on the screen picks a story (in lifting, where there is nothing to walk to, the game puts forward the storylet it ranks first), and the check refuses a page that has one.

A walk is played by moving, with no button you have to press on the way. It starts as soon as you tap Begin: the opening is told on the same screen that says where to go. A scene stays until you tap Continue or walk about 25 m on. If you walk on, the arrows come up and the scene stays under them until the next one. Nothing on screen goes away because time has passed. A place you turned toward is let go when you are 150 m further from it than the nearest you came. Ending a walk is "End the walk" in the menu. Nothing you fail ends the game.

What you hear is tied to where you are. A Sighting is read aloud when it comes up. Once you have gone past, whatever was left to say about it is dropped, except that a sentence being spoken finishes. At the place, the scene is told whole, even if you walk on; if you stay, or come back, there may be more.

Lifting has no places, so it tells the storylet the game ranks first: you hear its glimpse, then the lines for your move while you do the set, then, once you have said how the set went (a phone cannot see you lift), the scene with any `## if` paragraphs that hold, and after it the "more" when there is one.

### `trip/`: go somewhere

Setting up a run is three steps, each with its buttons at the bottom of the screen: share your location or not; choose the route; and confirm the pace, then Begin. The route is a list of up to ten places, typed or picked on a map, walked in the order shown: a loop that ends where you started (the default, and with no places at all one tap) or one way, with the last place as the destination. Rows are dragged into another order, or Best order puts them in the shortest one. The places before the end are stops: the compass points to the next one, reaching it is said aloud and the walk goes on. No single leg may be longer than 8 km. Without a location the walk is simulated and starts at the first place, and every search goes to the lookup, since there is no telling which city you are in. In New York, a place or street is found offline, in an index made from the map tiles; a street address (a house number and a street) is sent to the game's own `/api/geocode` (a small Cloudflare Pages Function, `functions/api/geocode.js`), which asks the free Photon geocoder, and Nominatim if Photon fails. In the United States outside New York, a house number that neither knows is looked up with the Census Bureau's free geocoder. The words you typed leave the phone, with your position rounded to about 10 km. Outside New York every search goes there, and finds places up to 20 km away. Reaching the destination, or coming back to the start of a loop, ends the story. There is no time to be there by.

### `language/`: vary the words

RiTa, a library for working with words, as one local file. It picks from the shared word sets in `story/05-share-the-words/words.md`.

### `ui/`: show the game

The page opens on a landing picture with only the game's name, then turns the engine's state into plain screens a phone can read, with no copy that explains the game. "Menu" holds what you carry, what has happened and where, where you are headed, and the script: every word of the story you have been shown so far, in order. Reaching a goal and moving on is a wipe, boxes that grow and shrink, blinds or a slide, in the same two tones and with no words, and not at all when the phone asks for reduced motion. It speaks the pre-written lines aloud, asks for location only when you tap "Share my location" (the same tap asks an iPhone for motion access, for the compass), and keeps your game in progress, settings and which openings you have seen. Settings has the music, the voice and the credits. The credits also say what leaves the phone and name the commit the page was built from. The name is one line in `ui/05-name-the-game.js`.

### `backstage/`: look behind the game

A player who does not share a location walks the same way, with a shorter strip: walk on or to a place, stand still, and the speed. To try a walk without going out, `/admin/` opens the real game with a pretend position that you steer from a strip at the bottom. In dev mode, Settings links to it, and has a switch that makes the location of the walk you are on simulated or real without starting again; the public site is in dev mode for now. The same page, for whoever writes the game, shows the storylets and arcs with what each waits on, a map of your path and places, how it all works, how to add a storylet, the writing guide and what to read. It follows the game saved in that browser and writes nothing to it. Arcs and storylets carry colored tags there (`tags: [draft]` in their files). The simulated walker stops at each place and waits for you, and 10x time runs only while it walks. When you open the page with `npm run serve` or `npm run dev`, the writing guide can be edited and saved on it.

### `map/`: map the city

OpenStreetMap data for New York City, cut into about 1,200 small static tiles (about 6 MB, 2 MB compressed), so a walk there needs no live map service. Anywhere else the page asks the game's own `/api/area` (`functions/api/area.js`) for the block of map it is in, about 5 km across; that fetches it from [OpenFreeMap](https://openfreemap.org) (OpenStreetMap data, free, no key), keeps each block for 30 days, and the page cuts it into the same tiles. The map starts loading as soon as your location is known, and is drawn as it comes. If it does not come, the game says so and offers to try again. OpenFreeMap has [terms](https://openfreemap.org/tos/) for whoever runs the site. Map data © OpenStreetMap contributors, ODbL.

The site counts only lookups it has to send outside (`functions/count-lookups.js`). Each visitor can ask for 90 new map blocks and 200 address lookups per hour. Each Cloudflare data center allows about 1,000 new blocks and 3,000 address lookups per day. Kept answers are free. Each block counts once, including all its tiles. Past a limit the site answers 429. If the block you are in has to wait, the game says so, the walk continues, and the game tries again every five minutes.

### `narration/`: hear the story

The recorded voices, Michael and Fable, and nothing else. The game works without this folder, with the device's own voice, and Git ignores it until `narration/.gitignore` is deleted. `npm run narrate` fills it (see [build/README.md](build/README.md)).

### `build/`: put it online

A small build copies the page, its scripts and the story into `dist/`, which is plain files that Cloudflare Pages serves at https://running-story.pages.dev. The live game is built from this repository's `main` and nothing else; https://running-story.pages.dev/version.json names the commit it was built from.

## Commands

- `npm test` runs every test (Node 20 or later, no dependencies).
- `npm run check` lists missing writing and exits 1 if there is any.
- `npm run build` makes `dist/`; it refuses to build a story with gaps.
- `npm run narrate` records the lines that have no recording yet, after the writing has changed.
- `npm run tiles` remakes the map tiles from OpenStreetMap files (see `map/README.md`).
- `npm run dev` does the same as `serve` below, and rebuilds and reloads the page whenever a file changes.
- `npm run serve` shows `dist/` at http://localhost:8787, answers `/api/` with the same functions Cloudflare runs, and saves the writing guide edited at http://localhost:8787/admin/ (from this computer only).

## Licence

GPL-3.0-only. See `LICENSE` and `ATTRIBUTION.md`, which name the two projects whose ideas this builds on and the commits read.
