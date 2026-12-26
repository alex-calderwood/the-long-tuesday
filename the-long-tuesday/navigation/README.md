Turn the phone's location into a walk: say where you are, find the real places near you, point in a loose direction, and notice when you get to one.

## Files

- `10-measure-the-ground.js`: Distances, directions and how to say them. Pure maths on {lat, lon} points; no phone, no map.
- `20-read-the-tiles.js`: Reads the map tiles (map) and says where you are. Pure: give it the tile JSON.
- `25-cut-the-map.js`: Cuts OpenStreetMap features into tiles: New York's ahead of time, anywhere else in the page from the block of live map it was sent.
- `30-pick-the-targets.js`: The real places near you, by kind, and spots along named roads and trails where the map has few places.
- `32-look-ahead.js`: The place where a storylet can wait, one ahead of you before one behind, and the loose direction of a walk with no destination.
- `40-judge-the-leg.js`: How well you moved on the way to a place: the share of your moving time spent at or above the pace.
- `50-say-it-short.js`: What the phone says out loud while you walk: as few words as possible.
- `60-follow-the-walk.js`: The walk to a place, as plain state. Feed it each reading from the phone; it says what changed and what to say.
- `65-pass-the-places.js`: Notices that you are running past a place, that it is behind you, and that you have turned back.
- `70-move-on.js`: What moves a walk on without a button: walking, or the telling coming to its end.
