Words that any storylet can use. Write the name of a set with a dollar sign, like $color, and the game puts in one of its words.

A set is one line: its name, then `:=`, then its words between brackets with a bar between them. A set keeps the word it picked for a whole arc, so a ribbon that is green in one storylet is green in the next. Another walk may pick another word.

A set that `follows` something is not picked at random. It says what is true at that moment.

## What the player is doing

`follows pace` takes four words, from slowest to fastest: not moving, walking, jogging, running.

movement := [standing | walking | jogging | running] follows pace

## What time it is

`follows hour` takes four words: from 5 in the morning, from noon, from 5 in the afternoon, from 9 at night.

daytime := [morning | afternoon | evening | night] follows hour

## Anything

color := [red | green | blue | yellow | purple]
fruit := [peach | pear | plum | orange | apple]
soup := [fish | onion | beet | lentil | mushroom]
instrument := [trumpet | violin | tuba | clarinet]
bread := [bagel | pretzel | roll]
