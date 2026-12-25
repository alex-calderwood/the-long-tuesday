Turn the phone's location into a walk: say where you are, offer three real places in three directions, and notice when you get to one.

## Files

- `10-measure-the-ground.js`: Distances, directions and how to say them. Pure maths on {lat, lon} points; no phone, no map.
- `20-read-the-tiles.js`: Reads the map tiles (60-map-the-city) and says where you are. Pure: give it the tile JSON.
- `30-pick-the-targets.js`: Which three real places to offer, and which next beat waits at each. The direction you walk is the choice.
- `40-judge-the-leg.js`: How well you moved on the way to a place: the share of your moving time spent at or above the pace.
- `50-say-it-short.js`: What the phone says out loud while you walk: as few words as possible.
- `60-follow-the-walk.js`: The walk to a place, as plain state. Feed it each reading from the phone; it says what changed and what to say.
