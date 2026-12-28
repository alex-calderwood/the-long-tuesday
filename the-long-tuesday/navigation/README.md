Turn the phone's location into a walk: say where you are, find the real places near you, point in a loose direction, and notice when you get to one.

## Files

- `10-measure-the-ground.js`: Distances, directions and how to say them. Pure maths on {lat, lon} points; no phone, no map.
- `20-read-the-tiles.js`: Reads the map tiles (map) and says where you are. Pure: give it the tile JSON.
- `26-read-the-vector-tiles.js`: Reads the live map, which comes as vector tiles, into the streets and places that 25 cuts, and puts back the points where streets meet.
- `25-cut-the-map.js`: Cuts OpenStreetMap features into tiles: New York's ahead of time, anywhere else in the page from the block of live map it was sent.
- `30-pick-the-targets.js`: The real places near you, by kind, and spots along named roads and trails where the map has few places.
- `32-look-ahead.js`: The place for a Sighting, picked a while before the corner where you would turn to go there, and the loose direction of a walk with no destination.
- `34-follow-the-streets.js`: The streets as a net: the road ahead of you with its corners and side streets, and the way along the streets from one point to another.
- `40-judge-the-leg.js`: How well you moved on the way to a place: the share of your moving time spent at or above the pace.
- `50-say-it-short.js`: What the phone says out loud while you walk: as few words as possible.
- `60-follow-the-walk.js`: The walk to a place, as plain state. Feed it each reading from the phone; it says what changed and what to say.
- `65-pass-the-places.js`: Notices that you have come back to a place where a scene was told, and that you have left it again.
- `66-watch-a-sighting.js`: Whether you turned toward a Sighting, kept going past it, or left it behind.
- `70-move-on.js`: What moves a walk on without a button: walking, or the telling coming to its end.
