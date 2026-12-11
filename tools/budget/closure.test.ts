import { describe, expect, it } from "vite-plus/test";
import { fullClosure, jsCosts, staticClosure } from "./closure";
import type { Manifest } from "./closure";

const manifest: Manifest = {
	entry: {
		file: "entry.js",
		isEntry: true,
		imports: ["react"],
		dynamicImports: ["pages/a.tsx", "pages/b.tsx"],
	},
	react: { file: "react.js" },
	"pages/a.tsx": {
		file: "a.js",
		isDynamicEntry: true,
		imports: ["react", "ui", "style"],
		dynamicImports: ["lazy"],
	},
	"pages/b.tsx": { file: "b.js", isDynamicEntry: true, imports: ["ui"] },
	ui: { file: "ui.js", imports: ["react", "ui"] },
	lazy: { file: "lazy.js", isDynamicEntry: true, imports: ["react", "heavy"] },
	heavy: { file: "heavy.js" },
	style: { file: "style.css" },
};
const sizes = new Map([
	["entry.js", 10],
	["react.js", 100],
	["a.js", 1],
	["b.js", 2],
	["ui.js", 30],
	["lazy.js", 4],
	["heavy.js", 50],
	["style.css", 500],
]);

describe("staticClosure", () => {
	it("B1 follows imports transitively, once each, cycles included, not import()", () =>
		expect([...staticClosure(manifest, "pages/a.tsx")].toSorted()).toEqual([
			"pages/a.tsx",
			"react",
			"style",
			"ui",
		]));
	it("B2 keeps an unknown key and stops there", () =>
		expect([...staticClosure(manifest, "missing")]).toEqual(["missing"]));
});

describe("fullClosure", () => {
	it("B5 follows import() chunks and their imports too", () =>
		expect([...fullClosure(manifest, "pages/a.tsx")].toSorted()).toEqual([
			"heavy",
			"lazy",
			"pages/a.tsx",
			"react",
			"style",
			"ui",
		]));
});

describe("jsCosts", () => {
	it("B3 charges shared chunks once, pages for what they import, and import() chunks on their own", () =>
		expect(jsCosts(manifest, (f) => sizes.get(f) ?? 0)).toEqual({
			shared: 110,
			pages: [
				{ page: "pages/a.tsx", bytes: 31 },
				{ page: "pages/b.tsx", bytes: 32 },
			],
			lazy: [{ chunk: "lazy", bytes: 54 }],
		}));
	it("B4 lists only the chunks an entry loads with import() as pages", () => {
		const page = { file: "p.js", isDynamicEntry: true };
		expect(jsCosts({ p: page }, () => 5)).toEqual({ shared: 0, pages: [], lazy: [] });
		expect(jsCosts({ e: { file: "e.js", isEntry: true }, p: page }, () => 5)).toEqual({
			shared: 5,
			pages: [],
			lazy: [],
		});
	});
	it("B6 skips keys missing from the manifest and lists a page two entries load once", () =>
		expect(
			jsCosts(
				{
					e1: { file: "e1.js", isEntry: true, dynamicImports: ["p"] },
					e2: { file: "e2.js", isEntry: true, dynamicImports: ["p"] },
					p: { file: "p.js", imports: ["gone"] },
				},
				() => 5,
			),
		).toEqual({ shared: 10, pages: [{ page: "p", bytes: 5 }], lazy: [] }));
});
