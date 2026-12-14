import fc from "fast-check";
import { describe } from "vite-plus/test";
import { llmsTxt } from "../../src/lib/llms";
import type { LlmsEngine } from "../../src/lib/llms";
import { SITE_ORIGIN } from "../../src/lib/site";
import { oracle } from "./oracle";

const word = fc.string({
	unit: fc.constantFrom("a", "Z", "0", "-", " ", "é"),
	minLength: 1,
	maxLength: 8,
});

const engine: fc.Arbitrary<LlmsEngine> = fc.record({
	slug: fc.string({ unit: fc.constantFrom("a", "b", "1", "-"), minLength: 1, maxLength: 6 }),
	code: word,
	maker: word,
	cars: fc.array(word, { minLength: 1, maxLength: 3 }),
	name: word,
	summary: word,
	layout: word,
	displacementCc: fc.integer({ min: 1, max: 9999 }),
	years: fc.record({
		from: fc.integer({ min: 1900, max: 2030 }),
		to: fc.integer({ min: 1900, max: 2030 }),
	}),
});

const engineLines = (text: string): Array<string> => {
	const lines = text.split("\n");
	const start = lines.indexOf("## Engines") + 2;
	const end = lines.indexOf("", start);
	return lines.slice(start, end);
};

describe("llms.txt laws (src/lib/llms)", () => {
	oracle({
		id: "LTL1",
		law: "the Engines section has one link line per engine, in order, each to its own page",
		histories: fc.array(engine, { maxLength: 8 }),
		run: (h) => engineLines(llmsTxt(h)).map((l) => /\]\(([^)]*)\)/.exec(l)?.[1] ?? ""),
		model: (h) => h.map((e) => `${SITE_ORIGIN}/engines/${e.slug}`),
		calibrations: [
			{ name: "the last engine dropped", corrupt: (e) => (e.length > 0 ? e.slice(0, -1) : ["x"]) },
			{
				name: "relative links",
				corrupt: (e) => (e.length > 0 ? e.map((u) => u.slice(SITE_ORIGIN.length)) : ["x"]),
			},
		],
	});
});
