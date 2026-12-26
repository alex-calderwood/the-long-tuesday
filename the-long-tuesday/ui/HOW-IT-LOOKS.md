# How it looks

You read this game at a jog, outdoors, on a phone held at arm's length. So it is built like the things a city makes to be read that way: a sign bolted to a pole, a painted curb, a slab of concrete.

## The rules

1. **Slabs, not boxes.** Everything is a solid band from one edge of the page to the other. Bands are told apart by tone, or by one thin line. Nothing has a frame, an outline inside its edge, a rounded corner or a shadow.
2. **Two tones.** Black and yellow in the game. The admin page adds white, for long reading, and one flat color for each tag.
3. **One typeface at its regular weight.** Helvetica, sentence case, set left. Size does the work that bold and capitals would do. The credits are the one exception: "Developer" and "Vibecoded with Claude" are in a serif italic.
4. **Bold is for numbers you read while moving.** There are two: how far a place is, and the clock of a set. A test counts them.
5. **One arrow.** It means "this leads somewhere". On a place it turns to point the way there. A button that leads nowhere yet has no fill and no arrow, and the page says what it is waiting for.
6. **One solid button to a screen.** It is the next thing to do. Other choices are plain bands with a line over them, or underlined words.
7. **A field is a line to write on.** The line thickens while you write.
8. **No broken lines.** Something not done yet is thin. Something done is thick.
9. **The name is a drawing.** Its letters are square slabs with narrow cuts, like the shoes in the picture, and the o in "Long" is stretched. The opening page and the start page both show it, and no screen sets the name in type.
10. **Movement is a slab sliding.** The blocks of the Settings icon slide, and a switch fills from one side. Everything is over in half a second, and nothing moves when the phone asks for reduced motion.

## Where it comes from

- Brutalist building shows what it is made of, and [web design in that spirit](https://brutalist-web.design/) puts the content first and makes a button look like something to press. The style now called [neobrutalism](https://www.nngroup.com/articles/neobrutalism/), with thick borders, hard shadows and heavy type on every part, is what these rules avoid.
- [New York's parking signs](https://www.pentagram.com/work/new-york-city-parking-signs/story) were centered capitals in several sizes, and hard to scan. The 2013 signs are set left in one typeface, in upper and lower case, with the most important number reversed out of a solid block. A place card here follows them.

## Before you add something

Ask which slab it is. If it is not one, it is words. If it needs a new shape, use one that is here.

The styles are in `10-look-brutal.css` (page, buttons, fields) and `12-draw-the-parts.css` (the parts), and `../backstage/15-look-plain.css` for the admin page.
