import fc from "fast-check";
import { describe, expect } from "vite-plus/test";
import { FIRING_PRESSURE_RISE, GAMMA, idealPressure } from "../../src/lib/indicator";
import type { Charge } from "../../src/lib/indicator";
import { oracle } from "./oracle";

const charges: fc.Arbitrary<Charge> = fc
	.record({
		stroke: fc.integer({ min: 0, max: 3 }),
		fullest: fc.integer({ min: 200, max: 1200 }),
		ratio: fc.integer({ min: 70, max: 140 }).map((n) => n / 10),
		at: fc.integer({ min: 0, max: 1000 }).map((n) => n / 1000),
	})
	.map(({ stroke, fullest, ratio, at }) => {
		const tightest = fullest / ratio;
		return { stroke, fullest, volume: tightest + (fullest - tightest) * at };
	});

const STEPS = 4000;

const squeezeFromFullest = (fullest: number, volume: number, gamma: number) => {
	let logP = 0;
	let v = fullest;
	const dv = (volume - fullest) / STEPS;
	for (let i = 0; i < STEPS; i++) {
		logP -= (gamma * dv) / (v + dv / 2);
		v += dv;
	}
	return Math.exp(logP);
};

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-3 * Math.max(1, Math.abs(b));

describe("ideal indicator diagram (src/lib/indicator)", () => {
	oracle<Charge, number>({
		id: "IN1",
		law: "intake and exhaust sit at one atmosphere; compression squeezes the charge from bottom dead centre as pV^γ = const; firing multiplies the pressure and expansion follows the same curve",
		histories: charges,
		run: idealPressure,
		model: (c) => {
			if (c.stroke === 0 || c.stroke === 3) {
				return 1;
			}
			const squeezed = squeezeFromFullest(c.fullest, c.volume, GAMMA);
			return c.stroke === 1 ? squeezed : squeezed * FIRING_PRESSURE_RISE;
		},
		check: (a, e) => {
			expect(close(a, e)).toBe(true);
		},
		calibrations: [
			{
				name: "an isothermal squeeze (γ = 1)",
				corrupt: (_e, c) => (c.stroke === 1 || c.stroke === 2 ? c.fullest / c.volume : 1) + 1e-2,
			},
			{
				name: "a power stroke with no pressure rise on firing",
				corrupt: (e, c) =>
					c.stroke === 2 ? e / FIRING_PRESSURE_RISE : e + (c.stroke === 1 ? 0 : 1),
			},
		],
	});
});
