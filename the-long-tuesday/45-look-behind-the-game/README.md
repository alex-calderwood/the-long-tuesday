Pages for the people who make the game, at `/admin/`. Nothing in the player's game links to them, and they ask not to be indexed.

## Files

- `index.html`: The page at `/admin/`. It opens the real game with `?pretend=1`.
- `10-pretend-a-walker.js`: A position that walks toward a way, away from all of them or stands still, and a clock that can run ten times as fast.
- `20-show-the-strip.js`: In `?pretend=1` only: feeds the pretend position into the same code as the phone's readings, with the controls in a strip at the bottom. The game in this mode is saved under its own key.
