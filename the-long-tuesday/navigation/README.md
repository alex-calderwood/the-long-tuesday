Turn the phone's location into a walk: say where you are, offer three real places in three directions, and notice when you get to one.

## Files

- `10-measure-the-ground.js`: Distances, directions and how to say them. Pure maths on {lat, lon} points; no phone, no map.
- `20-read-the-tiles.js`: Reads the map tiles (map) and says where you are. Pure: give it the tile JSON.
- `25-cut-the-map.js`: Cuts OpenStreetMap features into tiles: New York's ahead of time, anywhere else in the page from the block of live map it was sent.
- `30-pick-the-targets.js`: Which three real places to offer, and which next storylet waits at each. The direction you walk is the choice. Always at least three: it looks within 700 m, then 1,000, 1,400, 2,000 and 3,000 m, stopping at the first radius with three places that suit their storylets; if none has, at the first with three of any kind. Past 3 km nothing more is offered. A storylet that already waits somewhere near keeps its place.
- `35-list-the-places.js`: Every named place within reach, up to 300: named places first, then street corners, then (outside New York) spots along named roads and trails.
- `40-judge-the-leg.js`: How well you moved on the way to a place: the share of your moving time spent at or above the pace.
- `50-say-it-short.js`: What the phone says out loud while you walk: as few words as possible.
- `60-follow-the-walk.js`: The walk to a place, as plain state. Feed it each reading from the phone; it says what changed and what to say.
- `65-pass-the-places.js`: Notices that you are running past a place, that it is behind you, and that you have turned back.
- `70-move-on.js`: What moves a walk on without a button: walking, or the telling coming to its end.
