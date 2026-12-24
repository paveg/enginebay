# enginebay

Scroll-driven engine explainers on Void (React pages, output: "static"), valibot, Base UI.
Engines are data (engines/*.json, schema in src/engines); the drawing comes from that data. `bun run check` and
`bun run test` hold the project rules (tools/oxlint, tests/); their messages name the fix. A new
rule becomes a check (add-a-check skill), not prose here or in a code comment.

<!--injected-by-void-v1.13.1-->

## Void

- This project uses [Void](https://void.cloud), a full-stack Vite framework for Cloudflare Workers with file-based API routing, server-rendered pages, and typed backend services.
- Use Void's CLI and typed APIs. Before working with Void, read the relevant Markdown docs in `node_modules/void/docs/`; start with `guide/quickstart.md` for setup and `reference/cli.md` for commands.

<!--/injected-by-void-->

## Notes the checks cannot hold

- Pages named `*.dev.tsx` (pages/dev/) exist only in `vp dev`; use them for dev-only tools.
- `bun run budget`, `smoke` and `ux` (phone + desktop checks of every page) need `bun run build` first.
- Before writing a small helper, look for an existing one: similarity-ts (Stop hook) misses
  copies under about 18 lines.
- Maker and car names only as plain text (`maker`, `cars`); no logos or brand styling; dimensions
  only from published figures; list a value the sources do not give in `estimated`.
- Read docs/PRODUCT.md before adding an engine or feature, docs/DESIGN.md to change a page.
