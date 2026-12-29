# Why the game is the way it is

The decisions behind The Long Tuesday, each with its reason. They are Alex's unless it says otherwise. Read this before changing how the game behaves. How a part works is in the README of its folder.

## What the player is shown

- **A route, one place at a time** (Eric, December 29, 2026). He asked for loops and stops again. Alex had taken loops with a time to be back by out on December 25; there is still no time in it. The walking screen keeps a card for the next place only: a stop or the destination. A stop is not a place reached to the story. A loop with no places starts with a direction, "Head north", under what the player set out to do, such as "Get your letter back". It names no place and has no bar, because there is nothing to arrive at. The game used to start with three places to choose from. That was three things to understand before anything had happened.
- **Show only what the player needs, and know why they need it.** The list of 300 nearby places is gone: a player has no use for it. The search for places still finds hundreds, because the game needs them.
- **Begin always works.** With a location, places are optional. Without one a walk needs a place to start from.
- **The player never picks an end time.** A walk ends at the destination or back at the start of a loop, or when the player ends it. The game used to ask for a time to arrive by, count the minutes to spare and offer timed loops. All of that is gone; the loops that came back have no time in them.
- **A destination can be typed or picked on a map.** Typing finds street addresses as well as names, in small towns as well as cities.
- **Setting up a run is one thing to a screen** (Eric, December 28, 2026): location, then a place, then the pace. Every button is at the bottom of the screen, within reach of a thumb, and pressing it brings up the next thing. It used to be one page with everything on it.
- **Sharing a location and choosing a place can both be passed over** (Eric, December 28, 2026), and the game adapts. With no location, or a refused one, the walk is simulated: the browser is never asked, a strip at the bottom is how the player walks, and the address, if given, is where they start. Without one they start where their last walk ended, or at a sample place, Washington Square in New York.
- **The compass has one plain arrow and an N outside its ring** (Eric, December 28, 2026). It used to draw a line to north inside the ring, which read as a second arrow.
- **A tilted map shows the way** (Eric, December 28, 2026). The walking screen has the streets around the player, leaning back toward a horizon and turning as they turn, with a yellow arrow where to go. It is drawn from the streets already loaded. It replaces the still map on the destination card. Where there are no streets there is no map. The game never guesses where a player is: the sample place above is only where a simulated walk starts, and the strip is there to say it is one.

## Where it works

- **Anywhere, not only in cities.** Nothing in the game assumes New York or any other city. Places are found by the same search everywhere. None are added by hand for one town.

## When stories begin

- **Nothing just appears.** Something new is a Sighting. It takes over the whole screen, and says where it is and what can be seen there, before anything else happens. The game used to add a row to a list without a word.
- **Three to five places to go, each with a number** (Eric, December 29, 2026). The next place of the route, places close by where a storylet waits, and a Sighting turned toward. The map shows every one of them, at every heading, with the same numbered mark as the card and the list: a solid disc for the next stop, a solid square for the destination or home, a ringed disc for the rest. Walking to a waiting place plays it; nothing is pressed. A waiting place has no story words until you are there. Where there are fewer real places there are fewer options; none is made up.
- **One Sighting at a time, and the player answers it.** Turn toward it, or keep going. The list of up to three places is gone: it was three places with nothing to tell them apart. The numbered places above replace it.
- **The choice is made by walking.** A Sighting has no buttons and no timer. Standing still decides nothing.
- **The choice counts.** Turn toward it and the arc goes on. Keep going and that arc is gone for this walk. An arc the player has already been to gets one more chance. The arc they set out for always comes back later, so that it can end.
- **It is a very short walk away**, and always off to one side, so that going there and keeping going are different things. Accepting is always a turn, and doing nothing is always going straight on. A place straight ahead is never picked, and neither is one on the road they are on, even around a bend. The nearest place comes first, and it is at most 160 m from the corner where they turn.
- **It comes up a while before a turn.** There has to be time to read it or hear all of it, so it comes up 45 seconds or more before the corner, at the player's pace, with the name of the street to turn onto and how far it is. At the corner the voice says the turn once more. The road they are on has to go on past that corner, so that keeping going is always possible. On a long stretch with no side street, nothing comes up. The game used to bring them up in the middle of a block, where there was nowhere to turn.
- **Distance brings it up, not time.** The game picks a short distance after each new thing. It used to count minutes, which it called hunger, so things turned up while the player stood still.
- **The reason for setting out comes first.** It is the first Sighting of a walk, soon after the start.
- **An arc begins at its own kind of place, or anywhere.** A story about water waits for water, and what happens by the water or on the grass is never put on a street corner.
- **No goal has a time limit.** Nothing on a walk runs out.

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
- **Music is on by default, with a switch in Settings.** It is ambient and slightly surreal, and gets quieter under the voice. A Sighting and its scene have a piece of their own, slow plucked notes in the same key, which fades in over the walking music and out again once the text has been read.
- **Two recorded voices read the story, Michael and Fable.** They take turns, an arc each, so one person tells a whole story and each line is recorded once. Settings can pick the device's own voice instead. Directions and street names cannot be recorded, so the device says those: a narrator and a guide. A passage with no recording, because it was just edited or did not load, is read by the device too.
- **The device's voice is the best one it has.** Joke voices and robotic ones are left out, and Settings has the others to pick from. Voices that send the words to a server are never used, because the words say which street the player is on.
- **The pages have two sounds, with a switch in Settings.** A low, soft swoosh goes with each page animation, from side to side as the picture does, and a button has a calm, short press. Nothing beeps, and neither covers the voice.
- **Every change of page is animated, and slowly enough to see.** Going on is a wipe to the right, going back the same wipe to the left. Nothing is redrawn until the old page is covered. A phone set to reduced motion gets none of it.
- **A distance is a bar first and a number second.** Settings has feet and miles, or meters and kilometers.
- **A title says only what you could see or hear from the street.** What somebody wants, or what is in a letter, is for the scene to tell.
- **The opening now starts under the map,** because Eric wants every option on the first screen (December 29, 2026). It is still told once, and stays until the first scene.
- **The script in the menu holds every word of the story the player has been shown**, in order: the opening, what was seen, each title and whole scenes.
- **A walk begins with a motivation**: where you are going and why, picked by the kind of place the destination is. On this device, each kind of walk uses all its fitting openings before repeating one, with a different opening on the next walk when there is a choice. It opens its own arc, and that arc leads to its own ending.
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
