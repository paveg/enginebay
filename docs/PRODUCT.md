# Product

What enginebay is for, and how to choose when a change could go two ways. Read it before you add an
engine or a feature, or review one. The code stays the authority on what the site does today, and
the checks on what they can measure.

## Who it is for

**Someone curious about one real engine.** They arrive on that engine's page from a search or a
shared link, often on a phone, and may not know what a cam follower is. The page has to make sense
without the index, an account or a workshop manual.

People who spot a mistake come next: every page has a way to report it, with a source.

## What we choose first

When two of these pull apart, the earlier one wins.

1. **Right before impressive.** Every figure comes from a published source or is marked estimated.
   When a drawing and its source disagree, redraw the part. Do not change the data to suit the
   drawing (#51).
2. **Show what sets this engine apart.** Two engines with the same bore and stroke must not end up
   with the same picture (#31). A trait named in the title is drawn.
3. **One world.** The site is a register of inspection sheets, and everything on it belongs there.
   See [DESIGN.md](DESIGN.md).
4. **Light, and readable on a phone.** The sheet shows before the 3D loads. An effect that misses
   the budget is made smaller, or left out.

## Which engines

- **Iconic or widely loved ones, or ones that show a layout the register lacks.** They need not come
  from a car (#39, #47).
- **Bore, stroke and compression need a published source** (for a rotary, its rotor sizes). Without
  one, leave the engine out. Other values may be estimated, and the sheet says which.
- **Leave out what no source gives and the drawing does not need** (the Sakae's magneto, #51).
- **An engine is one JSON file.** Write new drawing code only for something the engine really has,
  and write it so that every engine with that part gets it.

## What we do not build

Do not propose these or add them in passing. If a task seems to need one, say so and ask.

| Not this                                    | Because                                                                      |
| ------------------------------------------- | ---------------------------------------------------------------------------- |
| Ads, sales, accounts or cookies             | `/privacy` promises there are none                                           |
| Logos, emblems, brand colours or brand type | A name identifies the engine. Nothing may look like a maker's approval (#32) |
| Photos, scans or copies of factory drawings | Every image is the site's own drawing, made from the data                    |
| Sizes for parts that nobody published       | They would be invented (#14)                                                 |
| Measured performance or an exact simulation | The drawings are schematic and the cycle is ideal, and the page says so      |
| Bolts, gaskets, sensors, wiring and hoses   | The parts list holds what you can tell apart by shape (#14)                  |

## Before you build

- **Fix the kind of mistake, not the one report.** Look for it on every engine, then add a check
  that fails on it. One report about the parts list led to 57 more rows (#45).
- **Addresses stay.** Pages are found by search, so a slug does not change, and English stays at `/`.
- **What we say changes with what we do.** If a change touches cookies, analytics, sources or the
  names of makers, update `/privacy`, the footer, the README and `/llms.txt` in the same change, in
  English and Japanese where the page has both.
