import fc from "fast-check";
import { describe, expect } from "vite-plus/test";
import {
	bindUnits,
	displacementCc,
	formatMm,
	formatRatio,
	isFiringOrder,
	layoutLabel,
	spelledCount,
	yearRange,
} from "../../src/lib/engine";
import { oracle } from "./oracle";

const dimensions = fc.record({
	cylinders: fc.integer({ min: 1, max: 16 }),
	boreMm: fc.integer({ min: 300, max: 1500 }).map((n) => n / 10),
	strokeMm: fc.integer({ min: 300, max: 1500 }).map((n) => n / 10),
});

const sliceVolume = (boreMm: number, strokeMm: number): number => {
	const r = boreMm / 20;
	let sum = 0;
	for (let i = 0; i < 1000; i += 1) {
		sum += Math.PI * r * r * (strokeMm / 10 / 1000);
	}
	return sum;
};

describe("engine maths (src/lib/engine)", () => {
	oracle({
		id: "EL1",
		law: "displacement is the swept volume of every cylinder, in whole cc",
		histories: dimensions,
		run: (h) => displacementCc(h.cylinders, h.boreMm, h.strokeMm),
		model: (h) => h.cylinders * sliceVolume(h.boreMm, h.strokeMm),
		check: (actual, expected) => {
			expect(Math.abs(actual - expected)).toBeLessThanOrEqual(0.5001);
		},
		calibrations: [
			{ name: "the radius taken for the diameter", corrupt: (e) => e * 4 },
			{ name: "one cylinder short", corrupt: (e, h) => (e * (h.cylinders - 1)) / h.cylinders - 1 },
			{ name: "litres for cc", corrupt: (e) => e / 1000 },
		],
	});

	const orders = fc.integer({ min: 1, max: 12 }).chain((n) =>
		fc.record({
			cylinders: fc.constant(n),
			order: fc.oneof(
				fc.shuffledSubarray(
					Array.from({ length: n }, (_, i) => i + 1),
					{ minLength: n, maxLength: n },
				),
				fc.array(fc.integer({ min: -1, max: n + 1 }), { maxLength: n + 1 }),
				fc
					.shuffledSubarray(
						Array.from({ length: n }, (_, i) => i + 1),
						{ minLength: n, maxLength: n },
					)
					.map((o) => [...o, o[0] ?? 1]),
				fc
					.tuple(
						fc.shuffledSubarray(
							Array.from({ length: n }, (_, i) => i + 1),
							{ minLength: n, maxLength: n },
						),
						fc.constantFrom(0, n + 1),
					)
					.map(([o, out]) => o.with(-1, out)),
			),
		}),
	);

	oracle({
		id: "EL2",
		law: "a firing order names every cylinder exactly once",
		histories: orders,
		run: (h) => isFiringOrder(h.order, h.cylinders),
		model: (h) =>
			JSON.stringify(h.order.toSorted((a, b) => a - b)) ===
			JSON.stringify(Array.from({ length: h.cylinders }, (_, i) => i + 1)),
		calibrations: [
			{ name: "any order of the right length", corrupt: (_e, h) => h.order.length === h.cylinders },
			{ name: "always true", corrupt: () => true },
		],
	});

	oracle({
		id: "EL3",
		law: "lengths print in millimetres with one decimal",
		histories: fc.integer({ min: 0, max: 99_999 }),
		run: (n) => formatMm(n / 10),
		model: (n) => `${Math.floor(n / 10)}.${n % 10}`,
		calibrations: [
			{ name: "no decimal", corrupt: (_e, n) => String(Math.round(n / 10)) },
			{ name: "two decimals", corrupt: (_e, n) => (n / 10).toFixed(2) },
		],
	});

	oracle({
		id: "EL4",
		law: "a year range shows both years, or 'present' while the engine is still built",
		histories: fc.record({
			from: fc.integer({ min: 1876, max: 2100 }),
			to: fc.option(fc.integer({ min: 1876, max: 2100 }), { nil: undefined }),
		}),
		run: (h) => yearRange(h.to === undefined ? { from: h.from } : h),
		model: (h) => [String(h.from), h.to === undefined ? "present" : String(h.to)].join("\u2013"),
		calibrations: [
			{ name: "a hyphen for the en dash", corrupt: (e) => e.replace("\u2013", "-") },
			{
				name: "an empty end",
				corrupt: (e) => e.replace("present", "") + (e.includes("present") ? "" : "?"),
			},
		],
	});
	oracle({
		id: "EL5",
		law: "a compression ratio prints with one decimal, then ' : 1'",
		histories: fc.integer({ min: 50, max: 250 }),
		run: (n) => formatRatio(n / 10),
		model: (n) => `${Math.floor(n / 10)}.${n % 10} : 1`,
		calibrations: [
			{ name: "a whole ratio without its decimal", corrupt: (e) => e.replace(".0 :", " :") },
			{ name: "no spaces around the colon", corrupt: (e) => e.replace(" : ", ":") },
		],
	});

	const layouts = fc.oneof(
		fc.record({
			layout: fc.constantFrom("flat" as const, "inline" as const, "v" as const),
			cylinders: fc.integer({ min: 1, max: 16 }),
		}),
		fc.record({ layout: fc.constant("rotary" as const), rotors: fc.integer({ min: 1, max: 4 }) }),
		fc.record({
			layout: fc.constant("radial" as const),
			cylinders: fc.integer({ min: 3, max: 18 }),
			rows: fc.constantFrom(1, 2),
		}),
	);
	const WORD = { flat: "Flat ", inline: "Inline ", v: "V" } as const;

	oracle({
		id: "EL6",
		law: "a layout reads Flat 6, Inline 4, V10, 2-rotor, Radial 9 or Two-row radial 14",
		histories: layouts,
		run: (h) => layoutLabel(h),
		model: (h) => {
			if (h.layout === "rotary") {
				return `${h.rotors}-rotor`;
			}
			if (h.layout === "radial") {
				return `${h.rows === 2 ? "Two-row radial" : "Radial"} ${h.cylinders}`;
			}
			return `${WORD[h.layout]}${h.cylinders}`;
		},
		calibrations: [
			{
				name: "Radial for a two-row radial",
				corrupt: (e) => e.replace("Two-row radial", "Radial"),
			},
			{ name: "a space inside V10", corrupt: (e) => e.replace(/^V(\d)/, "V $1") },
			{ name: "Rotary 2 for 2-rotor", corrupt: (e) => e.replace(/^(\d+)-rotor$/, "Rotary $1") },
			{ name: "Straight for Inline", corrupt: (e) => e.replace("Inline", "Straight") },
		],
	});

	const NAMES =
		"zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(
			" ",
		);

	oracle({
		id: "EL7",
		law: "a count starts a sentence as a capitalised word up to twenty, digits past that",
		histories: fc.integer({ min: 0, max: 25 }),
		run: (n) => spelledCount(n),
		model: (n) => {
			const w = NAMES[n];
			return w === undefined ? `${n}` : w.charAt(0).toUpperCase() + w.slice(1);
		},
		calibrations: [
			{ name: "digits for small counts", corrupt: (e, n) => (n <= 20 ? String(n) : e) },
			{ name: "lower case", corrupt: (e) => e.toLowerCase() + (/\d/.test(e) ? "x" : "") },
		],
	});
	const phrases = fc.array(
		fc.oneof(
			fc.constantFrom("a", "bore", "at", "of", "mm", "cc", "rpm", "mmHg", "ccs", "·"),
			fc.integer({ min: 0, max: 9999 }).map(String),
		),
		{ maxLength: 8 },
	);

	oracle({
		id: "EL8",
		law: "a number never wraps away from its mm, cc or rpm, and no line starts with a separator dot",
		histories: phrases,
		run: (words) => bindUnits(words.join(" ")),
		model: (words) =>
			words
				.map((w, i) =>
					i > 0 &&
					(w === "·" || (["mm", "cc", "rpm"].includes(w) && /\d$/.test(words[i - 1] ?? "")))
						? `\u00a0${w}`
						: i > 0
							? ` ${w}`
							: w,
				)
				.join(""),
		calibrations: [
			{ name: "plain spaces kept", corrupt: (_e, words) => words.join(" ") },
			{ name: "a dot left free to start a line", corrupt: (e) => e.replaceAll("\u00a0·", " ·") },
			{
				name: "a unit bound inside a longer word",
				corrupt: (e) => e.replaceAll(/(\d) (mmHg|ccs)/g, "$1\u00a0$2"),
			},
		],
	});
});
