import fc from "fast-check";
import { describe, expect } from "vite-plus/test";
import { sectionLayout } from "../../src/lib/section";
import { oracle } from "./oracle";

const engines = fc
	.record({
		boreMm: fc.integer({ min: 500, max: 1300 }).map((n) => n / 10),
		strokeMm: fc.integer({ min: 400, max: 1300 }).map((n) => n / 10),
		rodRatio: fc.integer({ min: 14, max: 22 }).map((n) => n / 10),
		angle: fc.double({ min: 0, max: Math.PI * 4, noNaN: true }),
	})
	.map((h) => ({ ...h, rodMm: h.strokeMm * h.rodRatio }));

const pinFromCrank = (h: { strokeMm: number; rodMm: number; angle: number }) => {
	const r = h.strokeMm / 2;
	const px = r * Math.cos(h.angle);
	const py = r * Math.sin(h.angle);
	let lo = px;
	let hi = px + h.rodMm;
	for (let i = 0; i < 200; i += 1) {
		const mid = (lo + hi) / 2;
		if ((mid - px) ** 2 + py ** 2 < h.rodMm ** 2) {
			lo = mid;
		} else {
			hi = mid;
		}
	}
	return lo;
};
const close = (a: number, b: number) => {
	expect(Math.abs(a - b)).toBeLessThan(1e-6);
};

describe("section drawing (src/lib/section)", () => {
	oracle({
		id: "XL1",
		law: "the bore dimension spans the bore and the stroke dimension spans the stroke",
		histories: engines,
		run: (h) => {
			const s = sectionLayout(h.boreMm, h.strokeMm, h.rodMm, h.angle);
			return [s.boreDim.y.to - s.boreDim.y.from, s.strokeDim.x.to - s.strokeDim.x.from];
		},
		model: (h) => [h.boreMm, h.strokeMm],
		check: (a, e) => {
			close(a[0] ?? Number.NaN, e[0] ?? 0);
			close(a[1] ?? Number.NaN, e[1] ?? 0);
		},
		calibrations: [
			{ name: "the radius for the bore", corrupt: (e) => [(e[0] ?? 0) / 2, e[1] ?? 0] },
			{ name: "the crank radius for the stroke", corrupt: (e) => [e[0] ?? 0, (e[1] ?? 0) / 2] },
		],
	});

	oracle({
		id: "XL2",
		law: "the rod keeps its length: the piston pin sits one rod length from the crank pin",
		histories: engines,
		run: (h) => sectionLayout(h.boreMm, h.strokeMm, h.rodMm, h.angle).pinX,
		model: pinFromCrank,
		check: (a, e) => {
			expect(Math.abs(a - e)).toBeLessThan(1e-6);
		},
		calibrations: [
			{
				name: "a pin that ignores the rod angle",
				corrupt: (_e, h) => (h.strokeMm / 2) * Math.cos(h.angle) + h.rodMm + 1,
			},
		],
	});

	oracle({
		id: "XL3",
		law: "the crown stays inside the barrel and moves only between its dead centres",
		histories: engines,
		run: (h) => {
			const s = sectionLayout(h.boreMm, h.strokeMm, h.rodMm, h.angle);
			return {
				inTravel: s.crownX >= s.crownTravel.from - 1e-9 && s.crownX <= s.crownTravel.to + 1e-9,
				skirtInCase: s.crownX - s.piston.length > 0,
				crownInBarrel: s.crownTravel.to < s.cylinder.to,
				barrelClearsCrank: s.cylinder.from > s.crankRadius,
			};
		},
		model: () => ({
			inTravel: true,
			skirtInCase: true,
			crownInBarrel: true,
			barrelClearsCrank: true,
		}),
		calibrations: [
			{ name: "a crown past top dead centre", corrupt: (e) => ({ ...e, inTravel: false }) },
		],
	});
});
