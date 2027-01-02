<div align="center">
    <a href="https://enginebay.pavegy.workers.dev"><img src="public/og.png" alt="enginebay: an inspection sheet with the section drawing of a flat six" width="640"></a>
    <h1>enginebay</h1>
</div>

<p align="center">
    <a href="https://github.com/paveg/enginebay/actions/workflows/ci.yml"><img src="https://github.com/paveg/enginebay/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
    <a href="https://github.com/paveg/enginebay/actions/workflows/deploy.yml"><img src="https://github.com/paveg/enginebay/actions/workflows/deploy.yml/badge.svg" alt="Deploy"></a>
    <a href=".node-version"><img src="https://img.shields.io/badge/node-26-5fa04e?logo=nodedotjs&logoColor=white" alt="Node 26"></a>
    <a href="https://workers.cloudflare.com"><img src="https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white" alt="Cloudflare Workers"></a>
    <a href="https://enginebay.pavegy.workers.dev/llms.txt"><img src="https://img.shields.io/badge/llms.txt-available-2346c8" alt="llms.txt"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a>
</p>

<div align="center">
    <img src="docs/images/exploded.png" alt="The 2JZ-GTE coming apart in 3D next to its numbered parts list">
</div>

> Real engines, drawn from their published dimensions and taken apart one part at a time.

## Open it

**<https://enginebay.pavegy.workers.dev>**

Every engine is a set of three inspection sheets:

1. **Overview**: a section drawn to scale from bore, stroke and rod length, with its title block.
2. **Assembly**: the engine in 3D. Scroll, and it comes apart along the lines its parts were fitted on.
3. **Parts**: a numbered list that matches the balloons on the drawing and lights the part in 3D.

## Engines

| Layout | Engine                                                              | Displacement | Years        |
| ------ | ------------------------------------------------------------------- | -----------: | ------------ |
| Flat   | [993](https://enginebay.pavegy.workers.dev/engines/flat-six-993)    |     3,600 cc | 1993–1998    |
| Flat   | [FA20](https://enginebay.pavegy.workers.dev/engines/fa20)           |     1,998 cc | 2012–2020    |
| Flat   | [FA24](https://enginebay.pavegy.workers.dev/engines/fa24)           |     2,387 cc | 2021–present |
| Flat   | [CB18](https://enginebay.pavegy.workers.dev/engines/cb18)           |     1,795 cc | 2020–present |
| Inline | [2JZ-GTE](https://enginebay.pavegy.workers.dev/engines/2jz-gte)     |     2,997 cc | 1991–2005    |
| Inline | [1FZ-FE](https://enginebay.pavegy.workers.dev/engines/1fz-fe)       |     4,477 cc | 1992–2008    |
| Inline | [1JZ-GTE](https://enginebay.pavegy.workers.dev/engines/1jz-gte)     |     2,492 cc | 1990–1996    |
| Inline | [K20A](https://enginebay.pavegy.workers.dev/engines/k20a)           |     1,998 cc | 2001–2011    |
| Inline | [N54](https://enginebay.pavegy.workers.dev/engines/n54)             |     2,979 cc | 2006–2016    |
| Inline | [B58](https://enginebay.pavegy.workers.dev/engines/b58)             |     2,998 cc | 2015–present |
| Inline | [K24A2](https://enginebay.pavegy.workers.dev/engines/k24a2)         |     2,354 cc | 2003–2008    |
| Inline | [SR20DET](https://enginebay.pavegy.workers.dev/engines/sr20det)     |     1,998 cc | 1989–2002    |
| Inline | [RB26DETT](https://enginebay.pavegy.workers.dev/engines/rb26dett)   |     2,568 cc | 1989–2002    |
| Inline | [G16E-GTS](https://enginebay.pavegy.workers.dev/engines/g16e-gts)   |     1,618 cc | 2020–present |
| V      | [1LR-GUE](https://enginebay.pavegy.workers.dev/engines/1lr-gue)     |     4,805 cc | 2010–2012    |
| V      | [1GR-FE](https://enginebay.pavegy.workers.dev/engines/1gr-fe)       |     3,956 cc | 2003–2015    |
| V      | [Merlin 66](https://enginebay.pavegy.workers.dev/engines/merlin-66) |    27,022 cc | 1943–1945    |
| Rotary | [13B-REW](https://enginebay.pavegy.workers.dev/engines/13b-rew)     |     1,308 cc | 1992–2002    |
| Radial | [Sakae 21](https://enginebay.pavegy.workers.dev/engines/sakae-21)   |    27,874 cc | 1942–1945    |

<div align="center">
    <img src="docs/images/register.png" alt="The register of drawings: one sheet per engine, grouped by layout">
</div>

## Features

- 📐 **Drawn from data**: section drawings and dimension lines computed from each engine's figures
- 🧩 **3D on paper**: three.js clay parts with ink outlines, lazy-loaded so the sheet paints first
- 🔢 **One numbering**: drawing balloons, 3D parts and the parts list share item numbers
- 🧪 **Maths that checks itself**: law tests against naive models, mutation testing with a 95% gate
- 📦 **Light pages**: every page prerendered; browser JS weighed per page on each build
- 🤖 **Readable by machines**: [`/llms.txt`](https://enginebay.pavegy.workers.dev/llms.txt), `sitemap.xml`, Open Graph cards
- 📊 **Cookieless analytics**: Cloudflare Web Analytics, production only
- 🚀 **Preview per pull request**: CI deploys green `main`; every PR gets its own URL

## Add an engine

An engine is one JSON file in [`engines/`](engines). The site draws everything else from it.

```json
{
	"slug": "2jz-gte",
	"name": "Twin-turbo straight six",
	"code": "2JZ-GTE",
	"layout": "inline",
	"cylinders": 6,
	"boreMm": 86,
	"strokeMm": 86,
	"rodMm": 142,
	"firingOrder": [1, 5, 3, 6, 2, 4],
	"years": { "from": 1991, "to": 2005 }
}
```

[`src/engines/schema.ts`](src/engines/schema.ts) (valibot) checks every file at build time: a firing
order that repeats a cylinder, a rod shorter than the crank throw or a file named after the wrong
slug fails the build.

## Development

```sh
mise install   # Node, Bun, OpenTofu, actionlint, similarity-ts
bun install
bun run dev    # http://localhost:5173, design system at /dev/gallery
```

| Command            | What it does                                                           |
| ------------------ | ---------------------------------------------------------------------- |
| `bun run check`    | Format, type-aware lint with the `app/*` rules, and the type check     |
| `bun run test`     | Unit, law and lint-rule tests (`bun run coverage`: 100% on pure logic) |
| `bun run mutation` | Mutation testing of `src/lib` and `src/engines`; fails under 95%       |
| `bun run build`    | Production build: every page prerendered, robots, sitemap, llms.txt    |
| `bun run budget`   | Browser JS per page (gzip)                                             |
| `bun run smoke`    | Serves the build as Cloudflare does and checks every route             |

<details>
<summary><strong>Project layout</strong></summary>

```text
engines/       one JSON file per engine
src/engines/   the engine schema and loader
src/lib/       pure maths and site rules (law + mutation tested)
src/stage/     the three.js stage and its parts library
src/ui/        the inspection-sheet design system
pages/         index and /engines/[slug], prerendered (output: "static")
deploy/        the Cloudflare config: static files only, no Worker script
infra/         OpenTofu: Cloudflare Access before launch, Web Analytics
```

</details>

## Stack

| Layer       | Tools                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------- |
| **Site**    | [Void](https://void.cloud) (React pages, `output: "static"`), [Base UI](https://base-ui.com)      |
| **3D**      | [three.js](https://threejs.org)                                                                   |
| **Data**    | [valibot](https://valibot.dev)                                                                    |
| **Tooling** | [Vite+](https://viteplus.dev), Bun, [mise](https://mise.jdx.dev)                                  |
| **Testing** | Vitest, [fast-check](https://fast-check.dev), [mizchi/mutator](https://github.com/mizchi/mutator) |
| **Hosting** | Cloudflare Workers, [OpenTofu](https://opentofu.org)                                              |

## Documentation

- [docs/PRODUCT.md](docs/PRODUCT.md): what the site is for, and which engines belong on it
- [docs/DESIGN.md](docs/DESIGN.md): how the sheets look, move and speak
- [docs/deploy.md](docs/deploy.md): deploys, previews, first deploy, launch
- [docs/law-tests.md](docs/law-tests.md): writing law tests

## Disclaimer

Independent technical archive, not affiliated with or endorsed by any manufacturer. Engine codes are used
only to identify the engines described. Figures come from published sources; values the sources do
not give are marked as estimated.

## License

[MIT](LICENSE). Started from [paveg/app-template](https://github.com/paveg/app-template).
