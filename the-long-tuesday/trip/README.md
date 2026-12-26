Get the player to a place by a time they choose. Spend the spare time on detours, and say so plainly when it runs out.

This is the design, written before the code and updated with what the build measured. Numbers marked "chosen" are settings in `30-budget-the-time.js`. The others were measured on the tiles in `map/tiles` (1,235 tiles, 132,967 street points, 171,637 street pieces).

## 1. Finding the destination offline (A1)

At build time, `build` reads every tile once and writes `map/search.json`. It holds every street name with the tiles it runs through (11,338 names) and every named place with its kind and position (11,412 places). That comes to 0.96 MB, or 0.25 MB compressed, which Cloudflare does on its own. The phone fetches it only when the player taps the destination field. The index comes from the tiles already in the repo; nothing calls overpass-api.de.

Street addresses are the one exception (release s3b). The index holds names only, never house numbers, so "490 Riverside Drive" found nothing. That is the lookup City Edit solved, with the Photon geocoder (photon.komoot.io: OpenStreetMap data, free, no key). Since release s3f the phone does not call Photon itself: Photon answers a browser on another origin with a 403 and no CORS header (found 2026-12-20, when "490 Riverside Drive" found nothing on a real phone). The page asks its own site, `/api/geocode` (`functions/api/geocode.js`, a Cloudflare Pages Function), which asks Photon from the server with a User-Agent that names the game, falls back to Nominatim, and keeps each answer a day. When the text starts with a house number, or the index finds nothing, the page asks for it (after 400 ms without typing); the function adds a fixed box around the five boroughs and a fixed city centre. In New York, what leaves the phone is the typed text and nothing else: not the player's position, no id, no key. Elsewhere the position goes too, rounded to about 10 km, and a house number in the United States may also be looked up with the Census Bureau's geocoder. Hits outside a tile the game has (New Jersey across the river) are dropped, the same address is shown once, and "490 Riv" is completed by asking Photon for the street from "Riv" and then again with the number, as City Edit does. If the service does not answer in 5 s, the list is the offline one, and when nothing offline matches either, the screen says "The address service did not answer. Try the street name." rather than "Nothing by that name." The code is `12-look-up-the-address.js`; its test uses answers in the form the service gives them, in `12-look-up-the-address.fixture.json` (the point for 490 Riverside Drive was set by hand), so no test touches the network.

The player types. Words are matched against place names and street names, ignoring case, punctuation and "St"/"Street", "Ave"/"Avenue", "W"/"West". Results come nearest first, at most five. "Bleecker & Macdougal" (or "and", or "at") matches both street names and looks only in the tiles where both run, loading those few tiles and reading their corners (51,857 corners in all). For a street alone, the game takes the point on that street nearest to you. The search code is pure and lives in `10-find-the-destination.js`. It is tested on the real index.

## 2. Street distance, never straight-line (A3)

The brief suggests a grid formula. I measured one on 1,996 pairs of Manhattan corners, 296 of them diagonal to the grid. The test compared it with shortest paths over the tiles' own streets.

- Grid distance at 29 degrees falls short in 448 pairs. The worst is 1.74 times short, crossing Central Park at 97th Street.
- Raising it to 1.3 × grid + 200 m still falls short in 2 pairs, and it overshoots the typical walk by 42%. That would throw away nearly a third of every player's time.
- Across water no formula works. Cooper Square to Williamsburg is 2.6 km in a straight line and 8.9 km by street, over the Williamsburg Bridge.

So the game uses the streets themselves. When a walk with a destination starts, it loads the tiles in the box around you, the destination and the whole area the walk could reach (point 4), at most 160 tiles. It joins their street pieces into a network and works out once how far every street point is from the destination, walking only along streets. At the start of each round it does the same from where you stand, over the nine tiles already loaded, because filtering the pool needs `street(here, X)` for every candidate place, not only the three it offers. It then does the same from each way it offers, for the readings in between. After that, street distance from anywhere to the destination or to a way on offer is a single lookup. A position is placed on the nearest street piece, not the nearest street corner, and the search starts from both ends of that piece, so a spot mid-block is measured from where it really is (from the corner it over-counted by up to half a block each way). Getting from your exact spot onto that street counts as 1.41 times the straight line.

Speed, measured in headless Chromium with the CPU slowed 4 times (CDP `Emulation.setCPUThrottlingRate`): the largest box, for an 8.4 km trip from Washington Square to 110th Street, has 144 tiles (114 of them hold streets) and 13,894 street points. The network takes 50 ms to build, and the pass from the destination takes 8 ms. That is under the 200 ms limit, so the work is not split. The pass over nine tiles each round is smaller still.

Tile seams. The cutter clips street pieces at tile edges, and each tile rounds to its own corner, so the two halves of a street can miss each other by about a meter. Street points within 2 m of each other on a seam are joined, which merges 500 points across the city. Two tests guard this. A walk across a seam on a plain stretch of street must come out under 1.5 times the straight line. They use Broadway, East 23rd Street and East 105th Street, the three Manhattan streets with an end on a seam that the next tile lacks; all three come out at the straight line, joined or not. The other test covers the 2,000 Manhattan corner pairs: network distance over grid distance at 29 degrees has a median of 0.976 and a 95th percentile of 1.063, so a broken seam is not stretching walks.

Why this never comes out short: the tiles hold only named streets of these types: primary, secondary, tertiary, residential, unclassified, living and pedestrian streets, and their links. There are no motorways, footpaths, park paths or plazas. Any real walk is the same length as a path through the network or shorter. Cutting the box out of the city can only make paths longer. If you end up somewhere the network doesn't cover, the fallback is 1.3 × 1.41 × straight line + 200 m. That never fell short in the 1,996 pairs; at its closest it was 1.14 times the street distance. The game also reloads the box around you.

This errs long, which is safe. Footways aren't in the tiles, the Brooklyn Bridge promenade among them, and neither are paths through parks. A walk that would use them is estimated longer than it is, and the player arrives early.

The test runs its own Dijkstra over the whole city's network, written separately in the test file. On Manhattan pairs, diagonal ones included, the game's estimate (and the fallback) must never be below it.

That this runs in the game, not only in the test, is the one place I go past the brief. A formula can't see rivers, the park or rail yards, and on those it would make players late.

## 3. Time left into a distance budget

The pace is measured from this walk: the street distance of each leg, from where the leg's choice appeared to where arrival was noticed, divided by the clock time from then to arrival. Arrival is noticed up to 30 m short of the place, so measuring to the place itself would make short legs look up to 45% faster; the first generous walk showed it, arriving with only 70 s to spare. Lights, crossings and wrong turns are all included. Because it is measured in the game's own estimate of meters, any steady bias in the estimate cancels out.

- Before anything is measured, the pace is 80% of the pace setting (chosen; it matches how timed goals already allow time). Brisk walk 1.4 m/s becomes 1.12 m/s.
- After that, the measured pace (whole walk, or the last leg of 90 s or more if that was slower) is measured to where you were when the place counted as reached, not to the place itself, which overstated the pace by up to 45% on short legs. The leg under way counts too once it is a minute old, by the most ground gained toward any way, so slowing down shows before the next place. This pace is blended in, weighted by T / (T + 5 min), where T is the measured seconds. The blend is done on seconds per meter. At 5 minutes measured it counts half; at 20 minutes, 80%.
- Each stop costs the spoken length of the longest text waiting there (2.5 words a second) plus 20 s to read and move on. Once the walk has stops of its own, it uses their average if that is longer. One measured stop counts at most 5 minutes (chosen), so a phone put away on the found screen doesn't make every later stop look long.
- Safety margin (chosen): the larger of 3 minutes and 10% of the time left.

## 4. Which ways are offered (A2)

Let `left` be the seconds to the arrive-by time, `v` the pace, `D` the destination and `here` where you are.

- Spare time: `slack = left − margin − street(here, D) / v`.
- A place X costs `cost(X) = (street(here, X) + street(X, D) − street(here, D)) / v + stop(X)` of that spare time. That is the detour plus the stop.
- X is possible only if `cost(X) ≤ slack`. That is an ellipse along the streets, with here and the destination as its foci, and it narrows as the slack shrinks.
- One leg may use at most half the slack (chosen): `cost(X) ≤ 0.5 × slack`. The slack then lasts several legs, and as it shrinks only places close to the line toward the destination stay inside, so the ways bend toward it without a separate rule.
- The places come from `pickTargets` run on the filtered pool (it widens its radius inside that pool, up to 3 km, as it does everywhere). The 60-degree rule stays for places, so fewer than three ways can show; the time budget wins over "three ways" here, because a way that makes you late is not offered. When fewer than three places fit, the destination itself is added as a way. It is exempt from the 60-degree rule, since walking past a place on the way there is still on time. When no place fits, the destination is the only way. Reaching it plays the ending.

## 5. Re-planning (A3)

Every round re-picks from your real position with the pace measured so far. A slower walker has less slack, so the ellipse is tighter; a faster one has more.

Between rounds, each reading checks the ways on screen. A way is taken away only if it has been over its limit by 30 s or more at two readings at least 10 s apart (chosen). Once taken away, it does not come back this round. If that leaves no place on screen, the destination appears. The minutes to spare on screen are rounded to whole minutes.

## Loops (release s3i)

A run may end where it started. Nothing new is planned for it: a loop is the plan above with the destination where you stand. Two things make one:

- a time and no destination. The setup says "A loop that brings you back by 5:40, in 40 minutes." and the game takes your position when you tap Begin as the destination, named "home";
- a destination too close for the time asked, including the place you are standing (under 50 m). That used to say "You are there." and stop. It is now a loop that ends at that place.

Under 10 minutes there is not room to go out and back, and the setup says so ("That is too little time for a loop.").

How deep a petal goes. With home as the destination, the spare time is `time left − margin − street(here, home) / pace`. A place is offered if its detour (out to it and back toward home, plus the stop) costs no more than half of that. The first round offers three ways in three directions: three petals. Each arrival spends part of the spare time and moves you away from home, which shrinks the spare time faster, so the places that still fit crowd toward home and fewer of them fit. When none fit, the only way is home, said once ("Straight to home."), and reaching it ends the story. The depth is therefore not a number in the code: it is however many choices the time allows, a few for 20 minutes and more for 80. The test walks loops of 20, 40, 80 and 150 minutes on a ring of places and checks that each ends at home inside its time, that longer loops are deeper, and that the last round offers no more places than the first. The browser walk (`40-walk-to-a-time.mjs loop`) plays 40 minutes on the real tiles: 10 choices, home at 34:15 with 5:45 to spare, 28 m from the start.

While you stand at home, home is never one of the ways, and the walk does not end because you are at the destination: a loop ends there only once the way home is the only way left. If no place fits at all at the start, the usual three ways are offered, and the usual rules (falling behind goes straight home) apply from there.

## 6. Falling behind (A4)

The starting pace is the same at setup and during the walk: 80% of the pace setting.

During the walk, if `street(here, D) / v` (with no margin) is more than `left` by 30 s or more, at two readings at least 10 s apart (the same hysteresis as the ways), the game takes away every way but the destination. It then says "Straight to Union Square. 4 minutes late." It speaks again only if the lateness grows by 3 minutes or more, and at most every 2 minutes. The screen always says "you are 4 minutes late" in place of the time to spare. Lateness is never silent. Once a walk has gone straight there, it stays that way for the round, whatever later readings say. A later round goes back to places only if the slack has recovered past the margin plus one stop, so the walk never flips back and forth.

At setup, if going direct at the setting's pace plus the margin can't make the time, the setup screen says "Can't make 6:30. Straight there: 6:41." The Begin button then starts a direct walk: one way, the destination, and the ending on arrival.

## 7. The story (A5)

There are as many legs as the slack allows; nothing else limits it. Arriving at the destination ends the story the same way "End the walk" does. That happens on reaching it as a way, or, when it is not one of the ways, after a minute within arrival distance of it (passing through doesn't count): the current goal is dropped, the ending plays, and the recap and goals are on the ending screen, with "You got here at 6:27, 3 minutes early." A timed goal is set only if its clock ends before the arrive-by time minus the margin. If the stories run out before the time does, the destination becomes the only way.

## 8. The screen and the saved game (A6)

There are two tones and the same type. The run setup gains two fields: "To" (search, up to five results) and "By" (a time). The verdict is one line: "It is 18 minutes straight there, with 22 to spare." On the walking screen, one line under where you are reads "To Union Square by 6:30, with 12 minutes to spare." or "you are 4 minutes late". The arrive-by time and the destination ({name, lat, lon}) are kept in a new `trip` key inside the saved session, along with the pace measurements and the stop times. Nothing is sent anywhere. A save from 9c48d36 has no `trip` and plays as today; `upgradeSave` already keeps unknown keys. Without a destination, the code paths are the ones running today. A test compares picks and screens with and without the new code.

## 9. Edge cases

- The arrive-by time means its next occurrence, so 00:30 typed at 23:40 means 50 minutes from now. If that is more than 3 hours away (chosen), which covers any time earlier than now, the setup says "Pick a time in the next 3 hours."
- A destination outside the tiles can't be found, because the search covers only the tiles. A destination more than 8 km away in a straight line (chosen) gets "Too far to walk." That includes Staten Island from anywhere but Staten Island. If the box's network doesn't reach a destination, its distance falls back to the formula above. The run setup keeps working without a destination.
- A destination closer than one leg is fine. With slack, the ways go around and come back. Within 50 m, the setup says "You are there."
- Without a GPS fix, the setup says "Waiting for your location." Begin is already disabled until location is on. Without a fix, results are listed by name.
- With a destination but no time, the setup says "By when?" and Begin waits. A time with no destination is ignored.
- On resuming a saved walk more than 30 minutes past its arrive-by time, the trip is dropped and the walk plays as today. On any resume, the leg or stop under way when the page closed is not measured.
- Begin starts a trip only with a verdict worked out for that destination and time, and only if the time is still within the 3-hour window at the moment of the tap. A restored destination waits for a new verdict. When the choice changes quickly, a newer verdict always wins over an older one that finishes later.
- A timed goal kept across a reload or round is let go if its clock now ends after the arrive-by time minus the margin.

## Files

- `10-find-the-destination.js`: Search the index for a place, a street or two cross streets.
- `12-look-up-the-address.js`: Street addresses from Photon, and the destination list that joins them to the offline matches.
- `20-measure-the-streets.js`: Join tile streets into a network; place a position on its nearest street piece; distance from there to every street point; the fallback.
- `30-budget-the-time.js`: Pace, stops, margin, slack, cost, and the late check. Pure numbers.
- `40-bend-the-route.js`: Filter the pool, then today's `pickTargets`, then the destination way.
- `50-keep-the-trip.js`: The trip as plain state: setup verdict, per-reading checks with hysteresis, legs and stops measured, saving.
- `60-say-the-time.js`: The few words: the time to spare, how late, the setup verdict.
- `70-play-as-today.test.js`: With no destination, the same picks and screens as 9c48d36, whose code is taken from git, and a 9c48d36 save still loads.

The page's side is `ui/75-route-the-trip.js`, which fetches the index and the tiles. The simulated walks are in `build/40-walk-to-a-time.mjs`.
