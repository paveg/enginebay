import fc from "fast-check";
import { describe, expect } from "vite-plus/test";
import { displacementCc, formatMm, isFiringOrder } from "../../src/lib/engine";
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
});
