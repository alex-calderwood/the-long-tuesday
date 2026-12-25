# How to write

You do not need a programmer. Copy a file, change its words, run `npm run check`. Everything a player reads or hears is in this folder.

In two lines: a small story is a folder in `30-follow-the-stories/` with one file per beat, and each beat names who is in it (`with:`) and where it happens (`lives_at:`). People live in `20-meet-the-people/`, and the check makes sure every one of them comes back.

## The shape

A session is a run or a workout of 20 to 30 minutes, made of rounds. Each round the player is offered the next beat of up to three small stories (stories they have started come first), walks or lifts toward one, and gets that beat at the level they earned: success, slip or fail. A story closes at its last beat. People turn up in more than one story, so the player meets them again, and they remember. A player should close two or three stories in one session.

## The files

Every file is Markdown with an optional block at the top between `---` lines (`key: value`) and sections that start with `## name`. Write plain sentences. A blank line starts a new paragraph. A section that is a list of `- ` lines is a list. No em dashes or en dashes (the check refuses them), and nothing a voice would stumble on: the phone reads every word aloud.

### A person: `20-meet-the-people/NN-name.md` and `NN-name.svg`

```
---
id: teo              (short, lower case, used in "with:")
name: Teo            (shown in "What I have", next to the icon)
appears_most: true   (only on one person: the check makes them appear in more beats than anyone)
---
```

The cat has `appears_most`. Nobody is introduced. A person is in a beat when the beat says `with: [teo]`; the writing does the rest. The check refuses a person who is in fewer than two beats, or in only one story.

### A small story: a folder in `30-follow-the-stories/`

```
30-follow-the-stories/20-the-count/
  story.md          id and name of the story
  story.svg         its icon
  1-two-hundred-and-ten.md
  2-a-monthly-pass.md
  3-the-accountant.md
  4-two-hundred-and-twelve.md
```

Beats play in file order (1, 2, 3...). A beat's name for other files is the story id and its number: `census/2`. Three to five beats a story.

### A beat: `1-something.md`

```
---
with: [ines, cat]          (who is in it; ids from 20-meet-the-people; can be empty)
lives_at: [square, green]  (the kinds of real place it happens at)
after: [aisle/3]           (optional: beats that must have happened first, in any story)
closes: true               (only on the last beat of the story)
---
## promise    A few words saying what going there does, shown on the way and spoken. The promise, never the meaning.
## lead       One or two sentences, before the player goes. Shown on the choice, spoken when picked.
## lines      Three or more short lines, as "- " items, spoken on the way.
## success    What happens when they held the pace, or the group did well.
## slip       What happens when it went so-so. The story still moves on.
## fail       What happens when it went badly. The story still moves on, worse and funnier.
## recap      One short line, for "So far" and for "What I have" next to each person in it.
## if mayor/1 Optional, any number: a paragraph added at the end when that condition holds (any condition below).
```

Every level moves the story on: there is no dead end at fail. Use `## if story/n` to let a person remember something that happened in another story, without making the player do it first. Use `after:` only when the beat makes no sense without the earlier one (it holds the beat back until then).

`lives_at` decides which real place a beat waits at: when you walk, each of the three ways you see is a real nearby place, and the beat whose `lives_at` matches that kind of place is the one you find there. Use these kinds: green (parks and gardens), water, transit (subway stations), faith (churches, mosques, synagogues), books (libraries), civic (town halls, courthouses, post offices, fire stations), food (cafes), square (plazas and squares), art (museums, theaters, artworks), corner (any street corner). Give one to three.

### Icons: `.svg` beside the `.md`

Same file name as the person (`20-teo.svg`), or `story.svg` in a story's folder. Copy an existing icon and change the drawing. House style: viewBox `0 0 64 64`, strokes 4 wide with round ends, drawn in `currentColor`, a soft fill by giving the shape `class="soft"`, bold shapes that read at thumb size. The check refuses a missing icon, and an icon with scripts, event handlers, pictures, styles or links to anywhere else. Icons always sit next to a name, never alone.

### A move: `40-choose-moves/NN-name.md`

```
---
id: overhead-press
name: Overhead press
seconds: 40
do: 6 slow presses with a pause at the top.
---
## swap     The knee-friendly version.
## lines    Three or more lines, spoken during the set, between the beat's own lines.
```

When lifting, each beat gets a move, taken in turn from this folder, the same one every time. Prefer harder moves for fewer reps.

### An ending: `50-end-the-story/NN-name.md`

```
---
id: home
name: Home
closed: [mayor]      (optional: stories that must have closed)
min_closed: 2        (optional: how many stories closed)
min_avg: 1.3         (optional: average level over all beats played)
---
## ending
```

### A goal: `35-set-goals/NN-name.md`

```
---
id: corner-light
kind: corner            (a kind of place, from the list above) ...
thing: umbrella         (... or a thing's id. Give exactly one of the two)
short: the corner       (a few words for the running list)
---
## line
Round the corner, someone is waiting for the light.
```

Every walk opens with one goal, said aloud and shown on the walking screen. The game picks, from the goals that point at one of the three ways it is showing, one it has not used yet. Keep the line to one or two short sentences, coy, never explaining. It counts as met when you arrive at what it points at: the place where that thing waits (`thing`) or any place of that kind (`kind`). It counts as dropped when you arrive somewhere else, or end the story on the way. The running list (met and dropped, with the `short` words) shows on the walking screen and in What I have. Write at least 12. The check refuses a goal with no line, no `short`, no target, both targets, an unknown thing, or an unknown kind.

### A micro-event: `37-chain-the-fragments/NN-arc-name/N-name.md` and `N-name.svg`

A micro-event is a short fragment, two or three sentences, that plays under a beat when you arrive. Fragments chain into arcs of four steps (opening, development, turn, closure), and every arrival moves one arc one step, so each arc is told over a walk and every arc that opens is closed. Each arc is a folder with an `arc.md` (`id` and `name`) and its fragments. [MICRO-EVENTS.md](MICRO-EVENTS.md) has the whole format and one worked example. Same voice as the beats: coy, implied, never explaining, and the recurring cast. The oddity comes from `research/ODD-BITS.md`; the words are your own.

## The three rules, in words

**What a level is.** In run mode you hold a pace for a stretch, or walk to a real place at pace. Held for more than 85% of it is success, half or more is slip, less than half is fail. In workout mode every player taps success, slip or fail, and the group's level is the most common tap. If two levels tie, the lower one wins.

**What is offered.** The next beat of each story whose `after` beats are done. Started stories first, furthest along first, then new ones, which rotate each round. Three at most.

**Which ending is told.** Endings are tried in file order, so put the most specific first. The first ending whose conditions all hold is told. A beat scores 2 for success, 1 for slip and 0 for fail, and `min_avg` is the average over the beats played. The last ending must have no conditions: it is the fallback, and it is what you get for stopping early.

## Storylets: needs and sets

Every beat is a storylet. Two optional lines in its front matter decide when it can come up and what it leaves behind:

```
needs: [met ines, visited water, not cat-out]
sets: [cat-out]
```

A storylet comes up only when everything in `needs` holds. The conditions, in words:

- `aisle/2` or `played aisle/2`: that beat was played. `aisle/2 at fail`: played, and went badly.
- `closed census`: that story is finished.
- `met ines`: she was in a beat already. `visited water`: a beat happened at a kind of place.
- `round >= 4`, `minutes >= 20`: how far into the walk.
- `goals met >= 2`, `goals dropped >= 3`: how the walk's goals went.
- `cat-out`: a flag some storylet `sets`. `not ...` turns any of these around.
- `noticed always-water`: a shape the walk made by itself. The patterns: `water-twice`, `always-water`, `dropped-three`, `late-twice`, `cat-after-slip`, and `ines-twice` (any person but the cat, met at two kinds of place). Once one storylet waits on a pattern, the check asks for one per pattern.

A story whose story.md says `kind: loose` holds storylets that each play once, on their own, whenever their needs hold, with no order and no ending: the cat's are in 05-the-cat-at-large, the pattern payoffs in 07-what-the-walk-noticed. The game offers the story you are furthest into first, then whatever fits this moment most closely (more conditions met, a pattern noticed), and always one new story. Someone who was just in the last beat waits a round.

## Adding a story

Make a folder in `30-follow-the-stories/` with a number that puts it where you want it, a `story.md` with an id and a name, a `story.svg`, and three to five beat files. Mark the last one `closes: true`. Run `npm run check`: it lists what is missing, who does not come back enough, any beat that can never be reached, and any dash.
