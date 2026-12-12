import fc from "fast-check";
import { describe, expect } from "vite-plus/test";
import { housing, rotaryDisplacementCc, rotorPhases, rotorPose } from "../../src/lib/rotary";
import type { Point } from "../../src/lib/rotary";
import { oracle } from "./oracle";

const rotors = fc.record({
	radiusMm: fc.integer({ min: 600, max: 1500 }).map((n) => n / 10),
	ratio: fc.integer({ min: 10, max: 18 }).map((n) => n / 100),
	shaftDeg: fc.integer({ min: -7200, max: 7200 }).map((n) => n / 10),
	widthMm: fc.integer({ min: 400, max: 1200 }).map((n) => n / 10),
	count: fc.integer({ min: 1, max: 4 }),
});

const shape = (h: { radiusMm: number; ratio: number }) => ({
	radiusMm: h.radiusMm,
	eccentricityMm: h.radiusMm * h.ratio,
});

const distance = ([ax, ay]: Point, [bx, by]: Point) => Math.hypot(ax - bx, ay - by);

const nearest = (p: Point, curve: ReadonlyArray<Point>) => {
	let best = Infinity;
	for (const q of curve) {
		best = Math.min(best, distance(p, q));
	}
	return best;
};

const DENSE = 7200;

const shoelace = (pts: ReadonlyArray<Point>) => {
	let sum = 0;
	for (let i = 0; i < pts.length; i++) {
		const [x1, y1] = pts[i] ?? [0, 0];
		const [x2, y2] = pts[(i + 1) % pts.length] ?? [0, 0];
		sum += x1 * y2 - x2 * y1;
	}
	return Math.abs(sum) / 2;
};

const chamberArea = (r: { radiusMm: number; eccentricityMm: number }, shaftDeg: number) => {
	const a = (shaftDeg * Math.PI) / 180 / 3;
	const pts: Array<Point> = [];
	for (let k = 0; k <= 400; k++) {
		const t = a + ((Math.PI * 2) / 3) * (k / 400);
		pts.push([
			r.eccentricityMm * Math.cos(3 * t) + r.radiusMm * Math.cos(t),
			r.eccentricityMm * Math.sin(3 * t) + r.radiusMm * Math.sin(t),
		]);
	}
	return shoelace(pts);
};

describe("rotary engine geometry (src/lib/rotary)", { timeout: 30_000 }, () => {
	oracle({
		id: "RL1",
		law: "all three rotor tips ride on the housing at every shaft angle",
		histories: rotors,
		run: (h) => {
			const r = shape(h);
			const curve = housing(r, DENSE);
			return rotorPose(r, h.shaftDeg).apexes.map((p) => nearest(p, curve));
		},
		model: (h) =>
			[0, 0, 0].map(() => (Math.PI * 2 * (h.radiusMm + h.radiusMm * h.ratio * 3)) / DENSE),
		check: (actual, limit) => {
			expect(actual.every((d, i) => d <= (limit[i] ?? 0))).toBe(true);
		},
		calibrations: [
			{
				name: "a tip that leaves the housing",
				corrupt: (e, h) => e.map((x) => x + h.radiusMm * 0.05),
			},
		],
	});

	oracle({
		id: "RL2",
		law: "the rotor turns a third of the shaft, so one shaft turn moves each tip to the next tip's place",
		histories: rotors,
		run: (h) => {
			const r = shape(h);
			const now = rotorPose(r, h.shaftDeg);
			const later = rotorPose(r, h.shaftDeg + 360);
			return {
				turn: Math.round((later.turnDeg - now.turnDeg) * 1e6),
				moved: later.apexes.map((p, i) => distance(p, now.apexes[(i + 1) % 3] ?? [0, 0])),
			};
		},
		model: () => ({ turn: 120e6, moved: [0, 0, 0] }),
		check: (a, e) => {
			expect(a.turn === e.turn && a.moved.every((d) => d < 1e-6)).toBe(true);
		},
		calibrations: [
			{ name: "a rotor locked to the shaft", corrupt: (e) => ({ ...e, turn: 360e6 }) },
			{ name: "a tip that stays put", corrupt: (e) => ({ ...e, moved: [1, 0, 0] }) },
		],
	});

	oracle({
		id: "RL3",
		law: "each chamber sweeps the gap between its largest and smallest volume, rounded down to whole cc, once per rotor",
		histories: rotors,
		run: (h) => rotaryDisplacementCc(h.count, shape(h), h.widthMm),
		model: (h) => {
			const r = shape(h);
			let lo = Infinity;
			let hi = -Infinity;
			for (let d = 0; d < 1080; d += 0.5) {
				const area = chamberArea(r, d) * h.widthMm;
				lo = Math.min(lo, area);
				hi = Math.max(hi, area);
			}
			return (h.count * (hi - lo)) / 1000;
		},
		check: (actual, swept, h) => {
			expect(actual).toBeLessThanOrEqual(swept + 0.2 * h.count);
			expect(actual).toBeGreaterThan(swept - 1.02 * h.count);
		},
		calibrations: [
			{ name: "one rotor short", corrupt: (e, h) => Math.floor((e * (h.count - 1)) / h.count) },
			{ name: "rounded up", corrupt: (e, h) => Math.ceil(e / h.count + 1) * h.count },
		],
		numRuns: 40,
	});

	oracle({
		id: "RL4",
		law: "rotors sit evenly round the shaft",
		histories: fc.integer({ min: 1, max: 6 }),
		run: (n) => rotorPhases(n),
		model: (n) => {
			const out = [0];
			while (out.length < n) {
				out.push((out.at(-1) ?? 0) + 360 / n);
			}
			return out;
		},
		calibrations: [{ name: "rotors all in step", corrupt: (e) => e.map(() => 0) }],
	});
});
