import fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { RING_STEP, placeBalloons, placeInGutters } from "../../src/lib/balloons";
import type { Field, Point } from "../../src/lib/balloons";
import { oracle } from "./oracle";

type History = { anchors: Array<Point>; field: Field };

const fields = fc.record({
	width: fc.integer({ min: 200, max: 1400 }),
	height: fc.integer({ min: 200, max: 900 }),
	radius: fc.integer({ min: 8, max: 20 }),
	margin: fc.integer({ min: 8, max: 30 }),
	reach: fc.integer({ min: 0, max: 60 }),
	gap: fc.integer({ min: 0, max: 8 }),
	rings: fc.integer({ min: 0, max: 4 }),
});

const histories: fc.Arbitrary<History> = fields.chain((field) =>
	fc.record({
		field: fc.constant(field),
		anchors: fc.array(
			fc.oneof(
				fc.tuple(
					fc.integer({ min: -50, max: field.width + 50 }),
					fc.integer({ min: -50, max: field.height + 50 }),
				),
				fc.constant<Point>([field.width / 2, field.height / 2]),
			),
			{ maxLength: 14 },
		),
	}),
);

const FAN = [0, 1, 2, 3].flatMap((k) => (k === 0 ? [0] : [k / 2, -k / 2])).concat(Math.PI);

const candidates = ([ax, ay]: Point, f: Field): Array<Point> => {
	const cx = f.width / 2;
	const cy = f.height / 2;
	const heading = ax === cx && ay === cy ? -Math.PI / 2 : Math.atan2(ay - cy, ax - cx);
	const out: Array<Point> = [];
	for (let ring = 0; ring < f.rings; ring++) {
		for (const t of FAN) {
			const d = f.reach + ring * RING_STEP * (2 * f.radius + f.gap);
			out.push([ax + d * Math.cos(heading + t), ay + d * Math.sin(heading + t)]);
		}
	}
	return out;
};

const inView = ([x, y]: Point, f: Field) =>
	!(x < f.margin || y < f.margin || f.width - x < f.margin || f.height - y < f.margin);

const model = ({ anchors, field }: History): Array<Point | null> => {
	const step = (rest: Array<Point>, shown: Array<Point>): Array<Point | null> => {
		const [first, ...others] = rest;
		if (first === undefined) {
			return [];
		}
		const spot = candidates(first, field).find(
			(c) =>
				inView(c, field) &&
				!shown.some(
					(s) => (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2 < (2 * field.radius + field.gap) ** 2,
				),
		);
		return spot === undefined
			? [null, ...step(others, shown)]
			: [spot, ...step(others, [...shown, spot])];
	};
	return step(anchors, []);
};

const same = (actual: Array<Point | null>, expected: Array<Point | null>) => {
	expect(actual.map((p) => p === null)).toEqual(expected.map((p) => p === null));
	for (const [i, p] of actual.entries()) {
		const e = expected[i];
		if (p !== null && e !== null && e !== undefined) {
			expect(Math.hypot(p[0] - e[0], p[1] - e[1])).toBeLessThan(1e-6);
		}
	}
};

describe("stage balloons (src/lib/balloons)", () => {
	oracle({
		id: "BL1",
		law: "each balloon takes the nearest free spot in view on rays fanning out from its anchor",
		histories,
		run: (h) => placeBalloons(h.anchors, h.field),
		model,
		check: same,
		calibrations: [
			{
				name: "balloons whose tap circle may leave the view",
				corrupt: (_, h) => model({ ...h, field: { ...h.field, margin: h.field.radius } }),
			},
			{
				name: "balloons that may overlap",
				corrupt: (_, h) =>
					h.anchors.map((a) => candidates(a, h.field).find((c) => inView(c, h.field)) ?? null),
			},
			{
				name: "balloons that may leave the view",
				corrupt: (e, h) =>
					e.map((p, i) => p ?? candidates(h.anchors[i] ?? [0, 0], h.field)[0] ?? null),
			},
			{
				name: "balloons pointing inward",
				corrupt: (e, h) =>
					e.map((p, i) => {
						const a = h.anchors[i];
						return p === null || a === undefined ? p : [2 * a[0] - p[0], 2 * a[1] - p[1]];
					}),
			},
		],
	});

	it("BL2 keeps a balloon off its anchor and drops it when nothing fits", () => {
		const field = { width: 400, height: 400, radius: 10, margin: 10, reach: 30, gap: 4, rings: 2 };
		expect(placeBalloons([[300, 200]], field)).toEqual([[330, 200]]);
		expect(placeBalloons([[200, 200]], field)).toEqual([[200, 170]]);
		expect(placeBalloons([[200, 200]], { ...field, width: 10 })).toEqual([null]);
	});

	it("BL3 lets a balloon touch the edge of the view", () => {
		const field = { width: 100, height: 100, radius: 10, margin: 10, reach: 30, gap: 0, rings: 1 };
		const edges: Array<Point> = [
			[60, 50],
			[40, 50],
			[50, 60],
			[50, 40],
		];
		expect(edges.map((a) => placeBalloons([a], field))).toEqual([
			[[90, 50]],
			[[10, 50]],
			[[50, 90]],
			[[50, 10]],
		]);
	});

	it("BL4 lets two balloons sit exactly one balloon apart", () => {
		const field = { width: 400, height: 400, radius: 10, margin: 10, reach: 20, gap: 0, rings: 1 };
		expect(
			placeBalloons(
				[
					[200, 100],
					[200, 80],
				],
				field,
			),
		).toEqual([
			[200, 80],
			[200, 60],
		]);
	});

	const tall = fields.map((f) => ({ ...f, height: f.width + f.height }));
	const gutterHistories: fc.Arbitrary<History> = tall.chain((field) =>
		fc.record({
			field: fc.constant(field),
			anchors: fc.array(
				fc.tuple(
					fc.integer({ min: 0, max: field.width }),
					fc.integer({ min: 0, max: field.height }),
				),
				{ maxLength: 30 },
			),
		}),
	);

	it("BL5 lines gutter balloons up in view, apart, in their anchors' order, upper half on top", () => {
		fc.assert(
			fc.property(gutterHistories, ({ anchors, field: f }) => {
				const spots = placeInGutters(anchors, f);
				const apart = 2 * f.radius + f.gap;
				const shown = spots.flatMap((p, i) => (p === null ? [] : [{ p, a: anchors[i] ?? [0, 0] }]));
				for (const { p } of shown) {
					expect(inView(p, f)).toBe(true);
				}
				for (const [i, s] of shown.entries()) {
					for (const t of shown.slice(i + 1)) {
						expect(Math.hypot(s.p[0] - t.p[0], s.p[1] - t.p[1])).toBeGreaterThan(apart - 1e-6);
						if (s.p[1] === t.p[1]) {
							expect(
								Math.sign(s.p[0] - t.p[0]) * Math.sign(s.a[0] - t.a[0]),
							).toBeGreaterThanOrEqual(0);
						}
					}
				}
				const ys = anchors.map((a) => a[1]).toSorted((x, y) => x - y);
				const split = ys[Math.ceil(anchors.length / 2) - 1] ?? 0;
				for (const { p, a } of shown) {
					if (a[1] < split) {
						expect(p[1]).toBeLessThan(f.height / 2);
					}
					if (a[1] > split) {
						expect(p[1]).toBeGreaterThan(f.height / 2);
					}
				}
				const perRow = Math.floor((f.width - 2 * f.margin) / apart) + 1;
				const fit = Math.ceil(anchors.length / 2) <= 2 * perRow;
				expect(spots.every((p) => p !== null)).toBe(fit || anchors.length === 0);
			}),
		);
	});

	it("BL6 puts a lone gutter balloon straight above its anchor, and a crowded side in two rows", () => {
		const field = { width: 200, height: 400, radius: 10, margin: 10, reach: 0, gap: 0, rings: 0 };
		expect(placeInGutters([[50, 100]], field)).toEqual([[50, 10]]);
		const row = Array.from({ length: 24 }, (_, i): Point => [i * 8, i < 12 ? 0 : 400]);
		const ys = new Set(placeInGutters(row, field).map((p) => p?.[1]));
		expect([...ys].toSorted((a = 0, b = 0) => a - b)).toEqual([10, 30, 370, 390]);
		expect(placeInGutters([...row, ...row], field).filter((p) => p === null)).toHaveLength(48);
	});
});
