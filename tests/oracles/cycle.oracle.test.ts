import fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import {
	EXHAUST_PEAK,
	INTAKE_PEAK,
	PISTON_CYCLE_DEG,
	ROTOR_CYCLE_DEG,
	STROKES,
	VALVE_OPEN_DEG,
	clearanceMm,
	rotorShaftDeg,
	slotStroke,
	strokeAt,
	strokeStart,
	valveLift,
} from "../../src/lib/cycle";
import { oracle } from "./oracle";

const STROKE_NAMES = ["intake", "compression", "power", "exhaust"] as const;
const name = (i: number) => STROKE_NAMES[i] ?? "none";

type Crank = { strokeMm: number; rodMm: number; deg: number };

const cranks: fc.Arbitrary<Crank> = fc
	.record({
		strokeMm: fc.integer({ min: 400, max: 1200 }).map((n) => n / 10),
		rodRatio: fc.integer({ min: 140, max: 250 }).map((n) => n / 100),
		deg: fc.integer({ min: -1440, max: 2879 }).map((n) => n / 2 + 0.25),
	})
	.map(({ strokeMm, rodRatio, deg }) => ({ strokeMm, rodMm: strokeMm * rodRatio, deg }));

const crownFromCrank = (c: Crank, deg: number) => {
	const r = c.strokeMm / 2;
	const a = (deg / 180) * Math.PI;
	const sideways = r * Math.sin(a);
	return r * Math.cos(a) + Math.sqrt(c.rodMm * c.rodMm - sideways * sideways);
};

const below = (deg: number, period: number) => {
	let d = deg;
	while (d < 0) {
		d += period;
	}
	while (d >= period) {
		d -= period;
	}
	return d;
};

type Valve = { deg: number; peak: number };

const valves: fc.Arbitrary<Valve> = fc.record({
	deg: fc.integer({ min: -2880, max: 2880 }).map((n) => n / 4),
	peak: fc.constantFrom(INTAKE_PEAK, EXHAUST_PEAK),
});

const liftModel = ({ deg, peak }: Valve) => {
	const ahead = below(deg - peak, PISTON_CYCLE_DEG);
	const apart = Math.min(ahead, PISTON_CYCLE_DEG - ahead);
	return apart < VALVE_OPEN_DEG / 2
		? (1 + Math.cos((2 * Math.PI * apart) / VALVE_OPEN_DEG)) / 2
		: 0;
};

type Point = readonly [number, number];

type Rotor = { radiusMm: number; eccentricityMm: number; t: number };

const rotors: fc.Arbitrary<Rotor> = fc
	.record({
		radiusMm: fc.integer({ min: 800, max: 1300 }).map((n) => n / 10),
		ratio: fc.integer({ min: 10, max: 18 }).map((n) => n / 100),
		t: fc.integer({ min: -1080, max: 3239 }).map((n) => n + 0.5),
	})
	.map(({ radiusMm, ratio, t }) => ({ radiusMm, eccentricityMm: radiusMm * ratio, t }));

const trackedChamber = (r: Rotor, shaftDeg: number): Array<Point> => {
	const from = (shaftDeg * Math.PI) / 540;
	const pts: Array<Point> = [];
	for (let k = 0; k <= 240; k++) {
		const t = from + (2 * Math.PI * k) / 3 / 240;
		pts.push([
			r.eccentricityMm * Math.cos(3 * t) + r.radiusMm * Math.cos(t),
			r.eccentricityMm * Math.sin(3 * t) + r.radiusMm * Math.sin(t),
		]);
	}
	return pts;
};

const area = (pts: ReadonlyArray<Point>) => {
	let sum = 0;
	pts.forEach(([x1, y1], i) => {
		const [x2, y2] = pts[(i + 1) % pts.length] ?? [x1, y1];
		sum += x1 * y2 - x2 * y1;
	});
	return Math.abs(sum) / 2;
};

const meanY = (pts: ReadonlyArray<Point>) => pts.reduce((s, [, y]) => s + y, 0) / pts.length;

type Firing = { slots: number; cycle: number; deg: number };

const countStrokes = (h: Firing, upTo: number) => {
	const counts = [0, 0, 0, 0];
	for (let slot = 0; slot < upTo; slot++) {
		const stroke = slotStroke(h.deg, slot, h.slots, h.cycle);
		counts[stroke] = (counts[stroke] ?? 0) + 1;
	}
	return counts;
};

describe("working cycle laws", () => {
	it("CY0 names the strokes in order and peaks each valve 110 degrees from overlap TDC", () => {
		expect(STROKES).toEqual(["Intake", "Compression", "Power", "Exhaust"]);
		expect([INTAKE_PEAK, EXHAUST_PEAK]).toEqual([110, 610]);
	});

	oracle({
		id: "CY1",
		law: "a piston draws away from the head exactly in its intake and power strokes",
		histories: cranks,
		run: (c) => name(strokeAt(c.deg, PISTON_CYCLE_DEG)).replace(/^(compression|exhaust)$/, "in"),
		model: (c) =>
			crownFromCrank(c, c.deg + 0.1) < crownFromCrank(c, c.deg)
				? ("out" as const)
				: ("in" as const),
		check: (actual, expected) => {
			expect(expected === "out" ? ["intake", "power"] : ["in"]).toContain(actual);
		},
		calibrations: [
			{ name: "strokes a half turn late", corrupt: (_e, c) => name(strokeAt(c.deg + 180, 720)) },
			{ name: "a two-stroke count", corrupt: (_e, c) => name(strokeAt(c.deg * 2, 720)) },
		],
	});

	oracle({
		id: "CY2",
		law: "a valve lifts fully at its peak, eases shut either side, and stays shut outside its window",
		histories: valves,
		run: (v) => valveLift(v.deg, v.peak),
		model: liftModel,
		check: (actual, expected) => {
			expect(actual).toBeCloseTo(expected, 9);
		},
		calibrations: [
			{
				name: "a valve a crank turn late",
				corrupt: (_e, v) => liftModel({ ...v, deg: v.deg + 360 }),
			},
			{
				name: "a valve held open twice as long",
				corrupt: (_e, v) => liftModel({ ...v, deg: v.peak + (v.deg - v.peak) / 2 }),
			},
		],
	});

	oracle({
		id: "CY3",
		law: "the inlet valve opens in the intake stroke and the exhaust valve in the exhaust stroke",
		histories: fc.integer({ min: 0, max: 719 }).map((deg) => deg + 0.5),
		run: (deg) => ({
			inlet: valveLift(deg, INTAKE_PEAK) > 0.5,
			exhaust: valveLift(deg, EXHAUST_PEAK) > 0.5,
		}),
		model: (deg) => ({
			inlet: STROKE_NAMES[strokeAt(deg, PISTON_CYCLE_DEG)] === "intake",
			exhaust: STROKE_NAMES[strokeAt(deg, PISTON_CYCLE_DEG)] === "exhaust",
		}),
		check: (actual, expected) => {
			expect(actual.inlet && !expected.inlet).toBe(false);
			expect(actual.exhaust && !expected.exhaust).toBe(false);
		},
		calibrations: [
			{ name: "valves swapped", corrupt: (e) => ({ inlet: e.exhaust, exhaust: e.inlet }) },
			{ name: "an inlet valve open all cycle", corrupt: (e) => ({ ...e, inlet: true }) },
		],
	});

	oracle({
		id: "CY4",
		law: "the drawn rotor chamber grows in intake and power and shrinks in compression and exhaust",
		histories: rotors,
		run: (r) => name(strokeAt(r.t, ROTOR_CYCLE_DEG)),
		model: (r) => {
			const s = rotorShaftDeg(r.t);
			const grows = area(trackedChamber(r, s + 0.25)) > area(trackedChamber(r, s - 0.25));
			const portSide = meanY(trackedChamber(r, s)) > 0;
			if (grows) {
				return portSide ? "intake" : "power";
			}
			return portSide ? "exhaust" : "compression";
		},
		calibrations: [
			{ name: "phases a stroke late", corrupt: (_e, r) => name(strokeAt(r.t - 270, 1080)) },
			{ name: "a chamber on the wrong face", corrupt: (_e, r) => name(strokeAt(r.t + 360, 1080)) },
		],
	});

	oracle({
		id: "CY5",
		law: "each stroke starts where the cycle has turned through as many quarters",
		histories: fc.record({
			stroke: fc.integer({ min: 0, max: 3 }),
			cycle: fc.constantFrom(PISTON_CYCLE_DEG, ROTOR_CYCLE_DEG),
			into: fc.integer({ min: 0, max: 99 }).map((n) => n / 100),
		}),
		run: (h) => ({
			start: strokeStart(h.stroke, h.cycle),
			within: strokeAt(strokeStart(h.stroke, h.cycle) + (h.into * h.cycle) / 4, h.cycle),
		}),
		model: (h) => {
			let start = 0;
			for (let i = 0; i < h.stroke; i++) {
				start += h.cycle / 4;
			}
			return { start, within: h.stroke };
		},
		calibrations: [
			{
				name: "strokes of a third of the cycle",
				corrupt: (e, h) => ({ ...e, start: (h.stroke * h.cycle) / 3 }),
			},
			{
				name: "a start one stroke late",
				corrupt: (e, h) => ({ ...e, start: e.start + h.cycle / 4 }),
			},
		],
	});

	oracle({
		id: "CY6",
		law: "an even-firing engine always has a quarter of its cylinders, rounded either way, in each stroke",
		histories: fc.record({
			slots: fc.constantFrom(2, 3, 4, 5, 6, 8, 10, 12),
			cycle: fc.constantFrom(PISTON_CYCLE_DEG, ROTOR_CYCLE_DEG),
			deg: fc.integer({ min: -1000, max: 3000 }).map((n) => n + 0.5),
		}),
		run: (h) => countStrokes(h, h.slots),
		model: (h) => ({ low: Math.floor(h.slots / 4), high: Math.ceil(h.slots / 4), total: h.slots }),
		check: (counts, e) => {
			expect(counts.reduce((a, b) => a + b, 0)).toBe(e.total);
			for (const c of counts) {
				expect(c >= e.low && c <= e.high).toBe(true);
			}
		},
		calibrations: [
			{ name: "every cylinder in the same stroke", corrupt: (e) => [e.total, 0, 0, 0] },
			{ name: "a cylinder left out", corrupt: (_e, h) => countStrokes(h, h.slots - 1) },
		],
	});

	oracle({
		id: "CY7",
		law: "the clearance volume makes the cylinder's largest volume the compression ratio times its smallest",
		histories: fc.record({
			strokeMm: fc.integer({ min: 400, max: 1200 }).map((n) => n / 10),
			compression: fc.integer({ min: 70, max: 160 }).map((n) => n / 10),
		}),
		run: (h) =>
			(h.strokeMm + clearanceMm(h.strokeMm, h.compression)) /
			clearanceMm(h.strokeMm, h.compression),
		model: (h) => h.compression,
		check: (actual, expected) => {
			expect(actual).toBeCloseTo(expected, 9);
		},
		calibrations: [
			{ name: "a ratio one too high", corrupt: (e) => e + 1 },
			{ name: "the swept volume alone", corrupt: (e) => e - 1 },
		],
	});

	oracle({
		id: "CY8",
		law: "each later slot in the firing order starts its intake one even interval after the slot before",
		histories: fc.record({
			slots: fc.constantFrom(2, 3, 4, 6, 8, 10, 12),
			slot: fc.integer({ min: 0, max: 11 }),
			cycle: fc.constantFrom(PISTON_CYCLE_DEG, ROTOR_CYCLE_DEG),
			deg: fc.integer({ min: -1000, max: 3000 }).map((n) => n + 0.5),
		}),
		run: (h) => slotStroke(h.deg, h.slot % h.slots, h.slots, h.cycle),
		model: (h) => {
			let since = h.deg - ((h.slot % h.slots) * h.cycle) / h.slots;
			while (since < 0) {
				since += h.cycle;
			}
			while (since >= h.cycle) {
				since -= h.cycle;
			}
			return Math.floor((since * 4) / h.cycle);
		},
		check: (actual, expected) => {
			expect(name(actual)).toBe(name(expected));
		},
		calibrations: [
			{ name: "one stroke late", corrupt: (e) => (e + 1) % 4 },
			{ name: "slot ignored", corrupt: (_e, h) => strokeAt(h.deg, h.cycle) },
		],
	});
});
