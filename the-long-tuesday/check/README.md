Read the writing into one story and list every gap (missing writing, people who do not come back, stories that cannot close, dashes), so nothing half-written reaches a player.

## Files

- `10-read-the-writing.js`: Reads the plain-text writing in story/ into one story object.
- `20-find-the-gaps.js`: Finds every piece of writing that is missing or cannot be played. Pure: works in Node and in the browser.
- `22-find-the-opening-gaps.js`: Part of the check: the openings. Every destination fits one, and so does a walk with none.
- `24-find-the-scene-gaps.js`: Part of the check: every storylet. Inspirations, lengths, names used before the player can have learned them, arcs that nothing opens or that cannot be finished, things taken that were never given.
- `26-find-the-word-gaps.js`: Part of the check: the shared word sets, and every `$word` in the writing.
- `30-list-the-gaps.js`: npm run check: lists every missing piece of writing, the shapes of a walk no storylet waits on and the people no storylet has yet. Exits 1 if anything is missing.
- `40-refuse-button-choices.js`: Part of the check: the page may have no button that makes a story choice, none of the play buttons taken out of a walk, no level word, and every `chooseLead` must say it was by a place, a turn or the ranking.
