import {
	array,
	check,
	finite,
	gtValue,
	integer,
	maxLength,
	maxValue,
	minValue,
	nonEmpty,
	number,
	optional,
	picklist,
	pipe,
	regex,
	strictObject,
	string,
} from "valibot";
import type { InferOutput } from "valibot";
import { isFiringOrder } from "../lib/engine";

const positive = pipe(number(), finite(), gtValue(0));
const count = pipe(number(), integer(), minValue(1));
const year = pipe(number(), integer(), minValue(1876), maxValue(2100));

export const SECTION_SPOTS = ["case", "crank", "rod", "piston", "cylinder", "head", "cam"] as const;

export const partSchema = strictObject({
	item: count,
	name: pipe(string(), nonEmpty()),
	qty: count,
	section: optional(picklist(SECTION_SPOTS)),
});

export const engineSchema = pipe(
	strictObject({
		slug: pipe(string(), regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)),
		name: pipe(string(), nonEmpty()),
		code: pipe(string(), nonEmpty()),
		summary: pipe(string(), nonEmpty(), maxLength(160)),
		layout: picklist(["flat", "inline", "v"]),
		cooling: picklist(["air", "water"]),
		induction: optional(picklist(["natural", "turbo"]), "natural"),
		cylinders: pipe(count, maxValue(16)),
		numbering: optional(picklist(["halves", "alternate"]), "halves"),
		bankAngleDeg: optional(pipe(positive, maxValue(180))),
		estimated: optional(array(picklist(["firingOrder", "rodMm"])), []),
		valvesPerCylinder: pipe(count, maxValue(5)),
		boreMm: positive,
		strokeMm: positive,
		rodMm: positive,
		compression: pipe(positive, minValue(1)),
		firingOrder: array(count),
		years: strictObject({ from: year, to: year }),
		parts: pipe(array(partSchema), nonEmpty()),
	}),
	check(
		(e) => isFiringOrder(e.firingOrder, e.cylinders),
		"firingOrder must use each cylinder once",
	),
	check(
		(e) => (e.layout === "v") === (e.bankAngleDeg !== undefined),
		"bankAngleDeg is required for a V engine and only for one",
	),
	check((e) => e.years.from <= e.years.to, "years.from must not be after years.to"),
	check((e) => e.rodMm > e.strokeMm / 2, "rodMm must be longer than the crank radius"),
	check(
		(e) => new Set(e.parts.map((p) => p.item)).size === e.parts.length,
		"parts must not repeat an item number",
	),
	check((e) => {
		const spots = e.parts.flatMap((p) => (p.section === undefined ? [] : [p.section]));
		return new Set(spots).size === spots.length;
	}, "parts must not point two items at one section spot"),
);

export type Engine = InferOutput<typeof engineSchema>;
export type Part = InferOutput<typeof partSchema>;
export type SectionSpot = (typeof SECTION_SPOTS)[number];
