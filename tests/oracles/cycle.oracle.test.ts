import fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import {
	EXHAUST_PEAK,
	INTAKE_PEAK,
	PISTON_CYCLE_DEG,
	ROTOR_CYCLE_DEG,
	STROKES,
	VALVE_OPEN_DEG,
	rotorShaftDeg,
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
});
