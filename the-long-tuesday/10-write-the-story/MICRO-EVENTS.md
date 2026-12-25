# Micro-events

This is the old format. Micro-events play until each is rewritten as a storylet or dropped; write nothing new in it. The format to write in is in [HOW-TO-WRITE.md](HOW-TO-WRITE.md).

A micro-event is a short authored fragment, two or three sentences, set in the player's own streets and written to be chained. Each belongs to an arc and to one of its four positions. Every arrival plays one beat from the small stories as before, and then moves exactly one arc one step, so the micro-event for that step plays under the beat. A walk opens arcs where the player goes, tells each one in order, and closes it.

The words are original. The odd bits they come from (real events and books, each checked against a source) are in `research/ODD-BITS.md`; a micro-event takes the oddity and none of the wording, and no borrowed names.

## Where the files go

```
37-chain-the-fragments/
  30-the-canister/        one folder per arc
    arc.md                id and name
    1-wall.md             one file per micro-event
    1-wall.svg            its drawing, two-tone, same house style as the other icons
    ...
```

`arc.md`:

```
---
id: canister
name: The canister
---
```

A micro-event file:

```
---
id: canister-ope-wall    (unique; it is the arc id, the first three letters of the position, and a word)
at: opening              (opening, development, turn or closure)
fits: [civic, corner]    (kinds of place it suits: green water transit faith books civic food square art corner)
with: [clerk]            (who is in it, from 20-meet-the-people; optional)
arcs: [canister, other]  (optional: the arcs it can serve; by default the arc whose folder it is in)
needs: [visited transit] (optional: any condition from "Storylets: needs and sets" in HOW-TO-WRITE.md)
after: [canister-ope-wall] (optional: a micro-event of the same arc, earlier, that must have played)
gives: [tube]            (optional: a thing the arc carries from here on)
takes: [tube]            (optional: a thing the arc must already carry)
sets: [cat-posted]       (optional: a flag the game raises; beats and micro-events can wait for it)
settles: yes             (closures only, see below)
---

## text

The words, plain sentences. A blank line starts a new paragraph.
```

## What each field does

`at` is the position. An arc is told in the order opening, development, turn, closure, one micro-event per step. `fits` is the kind of place it suits: when a walk arrives at a place of that kind, a micro-event that fits is played in preference; one that does not fit still plays when nothing fits, so an arc never waits on a place. `needs`, `after` and `takes` are the preconditions, on earlier events and on state. `gives` and `sets` are the effects: `gives` is carried by the arc, so a later step can `take` it; `sets` raises a flag for the rest of the session. `with` puts the recurring cast in. The icon is the drawing beside it, and the check refuses a micro-event without one.

`settles: yes` marks a closure that reads well after any earlier steps. When a session ends with an arc still open, that closure is told on the last screen, so no arc is left hanging.

## How an arrival picks

1. If fewer than two arcs are open and some arc not yet begun has an opening that fits this kind of place, that arc opens.
2. Otherwise the open arc nearest closure takes its next step.
3. Within a step, a micro-event whose `needs`, `after` and `takes` hold, and that fits the place, wins. If none fits, any that holds plays.
4. If nothing at all can play, the arrival has no micro-event (it only happens once every arc is told).

A walk that never goes by transit never opens an arc whose opening needs transit. A walk by water opens the arc whose only opening fits water.

## What it reuses

`holds()` in `30-tell-the-story/30-play-the-session.js` and the condition grammar in `05-read-a-condition.js`, so `needs` reads like a beat's `needs`. The sifted patterns in `06-sift-the-log.js`, so a micro-event can wait on `noticed water-twice`. The place log that `80-keep-the-goals.js` reads, so a micro-event is chosen by the same record of where the walk went. The selector itself is `30-tell-the-story/76-chain-the-arcs.js`.

## A worked example: the canister

Four steps, and a second opening and a second turn so that where the walk goes changes how it is told. The words are the files in `37-chain-the-fragments/30-the-canister/`.

| step | file | fits | with | strings |
| --- | --- | --- | --- | --- |
| opening | 1-wall | civic, corner | the Clerk | gives tube |
| opening | 2-stair | transit, square | Wendell | gives tube |
| development | 3-delivery | civic, transit, books | the Clerk | none |
| turn | 4-purr | civic, food, corner | the cat | none |
| turn | 5-ride | transit | Wendell | needs visited transit, takes tube |
| closure | 6-arrival | corner, green, square | the cat | settles, sets cat-posted |

A walk that arrives at a civic place first opens it with the knock in the wall. Arriving at a station opens it with the brass lid. Either way the arc carries a `tube`, so the next steps are the same: the cylinder comes out of the wall (development), then the purring (turn, or the voice in the tiled wall if the walk has been by transit), then the cat turning up at the corner (closure). If the session ends after the second step, the last screen tells the same closure, because it is marked `settles`.

## What the check tells you

`npm run check` lists what is missing, by file: fewer than 30 micro-events; no text; no icon, or an icon that is not a plain drawing; a position that is not one of the four; a place kind that does not exist; somebody in `with` who is not in the cast; a `needs` that is not a condition; an `after` that is not an earlier micro-event of the same arc; a `takes` nothing earlier gives; an em or en dash; an arc with no micro-event at one of the four positions, or whose every micro-event at a position has strings (so the arc could stall); an arc with no closure that says `settles: yes` and has no strings.
