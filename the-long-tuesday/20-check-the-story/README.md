Read the writing into one story and list every gap (missing writing, people who do not come back, stories that cannot close, dashes), so nothing half-written reaches a player.

Old beats, micro-events and goals without their own sentences do not fail the check yet. Set `REFUSE_OLD` to true in `20-find-the-gaps.js` for the last release of the rewrite, and they do.

## Files

- `10-read-the-writing.js`: Reads the plain-text writing in 10-write-the-story/ into one story object.
- `20-find-the-gaps.js`: Finds every piece of writing that is missing or cannot be played. Pure: works in Node and in the browser.
- `22-find-the-fragment-gaps.js`: Part of the check: the micro-events and their arcs (at least 30, every position told, no arc able to stall, a closure that settles).
- `24-find-the-scene-gaps.js`: Part of the check: storylets in the new format. Sources, lengths, names used before the player can have learned them, arcs that nothing opens or that cannot be finished, things taken that were never given. Also lists what is still in the old format.
- `30-list-the-gaps.js`: npm run check: lists every missing piece of writing and counts what is still to be rewritten. Exits 1 if anything is missing.
- `40-refuse-button-choices.js`: Part of the check: the page may have no button that makes a story choice, none of the play buttons taken out of a walk, no level word, and every `chooseLead` must say it was by a place, a turn or the ranking.
