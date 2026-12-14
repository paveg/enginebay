import { describe, expect, it } from "vite-plus/test";
import { llmsTxt } from "../src/lib/llms";
import { SITE_ORIGIN } from "../src/lib/site";

const fa20 = {
	slug: "fa20",
	code: "FA20",
	maker: "Subaru",
	cars: ["BRZ", "Toyota 86"],
	name: "Water-cooled flat four",
	summary: "A square flat four.",
	layout: "flat 4, bore 86 × stroke 86 mm",
	displacementCc: 1998,
	years: { from: 2012, to: 2021 },
};

describe("llms.txt", () => {
	it("LT1 follows llmstxt.org: an H1, a blockquote summary, then H2 link lists", () => {
		const lines = llmsTxt([fa20]).split("\n");
		expect(lines[0]).toBe("# enginebay");
		expect(lines[2]).toMatch(/^> /);
		expect(lines.filter((l) => l.startsWith("## "))).toEqual([
			"## Engines",
			"## Data",
			"## Optional",
		]);
	});
	it("LT2 gives each engine its maker, page URL, layout, displacement, years, summary and cars", () => {
		expect(llmsTxt([fa20])).toContain(
			`- [Subaru FA20: Water-cooled flat four](${SITE_ORIGIN}/engines/fa20): flat 4, bore 86 × stroke 86 mm, 1998 cc, 2012–2021. A square flat four. Fitted to BRZ, Toyota 86.\n`,
		);
	});
	it("LT3 points at the engine data and the sitemap", () => {
		const text = llmsTxt([]);
		expect(text).toContain("(https://github.com/paveg/enginebay/tree/main/engines)");
		expect(text).toContain(`(${SITE_ORIGIN}/sitemap.xml)`);
		expect(text.endsWith("\n")).toBe(true);
	});
	it("LT4 writes the whole file, word for word", () => {
		expect(llmsTxt([fa20])).toBe(
			[
				"# enginebay",
				"",
				"> Real engines, drawn from their published dimensions and taken apart one part at a time.",
				"",
				"Each engine page is a set of inspection sheets: a section drawing dimensioned from bore,",
				"stroke and rod length, a 3D model that comes apart part by part as you scroll, and a",
				"numbered parts list. Engines are named by maker and model code, in plain text; the site",
				"uses no logos or brand styling. Figures come from published sources; values the sources",
				"do not give are marked as estimated. Independent technical archive, not affiliated with",
				"any manufacturer.",
				"",
				"## Engines",
				"",
				`- [Subaru FA20: Water-cooled flat four](${SITE_ORIGIN}/engines/fa20): flat 4, bore 86 × stroke 86 mm, 1998 cc, 2012–2021. A square flat four. Fitted to BRZ, Toyota 86.`,
				"",
				"## Data",
				"",
				"- [Engine definitions](https://github.com/paveg/enginebay/tree/main/engines): one JSON file per engine, the source of every drawing and figure",
				"- [Engine schema](https://github.com/paveg/enginebay/blob/main/src/engines/schema.ts): the valibot schema each file must pass at build time",
				"",
				"## Optional",
				"",
				`- [Sitemap](${SITE_ORIGIN}/sitemap.xml)`,
				"- [Source code](https://github.com/paveg/enginebay): MIT licensed",
				"",
			].join("\n"),
		);
	});
});
