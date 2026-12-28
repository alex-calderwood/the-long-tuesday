# How to write

You do not need a programmer. Copy a file, change its words, run `npm run check`. Everything a player reads or hears is in this folder.

The story is made of storylets. A storylet is one file: one thing that is happening at one real place, such as a subway station or a park. Storylets that belong together sit in one folder, which is an arc, and are told in file order.

## What the player gets

A walk starts with an opening, which says where the player is going and why. The screen shows their destination. If they chose none, it shows what they set out to do and which way to head. After a short distance, and a while before a corner, the game brings up a storylet at a real place close by, down the side street. This is a Sighting.

- The Sighting takes over the whole screen, with a large drawing, where it is, and your glimpse, which is also read aloud. Under it: "Turn right on Elm Street to go there, or keep going." The player answers by walking.
- If they turn toward it, the title (the promise) is on their walking screen until they get there. For the first storylet of an arc this is the arc's hook, if it has one.
- When they arrive, they hear the scene. If they stay, or come back later, they hear "more".
- If they keep going, the storylet is gone for this walk, and so is its arc. An arc they have already been to is seen once more first, and the arc of the opening always comes back.

Only going there counts. A glimpse does not move the arc on, teach a name, or hand anything over.

## How a walk begins

An opening is a file in `10-open-the-story/`. This is part of one, `20-the-ticket.md`:

```
---
id: ticket
name: A train ticket
goes_to: [transit]
opens: [thetrain]
goal: See if the train comes
tags: [postmodern-openers]
inspiration: The Switchman
by: Juan José Arreola
read_more: https://en.wikipedia.org/wiki/The_Switchman
drawn_from: A stranger wants a train to a town called T.
---

## opening

It is Tuesday $daytime. You have a train ticket.

The train stops at $destination. You are going there to see if it comes.

## with no destination

The ticket does not say where the train stops. You are going out to find the station.

## unfinished

The train did not come while you were out. The ticket has no date on it. You can try again any Tuesday.
```

- `goes_to` is the kinds of place the destination can be, the same words as in `lives_at`. `any` is every destination, also a street address, whose kind the game does not know. Of the openings that fit, the game picks one at random, and one that names the kind counts twice.
- `$destination` is the name of the place the player picked. It works only here, under `## opening`.
- `## with no destination` is told when the player picked none. Leave it out, and the opening is only for walks with a destination.
- `opens` names the arcs that belong to this opening. Only a walk that began with it can have them. The first storylet comes up after the first 60 m of the walk, and so does an arc that those storylets open in turn.
- `goal` is what the player sets out to do, in a few words that begin with a verb. It is the headline on the first screen of a walk with no destination, and it is in the menu until the arc is finished.
- The last storylet of the arc and an ending of its own have to answer the goal: it is reached, or it turns out not to matter, or it is made up for. `npm run check` asks for that ending.
- `## unfinished` is told before the ending when the walk ends sooner than the arc. Say what became of the goal, kindly, in two to four sentences.

Say where the player is going, why, and one thing they can see or hold. Six openings share a cast: the people in one arc turn up in the others, and they all stand in the same long line (`103-the-line`). There an `## if opening ticket` paragraph says hello to the player who set out with a ticket.

## A storylet

This is a whole one, `1-last-thursday.md`:

```
---
with: [teo]
lives_at: [transit]
drawn_from: Langley Collyer of Harlem kept years of newspapers in bundles, and went out to collect things other people had thrown away. This storylet takes the collecting and gives it a list.
---

## promise

A man in a green apron is digging through a recycling bin

## glimpse

By some subway stairs, a man in a green apron is taking newspapers out of a recycling bin. He folds each one like a shirt.

## scene

You are at the top of the subway stairs, next to a recycling bin. A man in a green apron has one arm in it, up to the shoulder. He pulls out a newspaper, reads the date, and crosses off a line on the back of a receipt.

A woman on her way out of the station offers him the paper she has just finished. He looks at the date.

[teo] "Got it," he says. "Do you have last Thursday?"

She does not have last Thursday. He ties his papers up with string and carries them off down the block, with his chin on top.

## if fail

The coffee cups from the bin are stacked on the curb, one inside the other. A minute later he comes back and puts them in again.

## recap

A man in a green apron took old newspapers out of the recycling and checked the dates against a list.
```

The lines at the top, between the `---` lines:

| Line | What it does |
| --- | --- |
| `with` | Who is there: ids from `20-meet-the-people/`. |
| `lives_at` | One to three kinds of place it can happen at: green (parks), water, transit (subway stations), faith, books (libraries), civic (post offices, fire stations, courts), food (cafes and shops), square, art (museums, theaters), corner. |
| `needs` | Optional. What has to be true first. See Conditions. |
| `tags` | Optional. Words of your own for sorting the writing, like `tags: [draft, funny]`. Each tag gets its own color on the admin page, which can list one tag at a time. Players never see them. |
| `opens` | Optional. Arcs that can start once this storylet has been played. They cannot start before. |
| `names` | Optional. People whose name the player learns in this scene. The scene has to say the name. |
| `gives`, `takes` | Optional. Things the player carries away or hands over: ids from `25-carry-the-things/`. A storylet that takes something waits until the player has it. |
| `sets` | Optional. A word of your own that another storylet can wait for. |
| `closes: true` | Only on the last storylet of the arc. |
| `drawn_from` | A sentence or two: what in the arc's inspiration this comes from. |
| `inspiration`, `by`, `read_more` | Optional. Only when this storylet is drawn from something other than the inspiration of its arc. |

The parts below it:

| Part | What it is | Length |
| --- | --- | --- |
| `## promise` | The title, on the walking screen once the player has turned toward it. See The glimpse and the title. | as long as it needs to be |
| `## glimpse` | The Sighting: what you can see from about a block away. It is the first thing the player reads, and what they decide by. | up to 40 words |
| `## scene` | What is there when you go to it. Start with where the player is. | 40 to 110 words |
| `## more` | Optional. What happens next, for somebody who stays or comes back. | |
| `## if ...` | Optional, any number. A paragraph added to the end of the scene when a condition holds. | |
| `## recap` | One sentence of what happened, for the player's list. | |

A blank line starts a new paragraph. The phone reads every word aloud, so write nothing it would trip over. The check refuses long dashes. A line you change is read by the phone's own voice until `npm run narrate` has recorded it again.

Read it aloud before you keep it. It is heard as often as it is read.

- Do not start one sentence after another with the same words ("You hear the kitchen clock. You hear the refrigerator."), and do not put three or four very short sentences in a row. Join them, with "and", "so", "when" or "which", until it sounds like somebody telling it: "Inside, the kitchen clock is ticking and the refrigerator hums."
- Repeat only when the repeating is the point: a woman counting buses, a list somebody reads out, a cat that answers every question by yawning.

## The glimpse and the title

The glimpse fills the screen before the player has read anything else about it. The title comes once they have turned toward it. They have not read the scene, and they may never have met anybody in it. Write both for somebody who knows nothing.

- Say who or what it is, with something you can see: "a man in a green apron", "an old man with wings". Never start with "he", "she", "they" or "it" for somebody the player has not met.
- Write "a door" the first time, not "the door" or "that door".
- Leave out "too", "again", "still" and "back" when they point at something the player has not seen.
- Write only what the player could see or hear from down the street. They cannot see what somebody wants, where they have been, what is written in a letter or who it is for. Write the thing that would lead them to it, such as muddy boot prints, and let the scene tell the rest.
- Do not say which street or which side it is on. The game says that above your words.
- Use whole sentences that say who is doing what, and why it looks that way. "He is looking at every face" makes no sense by itself. "He is looking closely at everyone's face as they walk by, trying to find the person the letter is for" does. The strange part can stay strange, but nobody should have to guess what a sentence means. Use more words when it needs them.
- Give them something to decide by. The glimpse shows that something is going on. The scene says what.
- Say what is happening, plainly and in full. If the title only makes sense after the scene, rewrite it.
- Do this in every storylet of an arc, not only the first. Days can pass between two walks.

| Instead of | Write | Why |
| --- | --- | --- |
| There is a paw under that door | A big black paw is reaching out from under a green door | Which door? |
| Two men are tasting the evidence | Two men are eating small squares of meat at a card table | Evidence of what? |
| He is taking directions from a pigeon | A man is taking directions from a pigeon in a shoebox | Who is he? |
| A messenger in muddy boots is looking for somebody who left home today | A trail of muddy boot prints goes from one person to the next | How would they know who the messenger wants? |
| A cat is being delivered through a pipe | A pipe on the front of a building is coughing and meowing | The cat is still inside it |
| Everyone in the square is looking up | Thirty people are looking up at a sky full of stars | At what? |

A goose is in line for the bus is a good title. The thing that happens can be as odd as you like, but the sentence has to be clear. Do not leave something out, or hint at it, to make it seem strange.

The same goes for scenes, goals, endings and the lines said while lifting. A scene can use what an earlier storylet of its arc has shown, because the player has to have been there. Everything else gets introduced.

`npm run check` points out titles that start with a word like "that" or "he", or that say "looking for" or "trying to". It is only advice and never stops a build.

## An arc

An arc is a folder in `30-follow-the-stories/`. The number in front puts it in order.

```
30-follow-the-stories/11-his-brothers-papers/
  story.md      what the arc is, and why
  story.svg     its icon
  1-last-thursday.md
  1-last-thursday.svg
  2-the-hand-in-the-wall.md
  ...
```

`story.md` has the lines at the top, a description, and three notes for whoever edits it next. Players never see the description or the notes. The admin page shows the description before the storylets.

```
---
id: papers
name: Two brothers and their newspapers
tone: kind, with some comedy about furniture
tags: [slop]
inspiration: Collyer brothers
by: Wikipedia
read_more: https://en.wikipedia.org/wiki/Collyer_brothers
begins: at its place
---

## description

What happens in the arc, in a few plain sentences.

## hook

A man in a green apron is collecting old newspapers

## why it is here

## what the player should feel

## goals for the writing
```

`inspiration`, `by` and `read_more` name the one work or event the arc is drawn from, who made it, and the https address of the page you read. They count for every storylet in the arc.

### How an arc begins

The hook is the title the arc has on the walking screen, once the player has turned toward its first storylet. Leave `## hook` out and the title of the first storylet is used, which is often enough. Write it by the same rules as a title.

`begins` says where the arc can first be seen:

- `at its place` (or no line at all): when the player is near a place of the kind the first storylet lives at, such as water or a library.
- `anywhere`: at any place that is close. Use this when the first scene works on any street.

The game picks the distance between one Sighting and the next. The admin page shows it, and how it is picked. The later storylets of an arc wait 100 m for their own kind of place, and then take any, except that one with only `green` or `water` always waits for it. If a scene would sound wrong on a street corner, say so in `lives_at` by leaving `corner` out, and do not make the scene lean on the place.

An arc has two storylets or more. One storylet can open other arcs, like the hub of a wheel: `opens: [mailbox, boat]`. The game then offers the next part of the arc the player is in beside the ones that have just opened.

An arc whose `story.md` says `kind: loose` has no order and no last storylet. Each one plays by itself, once, when what it needs is true.

## Words that change

Some words can differ from walk to walk. Write the name of a word set with a dollar sign:

```
A woman is out for a walk with a turtle on a $color ribbon
```

The sets are in `05-share-the-words/words.md`, one to a line. Every storylet can use every set. To add one, add a line:

```
color := [red | green | blue | yellow | purple]
```

- A set keeps its word for the whole arc in one walk, so the ribbon has the same color in the scene and in the recap.
- `$movement` is standing, walking, jogging or running, whichever the player is doing at that moment. `$daytime` is morning, afternoon, evening or night, by the clock.
- `$fruit.art()` puts "a" or "an" in front. `$color.cap()` starts with a capital. `$fruit.pluralize()` makes it more than one.
- Use them in the opening, a title, a hook, a glimpse, a scene, "more", an `## if` paragraph, a recap or an ending. They do not work in goals, moves, names or things.
- Read the sentence with every word of the set. It has to be right with all of them.

RiTa, by Daniel C. Howe, does the choosing. The check finds a set that does not exist.

## Who is speaking

The file says who speaks every line, so that nobody who edits it has to guess. Players do not see the marks. The speaker goes in square brackets right before the first quotation of a paragraph:

```
[teo] "Got it," he says. "Do you have last Thursday?"

A phone rings. [a customer] "Is that you?" she says.
```

Use the id of somebody in `20-meet-the-people`, or plain words for anybody else: `[a customer]`, `[the radio]`, `[a sign]`. A mark covers the other quotations in its paragraph. If a second person speaks in the same paragraph, they get their own mark. Nobody sees or hears the marks. Use the id even before the player knows the name: the script says "A man in a green apron" until then. The check finds a quotation with no speaker.

## People, and learning their names

`20-meet-the-people/20-teo.md`, with `20-teo.svg` beside it:

```
---
id: teo
name: Teo
seen_as: a man in a green apron
---
```

Nobody has a name until the player hears it or reads it. Until then use what you can see, and put it in `seen_as`. The storylet where the name is learned says `names: [teo]`. After that, later storylets of the same arc can use it, and so can an arc that this storylet opens. Anywhere else, add `needs: [named teo]`. The promise and the glimpse of the storylet that teaches a name cannot use it, because the player has not been there yet. The check finds every name used too early.

A name such as "The cat" or "The mail carrier" is a description, and can be used anywhere.

Anybody who is in a storylet has to be in at least two. The check lists the people who are in none yet.

## Things to carry

`25-carry-the-things/10-envelope.md`, with an icon beside it. The line under the block is what the player reads in the menu.

```
---
id: envelope
name: An envelope
---

A sealed envelope with a coffee ring on the back.
```

## Goals

`35-set-goals/NN-name.md`. A walk with no destination can open with a goal, said aloud. The game picks one that fits what is nearby.

```
---
id: post-the-envelope
thing: mailbox
needs: [carrying envelope]
short: the envelope
---

## line

You are carrying an envelope. The trash can it goes in is on a corner.

## reached

You took the envelope straight to the corner.

## missed

You went somewhere else first, with the envelope in your hand.
```

Point it at an arc (`thing:`) or at a kind of place (`kind:`), never both. `needs` is optional and works as it does on a storylet. `short` is a few words for your own lists.

Afterwards the player reads your sentence exactly as you wrote it: `reached` if they got there, `missed` if they went somewhere else or ended the walk. If a sentence is not written, they read nothing. A goal never has a time limit.

## Conditions

Use these in `needs: [..., ...]`, where all of them must be true, and in `## if ...`.

The player makes these happen with their body. They are the triggers:

- `visited water`: they stopped at a place of that kind.
- `passed food`: they ran past a place of that kind without stopping.
- `noticed turned-back`: the walk made a shape. The shapes are listed below.

These have to have happened already:

- `papers/2`: that storylet was played. `closed papers`: the whole arc was. `opened boat`: the arc can start.
- `named teo`: they know the name. `met teo`: he was in a scene.
- `carrying envelope`: they have it.
- `goals met >= 2`, `goals dropped >= 3`: how the goals went.
- `round >= 4`, `minutes >= 20`: how far into the walk.
- `opening ticket`: how this walk began.
- `cat-out`: a word that some storylet `sets`.

Put `not` in front of any of them to turn it around. In `## if` you can also write `## if fail` (they came slowly), `## if slip` (a bit slower than their pace) or `## if success` (at their pace).

The shapes a walk can make:

- `water-twice`: the last two places were both by water (the start of always-water).
- `always-water`: the last three places were all by water.
- `dropped-three`: the last three goals were all dropped.
- `passed-twice`: you saw two things and kept going both times.
- `cat-after-slip`: the player came to one storylet a bit slower than their pace, and the cat was in the very next one.
- `teo-twice`: the same person was met at two different kinds of place (use any id but the cat).
- `ran-past-three`: the last three things you saw were all kept going past.
- `turned-back`: you were going past something and turned back for it.
- `same-place-again`: you came back to a place where a scene had already been told.
- `one-kind`: every place you stopped at, three or more, was the same kind of place.
- `stood-still`: you stood still for two minutes.
- `walked-a-loop`: you came back to where you had been after walking 400 m or more.
- `slow-then-fast`: you went slowly for about 200 m and then half again as fast for the next 200.
- `slow-twice`: two scenes were reached well under the pace.

Coming slowly, missing a goal and being late are things to notice. They never end the story.

## Icons

Every storylet, arc, person and thing has a drawing beside its file, with the same name and `.svg`. Copy one and change it: viewBox `0 0 64 64`, lines 4 wide with round ends, drawn in `currentColor`, a soft fill with `class="soft"`. No pictures, styles, scripts or links.

## Moves and endings

A move for lifting is a file in `40-choose-moves/`: `id`, `name`, `seconds` and `do` at the top, then `## swap` (a version that is easy on the knees) and `## lines` (three or more, as `- ` items). When lifting, the player hears the glimpse, does the move, and then hears the scene.

An ending is a file in `50-end-the-story/`: `id` and `name`, then the same four lines about its inspiration as a storylet (`inspiration`, `by`, `read_more`, `drawn_from`), then optional `opening: [ticket]`, `closed: [papers]`, `min_closed: 2` and `min_avg: 1.3`, then `## ending`. `min_closed` is how many arcs were finished. `min_avg` is how close to their own pace the player came to the scenes: 2 for a scene reached at the pace, 1 for a bit slower, 0 for slowly, averaged. The first one whose conditions all hold is told, so the most particular goes first. The last one has no conditions. There has to be at least one.

An ending is a small scene of coming home or stopping, with one thing in it that can be seen. An ending with an `opening` line can use what is in that opening, and what is in the arcs it waits for. For every other ending, the player may have met nobody, so introduce everything. An ending never says how well they did.

## Check it

`npm run check` lists everything that is missing or cannot happen: an arc or an ending without its inspiration, an arc without a description, a word set that does not exist, a scene that is too long, a name used too early, an arc that nothing opens or that cannot be finished, a thing taken that was never given. Every goal needs its `## reached` and `## missed` sentences. `npm run build` refuses to build a story with gaps.
