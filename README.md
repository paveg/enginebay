# enginebay

[![CI](https://github.com/paveg/enginebay/actions/workflows/ci.yml/badge.svg)](https://github.com/paveg/enginebay/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

> Real engines, drawn from their published dimensions and taken apart one part at a time.

Each engine is one JSON file. The site draws everything else from it: the section drawing with
its bore and stroke dimensions, the title block, the parts list. Add an engine by adding a file.

```json
{
	"slug": "flat-six-993",
	"layout": "flat",
	"cylinders": 6,
	"boreMm": 100,
	"strokeMm": 76.4,
	"rodMm": 127,
	"firingOrder": [1, 6, 2, 4, 3, 5]
}
```

`src/engines/schema.ts` (valibot) checks every file at build time: a firing order that repeats a
cylinder, a rod shorter than the crank throw or a file named after the wrong slug fails the build.

## Setup

```sh
mise install
bun install
bun run dev
```

Open <http://localhost:5173>, and <http://localhost:5173/dev/gallery> for the design system.

## Layout

```text
engines/       one JSON file per engine
src/engines/   the engine schema and loader
src/lib/       pure maths: displacement, firing order, section geometry (law + mutation tested)
src/ui/        the inspection-sheet design system (Sheet, SectionDrawing, TitleBlock, PartsList)
pages/         index and /engines/[slug], prerendered (output: "static")
```

## Commands

| Command            | What it does                                                           |
| ------------------ | ---------------------------------------------------------------------- |
| `bun run dev`      | Dev server                                                             |
| `bun run check`    | Format, type-aware lint with the `app/*` rules, and the type check     |
| `bun run test`     | Unit, law and lint-rule tests (`bun run coverage`: 100% on pure logic) |
| `bun run mutation` | Mutation testing of `src/lib` and `src/engines`; fails under 95%       |
| `bun run build`    | Production build, every page prerendered                               |
| `bun run budget`   | Browser JS per page (gzip)                                             |
| `bun run smoke`    | Serves the build in workerd and checks every route                     |

Started from [paveg/app-template](https://github.com/paveg/app-template).

Unofficial fan site. Not affiliated with any manufacturer.
