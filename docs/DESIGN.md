# Design

How enginebay looks, moves and speaks. Read it before you change a page, a drawing or text people
see. It holds only what no check can: values live in `src/styles/theme.css`, and the T, U, G and JA
tests and `bun run ux` hold the measurable rules. Where this page and the code differ, the code is
right.

## The question for every choice

**Would a draughtsman put this on an inspection sheet?** If not, find how a drawing says the same
thing, or leave it out. A part hidden behind another is dashed. Cut metal is hatched. A number in a
balloon points at a part. Facts go in the title block.

## Line and colour

- **Paper, ink and hairlines carry the page.** Colour has a meaning and is never decoration.
- **Cobalt is for dimensions, balloons, what you can press and the part you picked.**
- **Red is for the spark, the pointer and the cursor.** Nothing else on a sheet is red.
- **To stress something, thicken its line** (#35). Do not add a colour, a fill or a shadow.

## Drawing and 3D

- **Draw from the data.** A shape that no field or source supports does not belong on the sheet.
- **One part, one number.** The list row, the balloon and the 3D part are the same thing. Picking a
  row lights that part alone (#45, #46).
- **Show in 3D what you can see from outside.** An internal part with no drawing stays in the list,
  marked "Not drawn in 3D". Never light a neighbour in its place.
- **Parts come away along the line they were fitted on,** far enough to be seen whole.
- **Say what is estimated or schematic beside the drawing,** not on another page.

## Motion

- **Motion explains the engine.** Everything turns the way the real one does. Nothing moves only to
  look alive.
- **The reader is in charge.** Scroll takes the engine apart and puts it back, and the crank can be
  turned by hand. With reduced motion on, nothing starts by itself.

## On a phone

- **The engine stays in view.** Nothing covers it, and an open list leaves room for it.
- **When space runs out, show less, not smaller.** Drop balloons the list already numbers, or let a
  value wrap. Text and tap targets keep their size (#50).
- **Show a thing once.** Two parts lists on one screen read as two different things (#28).
- **A control says what it does now:** "Open", then "Close" (#26).

## Words

- **Dry and exact, like the drawing.** State the trait and the figure. No praise, no "legendary".
- **English and Japanese are each written as an original.** The Japanese is an archive's: だ・である,
  short, with the term an engineer would use. If it reads like a translation, rewrite it (#42).
- **English is British:** sump, silencer, licences.

## Working on a page

- Look at the change on one engine of each layout, in both languages, at 320 px and on a desktop:
  assembled, exploded and with the parts list open.
- The checks run in Chromium. Safari breaks lines differently (#49), so say when you have not seen
  the page on an iPhone.
