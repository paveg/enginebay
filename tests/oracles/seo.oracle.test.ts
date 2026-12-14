import fc from "fast-check";
import { describe, expect } from "vite-plus/test";
import { SITE_ORIGIN } from "../../src/lib/site";
import { engineDescription, engineGraph, engineTitle, indexGraph, jsonLd } from "../../src/lib/seo";
import type { EngineFacts } from "../../src/lib/seo";
import { oracle } from "./oracle";

const text = fc.string({
	unit: fc.constantFrom("a", "Z", " ", "<", "/", ">", "!", "-", "script", '"', "\\", "é", " "),
	maxLength: 12,
});
const json: fc.Arbitrary<unknown> = fc.letrec((tie) => ({
	value: fc.oneof(
		{ depthSize: "small" },
		text,
		fc.integer(),
		fc.boolean(),
		fc.array(tie("value"), { maxLength: 3 }),
		fc.dictionary(text, tie("value"), { maxKeys: 3 }),
	),
})).value;

const slug = fc.stringMatching(/^[a-z0-9]{1,4}(-[a-z0-9]{1,4}){0,2}$/);
const code = fc.stringMatching(/^[0-9A-Z]{1,4}(-[0-9A-Z]{1,4})?$/);
const maker = fc.constantFrom("Toyota", "BMW", "Mercedes-Benz");
const piston = fc.record({
	boreMm: fc.integer({ min: 50, max: 110 }),
	strokeMm: fc.integer({ min: 50, max: 110 }),
	firingOrder: fc.array(fc.integer({ min: 1, max: 12 }), { minLength: 1, maxLength: 12 }),
});
const facts: fc.Arbitrary<EngineFacts> = fc
	.record({
		slug,
		code,
		maker,
		cars: fc.array(fc.constantFrom("BRZ", "Supra (A80)", "911 (993)"), {
			minLength: 1,
			maxLength: 3,
		}),
		name: fc.constantFrom("Square flat four", "Twin-rotor rotary"),
		summary: fc.constantFrom("A short line.", "Another line, with a comma."),
		layout: fc.constantFrom("inline-6", "flat-4", "V-10", "2-rotor rotary"),
		displacementCc: fc.integer({ min: 500, max: 9000 }),
		compression: fc.constantFrom(8.5, 10, 12.5),
		years: fc.constant({ from: 1990, to: 2000 }),
		piston: fc.option(piston, { nil: undefined }),
	})
	.map(({ piston: p, ...rest }) => (p === undefined ? rest : { ...rest, piston: p }));

const thousands = (n: number): string => {
	const digits = String(n);
	return digits.length > 3 ? `${digits.slice(0, -3)},${digits.slice(-3)}` : digits;
};

describe("seo laws", () => {
	oracle({
		id: "SEL1",
		law: "JSON-LD reads back as the same data and never holds a raw '<'",
		histories: json,
		run: (h) => jsonLd(h),
		model: (h) => h,
		check: (actual, expected) => {
			expect(actual.includes("<")).toBe(false);
			expect(JSON.parse(actual)).toEqual(expected);
		},
		calibrations: [
			{
				name: "plain JSON.stringify",
				corrupt: (e) => `${JSON.stringify(e)}${JSON.stringify(e).includes("<") ? "" : "<"}`,
			},
			{ name: "a dropped value", corrupt: () => '{"x":1}' },
		],
	});

	oracle({
		id: "SEL2",
		law: "the description leads with maker and code, then layout, cc, bore × stroke, compression and firing order, then the cars, before the summary",
		histories: facts,
		run: (h) => engineDescription(h),
		model: (h) => {
			let out = h.maker + " " + h.code + ` specs: ${h.layout}, ${thousands(h.displacementCc)} cc`;
			const p = h.piston;
			if (p) {
				out += `, bore ${p.boreMm} × stroke ${p.strokeMm} mm`;
			}
			out += `, ${h.compression}:1`;
			if (p) {
				out += `, firing order ${p.firingOrder.map(String).join("-")}`;
			}
			return `${out}. Fitted to ${h.cars.join(", ")}. ${h.summary}`;
		},
		calibrations: [
			{ name: "the name before the code", corrupt: (e, h) => e.replace(h.code, h.name) },
			{ name: "no maker", corrupt: (e, h) => e.replace(`${h.maker} `, "") },
			{ name: "no cars", corrupt: (e) => e.replace(/ Fitted to [^.]*\./, "") },
			{ name: "no bore and stroke", corrupt: (e) => `${e.replace(/, bore [^,]*mm/, "")}.` },
		],
	});

	oracle({
		id: "SEL3",
		law: "the index lists every engine once, numbered from 1, linked under the site origin",
		histories: fc.uniqueArray(fc.record({ slug, code, maker, name: fc.constant("Engine") }), {
			selector: (e) => e.slug,
			maxLength: 8,
		}),
		run: (h) =>
			indexGraph(h).mainEntity.itemListElement.map((i) => [i.position, i.url, i.name] as const),
		model: (h) => {
			const out: Array<readonly [number, string, string]> = [];
			for (let i = 0; i < h.length; i++) {
				const e = h[i];
				if (e !== undefined) {
					out.push([i + 1, `${SITE_ORIGIN}/engines/${e.slug}`, engineTitle(e)]);
				}
			}
			return out;
		},
		calibrations: [
			{ name: "numbered from 0", corrupt: (e) => e.map(([p, u, n]) => [p - 1, u, n] as const) },
			{ name: "relative URLs", corrupt: (e) => e.map(([p, , n]) => [p, "/x", n] as const) },
		],
	});

	oracle({
		id: "SEL4",
		law: "an engine page's article and breadcrumb both point at its own URL, titled by maker and code",
		histories: facts,
		run: (h) => {
			const [article, crumbs] = engineGraph(h)["@graph"];
			return {
				headline: article.headline,
				url: article.url,
				description: article.description,
				trail: crumbs.itemListElement.map((i) => [i.position, i.name, i.item] as const),
			};
		},
		model: (h) => ({
			headline: `${h.maker} ${h.code} engine: ${h.name}`,
			url: SITE_ORIGIN + "/engines/" + h.slug,
			description: engineDescription(h),
			trail: [
				[1, "Engines", SITE_ORIGIN + "/"] as const,
				[2, `${h.maker} ${h.code}`, SITE_ORIGIN + "/engines/" + h.slug] as const,
			],
		}),
		calibrations: [
			{ name: "the name as headline", corrupt: (e, h) => ({ ...e, headline: h.name }) },
			{
				name: "a breadcrumb to the index only",
				corrupt: (e) => ({ ...e, trail: e.trail.slice(0, 1) }),
			},
		],
	});
});
