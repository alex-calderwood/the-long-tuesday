Show the story on a phone as plain screens, read it aloud, ask for the location, and keep only the game in progress.

## Files

- `05-name-the-game.js`: The game's name, in one line. The landing page, the page title and the header all use it.
- `10-look-brutal.css`: Brutalist and two-tone: black and electric yellow, nothing else. Big heavy type, thick lines.
- `12-draw-the-parts.css`: The look of the shared parts below, used by the game and by `/admin/`.
- `20-speak-aloud.js`: Read the pre-written text aloud with the browser's own voice, a sentence at a time, so what is about a place can be dropped when it is behind you. Nothing is sent anywhere.
- `30-feel-the-pace.js`: Run mode: the pace you are asked to hold, and asking for the phone's location and speed.
- `40-keep-the-session.js`: The only thing kept on the phone is your game in progress and your settings. Nothing is sent anywhere.
- `45-draw-the-landing.js`: The picture on the opening screen: a runner on a road toward a lone door.
- `48-draw-the-parts.js`: The shared parts: the direction dial, the sign for each kind of place, the card for a place, how near it is, steps done, tags.
- `49-draw-the-places.js`: The screen with every place in reach: a map, a list, and filters by name and kind.
- `57-move-the-places-map.js`: Dragging, zooming and tapping that map.
- `50-draw-the-screens.js`: Every screen is a plain function from the game's current state to HTML text, with no copy that explains the game.
- `70-load-the-map.js`: Fetches map tiles, once each, and keeps them: New York's from this site's own files, anywhere else in blocks from `/api/area`.
- `75-route-the-trip.js`: Get there on time, the page's side: fetches the destination search index and the tiles around a trip, and keeps the street distances to the destination.
- `55-move-between-screens.js`: Moving between screens when a goal is reached: a wipe, boxes that grow and shrink, blinds, a slide. Two tones, no words, under a second; skipped when the phone asks for reduced motion (the styles are in `10-look-brutal.css`).
- `40-a-live-save.fixture.json`: Games saved by the live build before the menu (7b85f6e), for the test that they still play.
- `60-start-the-game.js`: Wires the screens to the story engine. All the writing comes from story.json, built from story.

## Location, and why it said "refused"

The game asks for location only from a tap on "Use my location". Nothing asks on page load or when you pick "My phone's location".

On iOS, Safari answers "denied" within a few milliseconds, with no question shown, when location is switched off for the browser (Settings > Privacy & Security > Location Services > Safari Websites, or Chrome for Chrome on iPhone) or a refusal is remembered for the site. In that state `navigator.permissions.query` still says "prompt", so it cannot be trusted. The earlier build showed all of that as "Location was refused". Now an answer under 400 ms (or a permission already "denied") is "blocked" and the game says where to turn location on; a slow "no" is "declined" (the player saw the question). Unavailable, timeout, insecure page and no-geolocation each have their own words.
