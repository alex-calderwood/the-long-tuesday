# How it looks

You read this game at a jog, outdoors, on a phone held at arm's length. So it is built like the things a city makes to be read that way: a sign bolted to a pole, a painted curb, a slab of concrete.

## The rules

1. **Slabs, not boxes.** Everything is a solid band from one edge of the page to the other. Bands are told apart by tone, or by one thin line. Nothing has a frame, an outline inside its edge, a rounded corner or a shadow. Two things on a place card are round, because they show the way and have to stand out from everything that does not: the compass is a circle, and the distance bar is a pill.
2. **Two tones.** Black and yellow in the game. The admin page adds white, for long reading, and one flat color for each tag. The one exception is the walking map: its streets are the yellow at part strength, so that the arrow on them is what you see first, and they fade out at the horizon and at the near edge.
3. **One typeface at its regular weight.** Helvetica, sentence case, set left. Size does the work that bold and capitals would do. There is one exception: in the credits, what each person did, such as "Developer", is in a serif italic. The script in the menu is black on yellow. It has a cover with the name and the date, then a line over each place and its time, and what is said set in from the left under the name of who says it. It uses no film terms such as "Ext." or "Fade in".
4. **Bold is for numbers you read while moving.** There is one: the clock of a set. A test counts them. How far a place is has a bar instead, which shortens on the way there, with the number small above it. The bars all have one scale, so two places can be compared.
5. **One arrow.** It is cut from square slabs with narrow cuts between them, like the letters of the name, and its tail ends in pieces, like a line painted on a road. It means "this leads somewhere". On Back it points left, in a solid block at the start of the band, and nothing else has it there. A place has a compass instead: a thin ring, one solid arrow inside it, a plain shaft and head, that points to the place, and a small N outside the ring that travels round it to true north and always stands upright. The N is the only letter. It turns with the phone. It is at the top right of a place card. At the top left, just as wide, is the drawing of what waits there, or the kind of place when nothing does. The title is between the two, as the one headline. One small line has the place on the left and how far it is on the right, and the distance bar runs along the bottom. Under the cards, the walking screen has a map of the streets around you, tilted so that you look along them toward a horizon. It is turned so that the way you face is up, and a large solid arrow lying on the ground points where to go; you are the small ring at its tail, and the destination is a square once it is near. It is there with a destination or with only a direction, takes the height that is free down to the bottom bar, and is at least 12rem. Where there are no streets there is no map and no empty box. On a small phone the page scrolls to the rest of it. A button that leads nowhere yet has no fill and no arrow, and the page says what it is waiting for.
6. **One solid button to a screen.** It is the next thing to do. Other choices are plain bands with a line over them, or underlined words. They all sit in one bar at the bottom of the screen, above the phone's own edge: the solid button the width of the page, the quieter ones under it, Back at the left and the other choice at the far right. What there is to read scrolls above the bar.
7. **A field is a line to write on.** The line thickens while you write.
8. **No broken lines.** Something not done yet is thin. Something done is thick.
9. **The name is a drawing.** Its letters are square slabs with narrow cuts, like the shoes in the picture, and the o in "Long" is stretched. The opening page and the start page both show it, and no screen sets the name in type.
10. **Something new has the whole screen.** A Sighting has one large drawing, which takes whatever room the words leave, then one small line for where it is, what is seen in the largest type, and the compass beside how far it is and what the player can do. It fits a small phone without scrolling, and has no buttons.
11. **Movement is a slab sliding.** The blocks of the Settings icon slide, a switch fills from one side, and each step of setting up a run slides up into place from below. Everything is over in half a second, and nothing moves when the phone asks for reduced motion.

## Where it comes from

- Brutalist building shows what it is made of, and [web design in that spirit](https://brutalist-web.design/) puts the content first and makes a button look like something to press. The style now called [neobrutalism](https://www.nngroup.com/articles/neobrutalism/), with thick borders, hard shadows and heavy type on every part, is what these rules avoid.
- [New York's parking signs](https://www.pentagram.com/work/new-york-city-parking-signs/story) were centered capitals in several sizes, and hard to scan. The 2013 signs are set left in one typeface, in upper and lower case, with the most important number reversed out of a solid block. A place card here follows them.

## Before you add something

Ask which slab it is. If it is not one, it is words. If it needs a new shape, use one that is here.

## Where the styles are

`08-share-the-look.css` is the design library: the colors, the type, buttons, Back and the parts. The game and the admin page both load it, so a change there changes both. The HTML for the parts is in `48-draw-the-parts.js`. Each page then has a file for what is only its own: `10-look-brutal.css` for the game, `../backstage/15-look-plain.css` for the admin page. If both pages need something, it goes in the library. A test fails when one of them writes its own arrow, colors, typeface or Back.
