Pages for the people who make the game, at `/admin/`. In dev mode the game's Settings link to them. They ask not to be indexed.

## Files

- `index.html`: The page at `/admin/`: a button back to the game, the simulated walk, how far it is to the next Sighting, then the map, the arcs with their storylets, how it works, how to add a storylet and what to read. It follows the game saved in this browser and changes nothing in it.
- `10-pretend-a-walker.js`: A position that keeps to the streets: it walks to a place and stops there, walks away from all of them or stands still, and a clock that can run ten times as fast.
- `20-show-the-strip.js`: In `?pretend=1` only: feeds the pretend position into the same code as the phone's readings, with the controls in a strip at the bottom. The game in this mode is saved under its own key.
- `15-look-plain.css`: The page's own look: the game's black and yellow, white to read on, and a color for each tag.
- `30-read-the-game.js`: Which saved game is newer, and what the page shows of it: arcs, storylets and their conditions, places and path.
- `35-say-how-it-works.js`: The narrative architecture in plain words, with every list and number read from the code.
- `40-draw-the-admin.js`: Those as HTML, and the reading list.
- `45-edit-the-guide.js`: The writing guide, `story/HOW-TO-WRITE.md`, in a text box. With `npm run serve`, Save writes the file. On the public site it can only be read.
- `50-draw-the-map.js`: The map as SVG, from the game's own street tiles.
- `60-start-the-admin.js`: Puts it on the page and keeps it in step with the saved game.
