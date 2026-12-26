# Why the game is the way it is

The decisions behind The Long Tuesday, each with its reason. They are Alex's unless it says otherwise. Read this before changing how the game behaves. How a part works is in the README of its folder.

## What the player is shown

- **One destination, or none.** A walk starts with the place the player chose. With no destination it starts with a loose direction, such as "Go north, toward a park". The game used to start with three places to choose from. That was three things to understand before anything had happened.
- **Show only what the player needs, and know why they need it.** The list of 300 nearby places is gone: a player has no use for it. The search for places still finds hundreds, because the game needs them.
- **Begin always works.** A destination is optional.
- **The player never picks an end time.** A walk ends at the destination, or when the player ends it. The game used to ask for a time to arrive by, count the minutes to spare and offer timed loops. All of that is gone.
- **A destination can be typed or picked on a map.** Typing finds street addresses as well as names, in small towns as well as cities.
- **A map shows where the player is, or is not shown.** On a laptop with no location the game does not fall back to a map of New York.

## Where it works

- **Anywhere, not only in cities.** Nothing in the game assumes New York or any other city. Places are found by the same search everywhere. None are added by hand for one town.

## When stories begin

- **Every arc has a hook.** A hook is the text that first brings up the arc. It can be the title of the first storylet, or a line of its own.
- **Some hooks need their place, others can come up anywhere.** A story about water waits for water. Others are held for a quiet stretch.
- **Three spots.** At most three storylets wait near the player at once. The player never sees the number.
- **Hunger.** Hunger grows while the player sees nothing new, and faster with every empty spot. When it is full, the game brings up a hook. This keeps a walk from going quiet without filling it from the first minute. Hunger is drawn on the admin page, small.

## How it is written

- **Say it literally.** Labels say what a thing is. "Title" and "text on arrival" are better than invented names.
- **Assume the player knows nothing yet.** A title says "a door" the first time, never "that door". No sentence points at something that has not been introduced.
- **No strange tone for its own sake.** What happens can be odd. The sentence that tells it is plain. "A goose is in line for the bus" is the model.
- **No casual asides in the interface.** "Has been played", not "has been told". "No results", not "we could not find it".
- **Titles have no word limit.**
- **What is repeated goes on the arc.** The inspiration and the description belong to the arc, not to each storylet.
- **The arcs written so far are tagged `slop`.** Alex will write their own.

## Words that change

- **Sentences are written by people. Some words in them can vary.** RiTa picks from word sets that every storylet shares, in `story/05-share-the-words/words.md`.
- **A word that can be true is true.** `$movement` says standing, walking, jogging or running by the player's real pace, not by chance.
- **A choice is kept.** An arc uses the same word for the whole walk, so the title, the scene and the recap agree.

## How it looks and sounds

- **A look of its own, not the usual one.** Solid slabs in two tones, regular type, one arrow. No dashed lines, no frames, little bold. The rules and where they come from are in [ui/HOW-IT-LOOKS.md](ui/HOW-IT-LOOKS.md).
- **One design library.** What the game and the admin page both use is written once, in [ui/08-share-the-look.css](ui/08-share-the-look.css).
- **Nothing goes away on a timer.** What is being read stays until the player taps Continue, or moves on by walking, and then it stays under the arrows. The one clock is the set in lifting.
- **Back always looks the same, and like nothing else.** A solid block with the arrow pointing left, then the word.
- **The game's name is a logo**, drawn to go with the picture on the opening page. Every screen that shows the name shows the logo.
- **Settings is an icon, with no word beside it, and it moves.** Its blocks slide when the page opens or the button is pressed. Nothing moves when the phone asks for reduced motion.
- **Music is on by default, with a switch in Settings.** It is ambient and slightly surreal, and gets quieter under the voice.
- **The pages have two sounds, with a switch in Settings.** A low, soft swoosh goes with each page animation, from side to side as the picture does, and a button has a calm, short press. Nothing beeps, and neither covers the voice.
- **Every change of page is animated, and slowly enough to see.** Going on is a wipe to the right, going back the same wipe to the left. Nothing is redrawn until the old page is covered. A phone set to reduced motion gets none of it.
- **A distance is a bar first and a number second.** Settings has feet and miles, or meters and kilometers.
- **A title says only what you could see or hear from the street.** What somebody wants, or what is in a letter, is for the scene to tell.
- **The script in the menu holds every word of the story the player has been shown**, in order: the opening, each title, glimpses and whole scenes.
- **A walk begins with a motivation**: where you are going and why, picked by the kind of place the destination is. It opens its own arc, and that arc leads to its own ending.
- **Credits have one page, linked from the opening page and Settings.** They appear nowhere else in the game. The list of inspirations is made from the story files, so nobody has to keep it up to date. What leaves the phone and the build number are there too, so no other screen needs a small "i".

## The admin page

- **It is for the people who write the game.** It looks like the game, with white for long reading and one color for each tag.
- **An arc's description comes before its storylets.**
- **It has a button back to the game.**
- **The simulated walk stops at each place**, also at fifteen times the speed, so there is time to read.
- **The public site is in dev mode for now**, so Settings links to the admin page. Turn it off with `DEV_SITE` in `build/10-bundle-the-game.js`.

## The code

- **Folders say what they do, and files are numbered in reading order.** The numbers are not versions.
- **`npm run dev` rebuilds and reloads the page when a file changes.**
- **Tests make no sound.**
