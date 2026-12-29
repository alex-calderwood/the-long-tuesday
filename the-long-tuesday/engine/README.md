Keep the rules of one play-through (rounds, which storylets are on offer, what each leaves you with, ending) apart from any screen, so they can be tested alone.

## Files

- `05-a-tiny-story.fixture.js`: Three small stories and three people, just big enough to test the engine. Not real writing.
- `05-a-tiny-hub.fixture.js`: Three small arcs, one of which opens the other two. For the tests and the headless walk.
- `05-read-a-condition.js`: Reads a condition as a writer wrote it.
- `06-sift-the-log.js`: The shapes a walk can make, each with a name and a plain sentence, found in the log.
- `08-log-the-walk.js`: The log of the walk itself: places reached, gone past, turned back for, returned to; standing still, loops, speeding up, and how many meters.
- `09-know-the-names.js`: Whether a text says somebody's name, and what to call them before it is learned.
- `10-judge-the-group.js`: How a group of players becomes one level, and how shared dumbbells are passed round.
- `20-judge-the-hold.js`: How much of the time you held the pace, as a level.
- `30-play-the-session.js`: The session (a choice is refused unless it says it was made by going to a place, by turning, or, where there is nothing to walk to, by the engine's own ranking; never by a button): the next storylet of each arc on offer, arcs finishing, people carrying over.
- `32-keep-the-places.js`: What was seen or played at which place, and whether there is more to tell there.
- `41-split-the-sentences.js`: Cuts a text into sentences, never inside a quotation, and finds the ones that hold talk.
- `43-lay-out-the-script.js`: Turns a told paragraph into the parts of the script: actions, speakers and what they say.
- `44-choose-the-words.js`: Puts a word where a storylet says `$color`: one from a shared set, or what is true now. Uses RiTa.
- `76-pick-the-opening.js`: Why the player set out: one of the openings that fit the destination, and the arcs that come with it.
- `78-pick-a-sighting.js`: When something new is seen, and what: the distance to the next Sighting, which storylet goes first, and what is gone once you keep going.
- `79-keep-places-waiting.js`: The places near you where a storylet waits, their numbers, and reaching one.
- `77-open-the-arcs.js`: Each arc's state (not open, open, in progress, finished), who opened it and its next storylets.
- `80-keep-the-goals.js`: The goal of each walk, and the goal's own sentence for how it went.
- `85-explain-a-storylet.js`: Why a storylet can or cannot come up right now: each condition, whether it holds, and whether it is a trigger.
- `50-pick-the-ending.js`: Which ending? A rule the writers can read.
- `60-time-the-narration.js`: When each pre-written line is spoken during a set or a stretch.
- `70-fill-the-menu.js`: What the menu holds: what you carry, what has happened, where you are headed, the script.
