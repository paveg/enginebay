import fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import {
	axisDeg,
	cylinderPlaces,
	firesAtTopDeadCentre,
	flatLayout,
	inlineLayout,
	pinDeg,
	pistonPose,
	opposed,
	radialLayout,
	sectionBanks,
	sinceFiring,
	vLayout,
} from "../../src/lib/cylinders";
import type { Numbering, Rods } from "../../src/lib/cylinders";
import { oracle } from "./oracle";

const shuffled = (n: number) =>
	fc.shuffledSubarray(
		Array.from({ length: n }, (_, i) => i + 1),
		{ minLength: n, maxLength: n },
	);

const engines = fc
	.constantFrom(2, 4, 6, 8, 12)
	.chain((cylinders) =>
		fc.record({
			cylinders: fc.constant(cylinders),
			order: shuffled(cylinders),
			boreMm: fc.integer({ min: 600, max: 1200 }).map((n) => n / 10),
			strokeMm: fc.integer({ min: 500, max: 1100 }).map((n) => n / 10),
			rodRatio: fc.integer({ min: 15, max: 22 }).map((n) => n / 10),
			numbering: fc.constantFrom<Numbering>("halves", "alternate"),
		}),
	)
	.map((h) => ({ ...h, rodMm: h.strokeMm * h.rodRatio }));

const gaps = (xs: Array<number>) => xs.slice(1).map((x, i) => Math.round((x - (xs[i] ?? 0)) * 1e6));

const topDeadCentre = (strokeMm: number, rodMm: number) => strokeMm / 2 + rodMm;

describe("flat engine layout (src/lib/cylinders)", () => {
	oracle({
		id: "CL1",
		law: "every cylinder reaches top dead centre exactly when its turn in the firing order comes",
		histories: engines,
		run: (h) =>
			flatLayout(h.cylinders, h.order, h.boreMm, h.numbering).map((p) =>
				Math.round(pistonPose(p, h, p.fireAtDeg).reachMm * 1e6),
			),
		model: (h) =>
			Array.from({ length: h.cylinders }, () =>
				Math.round(topDeadCentre(h.strokeMm, h.rodMm) * 1e6),
			),
		calibrations: [
			{
				name: "pins that ignore the bank",
				corrupt: (e) => e.map((v, i) => (i % 2 === 0 ? v : v - 1)),
			},
		],
	});

	oracle({
		id: "CL2",
		law: "cylinders fire evenly: one every 720 / n degrees, in the firing order",
		histories: engines,
		run: (h) => {
			const layout = flatLayout(h.cylinders, h.order, h.boreMm, h.numbering);
			return h.order.map((n) => layout.find((p) => p.n === n)?.fireAtDeg);
		},
		model: (h) => {
			const out: Array<number> = [];
			let at = 0;
			for (const _ of h.order) {
				out.push(at);
				at += 720 / h.cylinders;
			}
			return out;
		},
		calibrations: [{ name: "a 360 degree cycle", corrupt: (e) => e.map((v) => v / 2) }],
	});

	oracle({
		id: "CL3",
		law: "each bank holds half the cylinders, a bore pitch apart, the banks offset along the crank",
		histories: engines,
		run: (h) => {
			const layout = flatLayout(h.cylinders, h.order, h.boreMm, h.numbering);
			const along = (bank: number) => layout.filter((p) => p.bank === bank).map((p) => p.alongMm);
			const a = along(1);
			const b = along(-1);
			return {
				a: gaps(a),
				b: gaps(b),
				sizes: [a.length, b.length],
				centre: 0 + Math.round((a.reduce((s, x) => s + x, 0) + b.reduce((s, x) => s + x, 0)) * 1e6),
			};
		},
		model: (h) => {
			const k = h.cylinders / 2;
			const pitch = Math.round(h.boreMm * 1.22 * 1e6);
			return { a: Array(k - 1).fill(pitch), b: Array(k - 1).fill(pitch), sizes: [k, k], centre: 0 };
		},
		calibrations: [
			{
				name: "banks of unequal size",
				corrupt: (e) => ({ ...e, sizes: [(e.sizes[0] ?? 0) + 1, (e.sizes[1] ?? 0) - 1] }),
			},
		],
	});

	oracle({
		id: "CL6",
		law: "cylinder n sits at its slot in its bank: banks split in halves or alternate by number, a pitch apart, offset a third of a pitch, crank pins half a turn apart across the banks",
		histories: engines,
		run: (h) =>
			flatLayout(h.cylinders, h.order, h.boreMm, h.numbering).map((p) => ({
				n: p.n,
				bank: p.bank as number,
				along: Math.round(p.alongMm * 1e6),
				phase: Math.round(p.phaseDeg * 1e6),
			})),
		model: (h) => {
			const k = h.cylinders / 2;
			const pitch = h.boreMm * 1.22;
			return Array.from({ length: h.cylinders }, (_, i) => {
				const n = i + 1;
				const odd = n % 2 === 1;
				const first = h.numbering === "halves" ? n <= k : odd;
				let slot = n - 1;
				if (h.numbering === "halves" && !first) {
					slot = n - 1 - k;
				}
				if (h.numbering === "alternate") {
					slot = odd ? (n - 1) / 2 : (n - 2) / 2;
				}
				const fire = (h.order.indexOf(n) / h.cylinders) * 720;
				let phase = first ? fire : fire + 180;
				while (phase >= 360) {
					phase -= 360;
				}
				const shift = first ? -pitch / 6 : pitch / 6;
				return {
					n,
					bank: first ? 1 : -1,
					along: Math.round((pitch * slot - (pitch * (k - 1)) / 2 + shift) * 1e6),
					phase: Math.round(phase * 1e6),
				};
			});
		},
		check: (a, e) => {
			expect(
				a.map((x, i) => ({
					...x,
					along: Math.abs(x.along - (e[i]?.along ?? 0)) <= 2 ? 0 : x.along,
				})),
			).toEqual(e.map((x) => ({ ...x, along: 0 })));
		},
		calibrations: [
			{
				name: "banks offset the other way",
				corrupt: (e) => e.map((x) => ({ ...x, along: -x.along })),
			},
			{
				name: "a negative phase",
				corrupt: (e) => e.map((x) => ({ ...x, phase: x.phase - 360e6 })),
			},
		],
	});

	oracle({
		id: "CL4",
		law: "the piston pin always stays one rod length from the crank pin",
		histories: engines.chain((h) =>
			fc.record({ h: fc.constant(h), deg: fc.double({ min: 0, max: 720, noNaN: true }) }),
		),
		run: ({ h, deg }) =>
			flatLayout(h.cylinders, h.order, h.boreMm, h.numbering).map((p) => {
				const pose = pistonPose(p, h, deg);
				const dx = pose.reachMm - p.bank * pose.pinRadialMm;
				return Math.round(Math.hypot(dx, pose.pinLateralMm) * 1e6);
			}),
		model: ({ h }) => Array.from({ length: h.cylinders }, () => Math.round(h.rodMm * 1e6)),
		check: (a, e) => {
			expect(a.every((v, i) => Math.abs(v - (e[i] ?? 0)) <= 2)).toBe(true);
		},
		calibrations: [{ name: "a rod that stretches", corrupt: (e) => e.map((v) => v + 1000) }],
	});

	oracle({
		id: "CL5",
		law: "time since firing counts up from 0 at the cylinder's turn and wraps every 720 degrees",
		histories: fc.record({
			fire: fc.integer({ min: 0, max: 719 }),
			deg: fc.integer({ min: -2000, max: 2000 }),
		}),
		run: ({ fire, deg }) =>
			sinceFiring({ n: 1, bank: 1, alongMm: 0, phaseDeg: 0, fireAtDeg: fire, tiltDeg: 0 }, deg),
		model: ({ fire, deg }) => {
			let d = deg - fire;
			while (d < 0) {
				d += 720;
			}
			while (d >= 720) {
				d -= 720;
			}
			return d;
		},
		calibrations: [{ name: "a 360 degree wrap", corrupt: (e) => e % 360 }],
	});
});

const close = (x: number, y: number) => Math.abs(x - y) <= 2;

const inlines = fc
	.constantFrom(3, 4, 5, 6, 8)
	.chain((cylinders) =>
		fc.record({
			cylinders: fc.constant(cylinders),
			order: shuffled(cylinders),
			boreMm: fc.integer({ min: 600, max: 1200 }).map((n) => n / 10),
			strokeMm: fc.integer({ min: 500, max: 1100 }).map((n) => n / 10),
			rodRatio: fc.integer({ min: 15, max: 22 }).map((n) => n / 10),
		}),
	)
	.map((h) => ({ ...h, rodMm: h.strokeMm * h.rodRatio }));

describe("inline engine layout (src/lib/cylinders)", () => {
	oracle({
		id: "CL7",
		law: "an inline engine stands its cylinders in one row, a pitch apart, centred on the crank, each at top dead centre on its firing turn",
		histories: inlines,
		run: (h) =>
			inlineLayout(h.cylinders, h.order, h.boreMm).map((p) => ({
				n: p.n,
				bank: p.bank as number,
				along: Math.round(p.alongMm * 1e6),
				phase: Math.round(p.phaseDeg * 1e6),
				tdc: Math.round(pistonPose(p, h, p.fireAtDeg).reachMm * 1e6),
			})),
		model: (h) => {
			const pitch = h.boreMm * 1.22;
			const first = (-pitch * (h.cylinders - 1)) / 2;
			const out = [];
			for (let n = 1; n <= h.cylinders; n++) {
				let fire = 0;
				for (const m of h.order) {
					if (m === n) {
						break;
					}
					fire += 720 / h.cylinders;
				}
				out.push({
					n,
					bank: 1,
					along: Math.round((first + pitch * (n - 1)) * 1e6),
					phase: Math.round((fire >= 360 ? fire - 360 : fire) * 1e6),
					tdc: Math.round((h.strokeMm / 2 + h.rodMm) * 1e6),
				});
			}
			return out;
		},
		check: (a, e) => {
			expect(
				a.every((x, i) => {
					const y = e[i];
					return (
						y !== undefined &&
						x.n === y.n &&
						x.bank === y.bank &&
						close(x.along, y.along) &&
						close(x.phase, y.phase) &&
						close(x.tdc, y.tdc)
					);
				}) && a.length === e.length,
			).toBe(true);
		},
		calibrations: [
			{
				name: "a row that starts at the crank's end",
				corrupt: (e) => e.map((x) => ({ ...x, along: x.along + 1e6 })),
			},
			{
				name: "a phase over 360 degrees",
				corrupt: (e) => e.map((x) => ({ ...x, phase: x.phase + 360e6 })),
			},
			{ name: "a missing cylinder", corrupt: (e) => e.slice(1) },
		],
	});
});

const vees = engines.chain((h) =>
	fc
		.record({
			bankAngleDeg: fc.integer({ min: 30, max: 150 }),
			rods: fc.constantFrom<Rods>("side-by-side", "fork-blade"),
		})
		.map((v) => ({ ...h, ...v })),
);

const wrap = (deg: number) => {
	let d = deg;
	while (d < 0) {
		d += 360;
	}
	while (d >= 360) {
		d -= 360;
	}
	return d;
};

describe("V engine layout (src/lib/cylinders)", () => {
	oracle({
		id: "CL8",
		law: "a V engine leans its banks the bank angle apart, either side of upright, and each crank pin points up its own bore at top dead centre",
		histories: vees,
		run: (h) =>
			vLayout(h.cylinders, h.order, h.boreMm, h.numbering, h.bankAngleDeg).map((p) => ({
				n: p.n,
				axis: Math.round(axisDeg(p) * 1e6),
				pinAtFiring: Math.round(wrap(pinDeg(p) + p.fireAtDeg) * 1e6),
				tdc: Math.round(pistonPose(p, h, p.fireAtDeg).reachMm * 1e6),
			})),
		model: (h) => {
			const out = [];
			for (let n = 1; n <= h.cylinders; n++) {
				const leftHalf = h.numbering === "halves" ? n <= h.cylinders / 2 : n % 2 === 1;
				const axis = leftHalf ? 90 - h.bankAngleDeg / 2 : 90 + h.bankAngleDeg / 2;
				out.push({
					n,
					axis: Math.round(axis * 1e6),
					pinAtFiring: Math.round(axis * 1e6),
					tdc: Math.round((h.strokeMm / 2 + h.rodMm) * 1e6),
				});
			}
			return out;
		},
		check: (a, e) => {
			expect(
				a.length === e.length &&
					a.every((x, i) => {
						const y = e[i];
						return (
							y !== undefined &&
							x.n === y.n &&
							close(x.axis, y.axis) &&
							close(x.pinAtFiring, y.pinAtFiring) &&
							close(x.tdc, y.tdc)
						);
					}),
			).toBe(true);
		},
		calibrations: [
			{
				name: "banks that lie flat",
				corrupt: (e) => e.map((x) => ({ ...x, axis: x.axis > 90e6 ? 180e6 : 0 })),
			},
			{
				name: "a pin that ignores the lean",
				corrupt: (e, h) =>
					e.map((x) => ({ ...x, pinAtFiring: x.pinAtFiring - (90 - h.bankAngleDeg / 2) * 1e6 })),
			},
			{ name: "a short stroke", corrupt: (e) => e.map((x) => ({ ...x, tdc: x.tdc - 1e6 })) },
		],
	});

	oracle({
		id: "CL9",
		law: "a V engine pairs its banks a little apart along the crank, in line on fork-and-blade rods, a pitch between neighbours on one bank",
		histories: vees,
		run: (h) =>
			vLayout(h.cylinders, h.order, h.boreMm, h.numbering, h.bankAngleDeg, h.rods).map((p) =>
				Math.round(p.alongMm * 1e6),
			),
		model: (h) => {
			const pitch = h.boreMm * 1.22;
			const k = h.cylinders / 2;
			const out = [];
			for (let n = 1; n <= h.cylinders; n++) {
				const leftHalf = h.numbering === "halves" ? n <= k : n % 2 === 1;
				const slot = h.numbering === "halves" ? (n - 1) % k : Math.floor((n - 1) / 2);
				const apart = h.rods === "fork-blade" ? 0 : pitch * 0.1;
				const shift = leftHalf ? apart : -apart;
				out.push(Math.round(((slot - (k - 1) / 2) * pitch + shift) * 1e6));
			}
			return out;
		},
		check: (a, e) => {
			expect(a.length === e.length && a.every((x, i) => close(x, e[i] ?? Number.NaN))).toBe(true);
		},
		calibrations: [
			{
				name: "banks a millimetre out",
				corrupt: (e, h) => e.map((x, i) => x - (i < h.cylinders / 2 ? 1 : -1) * 1e6),
			},
			{
				name: "a row shifted by a pitch",
				corrupt: (e, h) => e.map((x) => x + h.boreMm * 1.22 * 1e6),
			},
		],
	});
});

type Places = ReturnType<typeof flatLayout>;
type Paired = { kind: "flat" | "v" | "inline"; places: Places };

const pairs: fc.Arbitrary<Paired> = fc.oneof(
	engines.map((h) => ({
		kind: "flat" as const,
		places: flatLayout(h.cylinders, h.order, h.boreMm, h.numbering),
	})),
	vees.map((h) => ({
		kind: "v" as const,
		places: vLayout(h.cylinders, h.order, h.boreMm, h.numbering, h.bankAngleDeg),
	})),
	inlines.map((h) => ({
		kind: "inline" as const,
		places: inlineLayout(h.cylinders, h.order, h.boreMm),
	})),
);

type BankView = { n: number; pinGap: number; axisGap: number };
type Section = { opposed: boolean; banks: ReadonlyArray<BankView> };

const sameTurn = (x: number, y: number) => close(x, y) || close(Math.abs(x - y), 360e6);

const modelBanks = (places: Places): ReadonlyArray<BankView> => {
	let one = places[0];
	for (const p of places) {
		if (p.n === 1) {
			one = p;
		}
	}
	if (one === undefined) {
		return [];
	}
	let best = null;
	let bestGap = Number.POSITIVE_INFINITY;
	for (const p of places) {
		const gap = Math.abs(p.alongMm - one.alongMm);
		if (p.bank !== one.bank && gap < bestGap) {
			best = p;
			bestGap = gap;
		}
	}
	const own = { n: 1, pinGap: 0, axisGap: 0 };
	if (best === null) {
		return [own];
	}
	return [
		own,
		{
			n: best.n,
			pinGap: Math.round(wrap(pinDeg(best) - pinDeg(one)) * 1e6),
			axisGap: Math.round(wrap(axisDeg(best) - axisDeg(one)) * 1e6),
		},
	];
};

const withSecond = (e: Section, change: (b: BankView) => BankView): Section => ({
	...e,
	banks: e.banks.map((b, i) => (i === 0 ? b : change(b))),
});

describe("section banks (src/lib/cylinders)", () => {
	oracle<Paired, Section>({
		id: "CL10",
		law: "the section draws cylinder 1 and, on a two-bank engine, the nearest cylinder across the crank, turned and timed so its crank pin sits where the crankshaft puts it; only a flat engine's banks are opposed",
		histories: pairs,
		run: ({ places }) => {
			const banks = sectionBanks(places);
			return {
				opposed: opposed(banks),
				banks: banks.map((b) => ({
					n: b.n,
					pinGap: Math.round(wrap(b.axisDeg - b.offsetDeg) * 1e6),
					axisGap: Math.round(wrap(b.axisDeg) * 1e6),
				})),
			};
		},
		model: ({ kind, places }) => ({ opposed: kind === "flat", banks: modelBanks(places) }),
		check: (a, e) => {
			expect(a.opposed).toBe(e.opposed);
			expect(
				a.banks.length === e.banks.length &&
					a.banks.every((x, i) => {
						const y = e.banks[i];
						return (
							y !== undefined &&
							x.n === y.n &&
							sameTurn(x.pinGap, y.pinGap) &&
							sameTurn(x.axisGap, y.axisGap)
						);
					}),
			).toBe(true);
		},
		calibrations: [
			{
				name: "a partner on the same bank",
				corrupt: (e, { places }) =>
					withSecond(e, (b) => ({
						...b,
						n: places.find((p) => p.n !== 1 && p.bank === places[0]?.bank)?.n ?? 1,
					})),
			},
			{
				name: "a partner timed by its own pin, not the crank's",
				corrupt: (e) => withSecond(e, (b) => ({ ...b, pinGap: b.pinGap + 180e6 })),
			},
			{
				name: "a second bank drawn on the first bank's axis",
				corrupt: (e) => withSecond(e, (b) => ({ ...b, axisGap: 0 })),
			},
			{
				name: "a second bank drawn on an inline engine",
				corrupt: (e) => ({ ...e, banks: [...e.banks, { n: 2, pinGap: 0, axisGap: 0 }] }),
			},
			{ name: "a V called opposed", corrupt: (e) => ({ ...e, opposed: true }) },
		],
	});
});

type Spec = Parameters<typeof cylinderPlaces>[0];

const specs: fc.Arbitrary<Spec> = engines.chain((h) =>
	fc
		.record({
			layout: fc.constantFrom<Spec["layout"]>("flat", "inline", "v", "radial"),
			bankAngleDeg: fc.option(fc.integer({ min: 30, max: 150 }), { nil: undefined }),
			rows: fc.option(fc.constantFrom(1, 2), { nil: undefined }),
			rods: fc.option(fc.constantFrom<Rods>("side-by-side", "fork-blade"), { nil: undefined }),
		})
		.map(({ layout, bankAngleDeg, rows, rods }) => ({
			layout,
			cylinders: h.cylinders,
			firingOrder: h.order,
			boreMm: h.boreMm,
			numbering: h.numbering,
			bankAngleDeg,
			rows,
			rods,
		})),
);

describe("cylinder places by layout (src/lib/cylinders)", () => {
	oracle<Spec, ReturnType<typeof cylinderPlaces>>({
		id: "CL11",
		law: "an engine's cylinders are placed by its own layout; a V given no bank angle is drawn at 90° and given no rods with its rods side by side, a radial given no rows in one row",
		histories: specs,
		run: cylinderPlaces,
		model: (s) => {
			if (s.layout === "radial") {
				return radialLayout(s.cylinders, s.rows ?? 1, s.firingOrder, s.boreMm);
			}
			return s.layout === "inline"
				? inlineLayout(s.cylinders, s.firingOrder, s.boreMm)
				: s.layout === "flat"
					? flatLayout(s.cylinders, s.firingOrder, s.boreMm, s.numbering)
					: vLayout(
							s.cylinders,
							s.firingOrder,
							s.boreMm,
							s.numbering,
							s.bankAngleDeg ?? 90,
							s.rods ?? "side-by-side",
						);
		},
		calibrations: [
			{
				name: "a radial with no rows given two",
				corrupt: (e, s) =>
					s.layout === "radial" && s.rows === undefined
						? radialLayout(s.cylinders, 2, s.firingOrder, s.boreMm)
						: e,
			},
			{
				name: "every engine placed inline",
				corrupt: (_e, s) => inlineLayout(s.cylinders, s.firingOrder, s.boreMm),
			},
			{
				name: "fork-and-blade rods placed side by side",
				corrupt: (e, s) =>
					s.layout === "v" && s.rods === "fork-blade"
						? vLayout(s.cylinders, s.firingOrder, s.boreMm, s.numbering, s.bankAngleDeg ?? 90)
						: e,
			},
			{
				name: "a V with no angle laid flat",
				corrupt: (e, s) =>
					s.layout === "v" && s.bankAngleDeg === undefined
						? vLayout(s.cylinders, s.firingOrder, s.boreMm, s.numbering, 180)
						: e,
			},
		],
	});
});

type Radial = {
	rows: number;
	cylinders: number;
	boreMm: number;
	strokeMm: number;
	rodMm: number;
	order: ReadonlyArray<number>;
};

const radialAngle = (n: number, cylinders: number) => ((n - 1) * 360) / cylinders;

const throwAt = (n: number, rows: number) => ((n - 1) % rows) * 180;

const atTdc = (h: Pick<Radial, "rows" | "cylinders">, n: number, crankDeg: number) =>
	Math.abs(wrap(radialAngle(n, h.cylinders) - throwAt(n, h.rows) - crankDeg + 180) - 180) < 1e-6;

const steppedOrder = (h: Pick<Radial, "rows" | "cylinders">): Array<number> =>
	Array.from({ length: h.cylinders }, (_, k) => {
		const ready = Array.from({ length: h.cylinders }, (_, i) => i + 1).filter((n) =>
			atTdc(h, n, (k * 720) / h.cylinders),
		);
		return ready.find((n) => (n - 1) % h.rows === k % h.rows) ?? ready[0] ?? 0;
	});

const radials: fc.Arbitrary<Radial> = fc
	.record({
		rows: fc.constantFrom(1, 2),
		perRow: fc.constantFrom(3, 5, 7, 9),
		boreMm: fc.integer({ min: 1000, max: 1600 }).map((n) => n / 10),
		strokeMm: fc.integer({ min: 1000, max: 1800 }).map((n) => n / 10),
		rodRatio: fc.integer({ min: 15, max: 22 }).map((n) => n / 10),
	})
	.map(({ rows, perRow, rodRatio, ...h }) => {
		const shape = { rows, cylinders: rows * perRow };
		return { ...h, ...shape, rodMm: h.strokeMm * rodRatio, order: steppedOrder(shape) };
	});

type RadialView = { n: number; axis: number; along: number; pin: number; tdc: number };

describe("radial layout (src/lib/cylinders)", () => {
	oracle<Radial, ReadonlyArray<RadialView>>({
		id: "CL12",
		law: "a radial spaces each row's cylinders evenly, numbered clockwise from the top of the rear row, odd numbers behind and even in front, a row gap apart; each row has its own throw, half a turn from the other, and every cylinder reaches TDC when its turn in the firing order comes",
		histories: radials,
		run: (h) =>
			radialLayout(h.cylinders, h.rows, h.order, h.boreMm).map((p) => ({
				n: p.n,
				axis: Math.round(wrap(axisDeg(p)) * 1e6),
				along: Math.round(p.alongMm * 1e6),
				pin: Math.round(wrap(pinDeg(p)) * 1e6),
				tdc: Math.round(pistonPose(p, h, p.fireAtDeg).reachMm * 1e6),
			})),
		model: (h) =>
			Array.from({ length: h.cylinders }, (_, i) => {
				const n = i + 1;
				const rear = h.rows === 1 || n % 2 === 1;
				return {
					n,
					axis: Math.round(wrap(radialAngle(n, h.cylinders)) * 1e6),
					along: Math.round((h.rows === 1 ? 0 : rear ? 0.775 : -0.775) * h.boreMm * 1e6),
					pin: Math.round(wrap(throwAt(n, h.rows)) * 1e6),
					tdc: Math.round(topDeadCentre(h.strokeMm, h.rodMm) * 1e6),
				};
			}),
		check: (a, e) => {
			expect(
				a.length === e.length &&
					a.every((x, i) => {
						const y = e[i];
						return (
							y !== undefined &&
							x.n === y.n &&
							sameTurn(x.axis, y.axis) &&
							close(x.along, y.along) &&
							sameTurn(x.pin, y.pin) &&
							close(x.tdc, y.tdc)
						);
					}),
			).toBe(true);
		},
		calibrations: [
			{
				name: "rows that are not staggered",
				corrupt: (e, h) =>
					e.map((x) =>
						h.rows === 2 && x.n % 2 === 0 ? { ...x, axis: x.axis - (180 / h.cylinders) * 2e6 } : x,
					),
			},
			{
				name: "both rows on one throw",
				corrupt: (e) => e.map((x) => ({ ...x, pin: 0 })),
			},
			{
				name: "the front row behind",
				corrupt: (e) => e.map((x) => ({ ...x, along: -x.along + 1 })),
			},
			{
				name: "a cylinder that fires off its dead centre",
				corrupt: (e) => e.map((x, i) => (i === 1 ? { ...x, tdc: x.tdc - 1e6 } : x)),
			},
		],
	});

	const orders = radials.chain((h) =>
		fc.oneof(
			fc.constant(h),
			shuffled(h.cylinders).map((order) => ({ ...h, order })),
		),
	);

	oracle<Radial, boolean>({
		id: "CL13",
		law: "a radial's firing order fires every cylinder at TDC only when each next cylinder is the one its row's throw reaches 720 / n degrees later",
		histories: orders,
		run: (h) => firesAtTopDeadCentre(radialLayout(h.cylinders, h.rows, h.order, h.boreMm)),
		model: (h) => h.order.every((n, k) => atTdc(h, n, (k * 720) / h.cylinders)),
		calibrations: [
			{ name: "every order", corrupt: () => true },
			{ name: "no order", corrupt: () => false },
		],
	});

	it("CL14 fires the Sakae's two-row 14 in the usual order 1-10-5-14-9-4-13-8-3-12-7-2-11-6", () =>
		expect(steppedOrder({ rows: 2, cylinders: 14 })).toEqual([
			1, 10, 5, 14, 9, 4, 13, 8, 3, 12, 7, 2, 11, 6,
		]));
});
