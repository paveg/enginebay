import fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { LAYOUT_ORDER, register, sheetOrder } from "../../src/lib/register";
import type { Layout } from "../../src/lib/register";
import { oracle } from "./oracle";

type Card = { id: number; layout: Layout; years: { from: number } };

const histories = fc
	.array(
		fc.record({
			layout: fc.constantFrom<Layout>("radial", "rotary", "v", "inline", "flat"),
			from: fc.integer({ min: 1990, max: 1994 }),
		}),
		{ maxLength: 12 },
	)
	.map((rows): Array<Card> =>
		rows.map((r, id) => ({ id, layout: r.layout, years: { from: r.from } })),
	);

type Row = { layout: Layout; sheet: number; id: number };

const flatten = (groups: ReturnType<typeof register<Card>>): Array<Row> =>
	groups.flatMap((g) =>
		g.entries.map((e) => ({ layout: g.layout, sheet: e.sheet, id: e.engine.id })),
	);

const RANK: Record<Layout, number> = { flat: 0, inline: 1, v: 2, rotary: 3, radial: 4 };

const model = (cards: Array<Card>): Array<Row> => {
	const before = (a: Card, b: Card) =>
		RANK[a.layout] < RANK[b.layout] ||
		(RANK[a.layout] === RANK[b.layout] &&
			(a.years.from < b.years.from || (a.years.from === b.years.from && a.id < b.id)));
	const rows: Array<Row> = [];
	for (const card of cards) {
		const sheet = cards.filter((other) => before(other, card)).length + 1;
		rows[sheet - 1] = { layout: card.layout, sheet, id: card.id };
	}
	return rows;
};

describe("register laws", () => {
	oracle({
		id: "RG1",
		law: "lists flat, inline, V, rotary, then radial, oldest first, numbering sheets 1..n down the list",
		histories,
		run: (h) => flatten(register(h)),
		model,
		calibrations: [
			{
				name: "the input order",
				corrupt: (_e, h) => h.map((c, i) => ({ layout: c.layout, sheet: i + 1, id: c.id })),
			},
			{
				name: "newest first",
				corrupt: (e) => e.toReversed().map((r, i) => ({ ...r, sheet: i + 1 })),
			},
			{
				name: "sheets counted from 0",
				corrupt: (e) => e.map((r) => ({ ...r, sheet: r.sheet - 1 })),
			},
		],
	});

	oracle({
		id: "RG2",
		law: "holds one group per layout present, never an empty one",
		histories,
		run: (h) => register(h).map((g) => [g.layout, g.entries.length] as const),
		model: (h) =>
			LAYOUT_ORDER.flatMap((l) => {
				const n = h.filter((c) => c.layout === l).length;
				return n === 0 ? [] : [[l, n] as const];
			}),
		calibrations: [
			{
				name: "every layout, empty ones too",
				corrupt: (_e, h) =>
					LAYOUT_ORDER.map((l) => [l, h.filter((c) => c.layout === l).length] as const),
			},
		],
	});

	oracle({
		id: "RG4",
		law: "puts engines in sheet order, so a page's previous and next sheets match the register",
		histories,
		run: (h) => sheetOrder(h).map((c) => c.id),
		model: (h) => model(h).map((r) => r.id),
		calibrations: [
			{ name: "file order instead of sheet order", corrupt: (_e, h) => h.map((c) => c.id) },
			{ name: "sheets reversed", corrupt: (e) => e.toReversed() },
		],
	});

	it("RG3 hands back the very engine objects it was given", () => {
		const a = { layout: "v" as const, years: { from: 2010 } };
		expect(register([a])[0]?.entries[0]?.engine).toBe(a);
	});
});
