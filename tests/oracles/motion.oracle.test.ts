import fc from "fast-check";
import { describe, expect } from "vite-plus/test";
import {
	APART_FROM,
	ASSEMBLY_SECONDS,
	ASSEMBLY_STEP,
	EXPLODE_FROM,
	EXPLODE_TO,
	NUMBERED_FROM,
	NUMBERED_FULL,
	SLOW_FRAME_MS,
	arrival,
	balloonsAt,
	chapterAt,
	damp,
	explodeAt,
	restAfter,
	scrollProgress,
} from "../../src/lib/motion";
import { oracle } from "./oracle";

const near = (actual: number, expected: number) => {
	expect(Math.abs(actual - expected)).toBeLessThan(1e-9);
};

const scrolls = fc.oneof(
	fc.record({
		top: fc.integer({ min: -4000, max: 4000 }),
		height: fc.integer({ min: 0, max: 4000 }),
		viewport: fc.integer({ min: 300, max: 1200 }),
	}),
	fc
		.record({
			top: fc.constantFrom(-1, 0, 1),
			height: fc.integer({ min: 300, max: 1200 }),
			viewport: fc.integer({ min: 300, max: 1200 }),
		})
		.map((h) => ({ ...h, height: Math.min(h.height, h.viewport) })),
);

describe("stage motion (src/lib/motion)", () => {
	oracle({
		id: "ML1",
		law: "scroll progress is the share of the section's extra height already scrolled past",
		histories: scrolls,
		run: (h) => scrollProgress(h.top, h.height, h.viewport),
		model: (h) => {
			const extra = h.height - h.viewport;
			if (extra <= 0) {
				return h.top > 0 ? 0 : 1;
			}
			const scrolled = -h.top;
			if (scrolled <= 0) {
				return 0;
			}
			return scrolled >= extra ? 1 : scrolled / extra;
		},
		check: (a, e) => {
			near(a, e);
		},
		calibrations: [
			{
				name: "progress over the whole height",
				corrupt: (_, h) => Math.min(1, Math.max(0, -h.top / Math.max(1, h.height))),
			},
			{
				name: "a short section that never finishes",
				corrupt: (e, h) => (h.height <= h.viewport ? 0 : e),
			},
		],
	});

	oracle({
		id: "ML2",
		law: "the engine is whole before the explode window, apart after it, and eases in between",
		histories: fc.integer({ min: -200, max: 1200 }).map((n) => n / 1000),
		run: explodeAt,
		model: (p) => {
			if (p <= EXPLODE_FROM) {
				return 0;
			}
			if (p >= EXPLODE_TO) {
				return 1;
			}
			const t = (p - EXPLODE_FROM) / (EXPLODE_TO - EXPLODE_FROM);
			return 3 * t * t - 2 * t * t * t;
		},
		check: (a, e) => {
			near(a, e);
		},
		calibrations: [
			{
				name: "a linear ramp",
				corrupt: (_, p) =>
					Math.min(1, Math.max(0, (p - EXPLODE_FROM) / (EXPLODE_TO - EXPLODE_FROM))),
			},
			{
				name: "an explode that starts at the top of the page",
				corrupt: (e, p) => (p < EXPLODE_FROM ? p : e),
			},
		],
	});

	oracle({
		id: "ML3",
		law: "damping closes the gap by e^-(rate dt), and two short steps equal one step of their sum",
		histories: fc.record({
			from: fc.integer({ min: -100, max: 100 }),
			to: fc.integer({ min: -100, max: 100 }),
			rate: fc.integer({ min: 1, max: 20 }),
			a: fc.integer({ min: 0, max: 100 }).map((n) => n / 1000),
			b: fc.integer({ min: 0, max: 100 }).map((n) => n / 1000),
		}),
		run: (h) => [
			damp(h.from, h.to, h.rate, h.a),
			damp(damp(h.from, h.to, h.rate, h.a), h.to, h.rate, h.b),
		],
		model: (h) => [
			h.to + (h.from - h.to) / Math.E ** (h.rate * h.a),
			h.to + (h.from - h.to) / Math.E ** (h.rate * (h.a + h.b)),
		],
		check: (a, e) => {
			near(a[0] ?? 0, e[0] ?? 0);
			near(a[1] ?? 0, e[1] ?? 0);
		},
		calibrations: [
			{
				name: "a linear step",
				corrupt: (e, h) => [
					e[0] ?? 0,
					h.from + (h.to - h.from) * Math.min(1, h.rate * (h.a + h.b)),
				],
			},
			{ name: "a step that overshoots", corrupt: (e, h) => [2 * h.to - (e[0] ?? 0), e[1] ?? 0] },
		],
	});

	oracle({
		id: "ML4",
		law: "each part waits for its turn, then lands within the assembly time and stays",
		histories: fc.record({
			step: fc.integer({ min: 0, max: 80 }).map((n) => n / 10),
			seconds: fc.integer({ min: 0, max: 4000 }).map((n) => n / 1000),
		}),
		run: (h) => arrival(h.seconds, h.step),
		model: (h) => {
			const start = h.step * ASSEMBLY_STEP;
			if (h.seconds <= start) {
				return 1;
			}
			if (h.seconds >= start + ASSEMBLY_SECONDS) {
				return 0;
			}
			const left = 1 - (h.seconds - start) / ASSEMBLY_SECONDS;
			return left * left * left;
		},
		check: (a, e) => {
			near(a, e);
		},
		calibrations: [
			{
				name: "every part flying at once",
				corrupt: (_, h) => (1 - Math.min(1, h.seconds / ASSEMBLY_SECONDS)) ** 3,
			},
			{ name: "a linear landing", corrupt: (e) => (e > 0 && e < 1 ? Math.cbrt(e) : e) },
		],
	});

	oracle({
		id: "ML5",
		law: "the captions step through three chapters as the engine comes apart, and balloons show only in the last",
		histories: fc.oneof(
			fc.integer({ min: -200, max: 1200 }).map((n) => n / 1000),
			fc.constantFrom(APART_FROM, NUMBERED_FROM, NUMBERED_FULL),
		),
		run: (x) => [chapterAt(x), balloonsAt(x)],
		model: (x) => {
			const chapter = [APART_FROM, NUMBERED_FROM].filter((start) => x >= start).length;
			if (x <= NUMBERED_FROM) {
				return [chapter, 0];
			}
			if (x >= NUMBERED_FULL) {
				return [chapter, 1];
			}
			const t = (x - NUMBERED_FROM) / (NUMBERED_FULL - NUMBERED_FROM);
			return [chapter, t * t * (3 - 2 * t)];
		},
		check: (a, e) => {
			expect(a[0]).toBe(e[0]);
			near(a[1] ?? Number.NaN, e[1] ?? 0);
		},
		calibrations: [
			{ name: "balloons from the first chapter", corrupt: (e, x) => [e[0] ?? 0, x > 0 ? 1 : 0] },
			{
				name: "a chapter that starts one step late",
				corrupt: (e, x) => [x >= NUMBERED_FROM && x < 0.9 ? 1 : (e[0] ?? 0), e[1] ?? 0],
			},
		],
	});

	oracle({
		id: "ML6",
		law: "a slow frame is followed by a rest as long as itself, so drawing leaves the page half its time",
		histories: fc.oneof(fc.integer({ min: 0, max: 2000 }), fc.constantFrom(SLOW_FRAME_MS)),
		run: restAfter,
		model: (ms) => Math.max(0, Math.sign(ms - SLOW_FRAME_MS)) * ms,
		calibrations: [
			{ name: "drawing without a rest", corrupt: () => 0 },
			{ name: "a rest after every frame", corrupt: (_, ms) => ms },
		],
	});
});
