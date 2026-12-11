# enginebay

[![CI](https://github.com/paveg/enginebay/actions/workflows/ci.yml/badge.svg)](https://github.com/paveg/enginebay/actions/workflows/ci.yml)
[![Node 26](https://img.shields.io/badge/node-26-5fa04e?logo=nodedotjs&logoColor=white)](.node-version)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

> Real engines, drawn from their published dimensions and taken apart one part at a time.

[![enginebay: an inspection sheet with the section drawing of a flat six](public/og.png)](https://enginebay.pavegy.workers.dev)

**<https://enginebay.pavegy.workers.dev>**

Each engine is a set of inspection sheets: a section drawing dimensioned from its bore and stroke,
a 3D model you scroll apart part by part, and a numbered parts list that matches the drawing.

| Layout | Engines         |
| ------ | --------------- |
| Flat   | 993, FA20       |
| Inline | 2JZ-GTE, 1FZ-FE |
| V      | 1LR-GUE         |
| Rotary | 13B-REW         |

## Add an engine

An engine is one JSON file. The site draws everything else from it: the section drawing, the 3D
stage, the title block, the parts list.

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

## Features

- 📐 **Drawn from data**: section drawings and dimension lines computed from bore, stroke and rod length
- 🧩 **3D on paper**: three.js clay parts with ink outlines, lazy-loaded so the sheet paints first
- 🧪 **Maths that checks itself**: law tests against a naive model, mutation testing with a 95% gate
- 📦 **Light pages**: every page prerendered; JS weighed per page on each build
- 🔎 **Link previews and search**: Open Graph card, `sitemap.xml`, `robots.txt`; previews are `noindex`
- 📊 **Cookieless analytics**: Cloudflare Web Analytics, production only
- 🚀 **Preview per pull request**: CI deploys green `main`; every PR gets its own URL

## Setup

```sh
mise install   # Node, Bun, OpenTofu, actionlint, similarity-ts
bun install
bun run dev
```

Open <http://localhost:5173>, and <http://localhost:5173/dev/gallery> for the design system.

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

## Layout

```text
engines/       one JSON file per engine
src/engines/   the engine schema and loader
src/lib/       pure maths and site rules (law + mutation tested)
src/stage/     the three.js stage and its parts library
src/ui/        the inspection-sheet design system
pages/         index and /engines/[slug], prerendered (output: "static")
routes/        /api/health, /robots.txt, /sitemap.xml
infra/         OpenTofu: Cloudflare Access before launch, Web Analytics
```

## Documentation

- [docs/deploy.md](docs/deploy.md): first deploy, previews, launch
- [docs/law-tests.md](docs/law-tests.md): writing law tests

## Disclaimer

Unofficial fan site, not affiliated with or endorsed by any manufacturer. Engine codes are used
only to identify the engines described. Figures come from published sources; values the sources do
not give are marked as estimated.

## License

[MIT](LICENSE). Started from [paveg/app-template](https://github.com/paveg/app-template).
