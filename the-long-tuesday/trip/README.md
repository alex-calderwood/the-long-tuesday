Take the player to a place they choose. There is no time to be there by: the game asked for one until 2026-12-26, and planned detours around it. That code is in the git history.

## 1. Finding the destination offline (A1)

At build time, `build` reads every tile once and writes `map/search.json`. It holds every street name with the tiles it runs through (11,338 names) and every named place with its kind and position (11,412 places). That comes to 0.96 MB, or 0.25 MB compressed, which Cloudflare does on its own. The phone fetches it only when the player taps the destination field. The index comes from the tiles already in the repo; nothing calls overpass-api.de.

Street addresses are the one exception (release s3b). The index holds names only, never house numbers, so "490 Riverside Drive" found nothing. That is the lookup City Edit solved, with the Photon geocoder (photon.komoot.io: OpenStreetMap data, free, no key). Since release s3f the phone does not call Photon itself: Photon answers a browser on another origin with a 403 and no CORS header (found 2026-12-20, when "490 Riverside Drive" found nothing on a real phone). The page asks its own site, `/api/geocode` (`functions/api/geocode.js`, a Cloudflare Pages Function), which asks Photon from the server with a User-Agent that names the game, falls back to Nominatim, and keeps each answer a day. When the text starts with a house number, or the index finds nothing, the page asks for it (after 400 ms without typing); the function adds a fixed box around the five boroughs and a fixed city centre. What leaves the phone is the typed text and the player's position rounded to about 10 km: no id, no key. A house number in the United States may also be looked up with the Census Bureau's geocoder. Hits outside a tile the game has (New Jersey across the river) are dropped, the same address is shown once, and "490 Riv" is completed by asking Photon for the street from "Riv" and then again with the number, as City Edit does. If the service does not answer in 5 s, the list is the offline one, and when nothing offline matches either, the screen says "Address search is not available right now." rather than "No results." The code is `12-look-up-the-address.js`; its test uses answers in the form the service gives them, in `12-look-up-the-address.fixture.json` (the point for 490 Riverside Drive was set by hand), so no test touches the network.

The player types. Words are matched against place names and street names, ignoring case, punctuation and "St"/"Street", "Ave"/"Avenue", "W"/"West". Results come nearest first, at most five. "Bleecker & Macdougal" (or "and", or "at") matches both street names and looks only in the tiles where both run, loading those few tiles and reading their corners (51,857 corners in all). For a street alone, the game takes the point on that street nearest to you. The search code is pure and lives in `10-find-the-destination.js`. It is tested on the real index.

## 2. On the walk

The destination is on the screen from the start, and stays there. Sightings come up as on any walk (`engine/78-pick-a-sighting.js`), but never at a place within 80 m of it.

Arriving at the destination ends the story. The destination is kept in `trip` in the saved session.

## 3. Edge cases

- A leg of more than 8 km in a straight line, or under 50 m, cannot be walked, and the route page says which leg. The length of the whole route has no limit.
- Without a location yet, Begin waits for the first reading and then starts by itself.
- A save with a time in it keeps its destination and loses the time. A saved loop, which had a time and no destination, carries on with no destination. A destination saved before there were routes is one place in a loop.

## 4. Routes

Up to ten places, as a loop back to the start or one way. The trip of a walk is `{ dest, stops, reached }`; a loop's `dest` is its start, marked `home`, and is not offered until every stop is behind the player and they have been 100 m from it (`away`). Best order is exact (Held-Karp) over straight-line distances, with the start fixed, and one way the destination too.

## Files

- `10-find-the-destination.js`: Search the index for a place, a street or two cross streets.
- `12-look-up-the-address.js`: Street addresses from Photon, and the destination list that joins them to the offline matches.
- `40-keep-the-destination.js`: The next place as one of the ways on the screen, reaching a stop, whether a leg can be walked, and what a save keeps.
- `50-lay-out-the-route.js`: The route chosen before a walk: its legs, its limits, its trip and its best order.
- `60-suggest-from-past-routes.js`: Routes to suggest from the places of earlier walks on this phone, and their ranking.

The page's side is `ui/75-find-a-destination.js`, which fetches the index. The simulated walk is `build/40-walk-to-a-destination.mjs`.
