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
	startsWith,
	url,
	minLength,
	strictObject,
	variant,
	string,
} from "valibot";
import type { InferOutput } from "valibot";
import { firesAtTopDeadCentre, radialLayout } from "../lib/cylinders";
import { displacementCc, isFiringOrder } from "../lib/engine";

const positive = pipe(number(), finite(), gtValue(0));
const count = pipe(number(), integer(), minValue(1));
const year = pipe(number(), integer(), minValue(1876), maxValue(2100));

const PISTON_SPOTS = ["case", "crank", "rod", "piston", "cylinder", "head", "cam"] as const;
const ROTOR_SPOTS = ["housing", "rotor", "shaft"] as const;
const CAM_DRIVES = ["crank", "intermediate", "shaft"] as const;
export const UNSOURCED_TRAITS = ["valvesPerCylinder", "plugsPerCylinder", "lubrication"] as const;
const SECTION_SPOTS = [...PISTON_SPOTS, ...ROTOR_SPOTS] as const;
export const STAGE_PARTS = [
	"case",
	"sump",
	"crank",
	"rod",
	"piston",
	"barrel",
	"head",
	"cam",
	"intake",
	"exhaust",
	"shroud",
	"fan",
	"belt",
	"valves",
	"camshaft",
	"camdrive",
	"pushrods",
	"supercharger",
	"propeller",
] as const;

const PART_SHAPES = [
	"intercooler",
	"coil",
	"distributor",
	"injector",
	"throttle",
	"plug",
	"flywheel",
	"turbo",
	"follower",
	"gear",
	"catalyst",
	"silencer",
	"articulated",
	"forked",
	"carburettor",
] as const;

const PART_ROLES = [
	"case",
	"head",
	"crank",
	"rod",
	"piston",
	"rotor",
	"valvetrain",
	"intake",
	"fuel",
	"ignition",
	"exhaust",
	"cooling",
	"oil",
	"drive",
] as const;

const partSchema = strictObject({
	item: count,
	name: pipe(string(), nonEmpty()),
	role: picklist(PART_ROLES),
	qty: count,
	section: optional(picklist(SECTION_SPOTS)),
	stage: optional(picklist(STAGE_PARTS)),
	shape: optional(picklist(PART_SHAPES)),
	note: optional(pipe(string(), nonEmpty(), maxLength(110))),
	ja: strictObject({
		name: pipe(string(), nonEmpty()),
		note: optional(pipe(string(), nonEmpty(), maxLength(110))),
	}),
});

const sourceSchema = strictObject({
	publisher: pipe(string(), nonEmpty(), maxLength(40)),
	title: pipe(string(), nonEmpty(), maxLength(80)),
	url: pipe(string(), url(), startsWith("https://")),
	lang: optional(pipe(string(), regex(/^[a-z]{2}$/))),
});

const common = {
	slug: pipe(string(), regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)),
	name: pipe(string(), nonEmpty()),
	code: pipe(string(), nonEmpty()),
	maker: pipe(string(), nonEmpty(), maxLength(30)),
	cars: pipe(array(pipe(string(), nonEmpty(), maxLength(40))), nonEmpty(), maxLength(5)),
	summary: pipe(string(), nonEmpty(), maxLength(160)),
	ja: strictObject({
		maker: pipe(string(), nonEmpty(), maxLength(30)),
		name: pipe(string(), nonEmpty()),
		summary: pipe(string(), nonEmpty(), maxLength(160)),
		cars: pipe(array(pipe(string(), nonEmpty(), maxLength(40))), nonEmpty(), maxLength(5)),
	}),
	cooling: picklist(["air", "water"]),
	turbo: optional(picklist(["single", "twin-scroll", "parallel", "sequential"])),
	compression: pipe(positive, minValue(1)),
	years: strictObject({ from: year, to: optional(year) }),
	parts: pipe(array(partSchema), nonEmpty()),
	sources: pipe(array(sourceSchema), minLength(1)),
};

const pistonEngine = strictObject({
	...common,
	layout: picklist(["flat", "inline", "v", "radial"]),
	induction: optional(picklist(["natural", "turbo", "supercharged"]), "natural"),
	cylinders: pipe(count, maxValue(18)),
	rows: optional(picklist([1, 2])),
	numbering: optional(picklist(["halves", "alternate"]), "halves"),
	bankAngleDeg: optional(pipe(positive, maxValue(180))),
	estimated: optional(array(picklist(["firingOrder", "rodMm", ...UNSOURCED_TRAITS])), []),
	valvesPerCylinder: picklist([2, 4]),
	follower: picklist(["bucket", "rocker"]),
	valvetrain: optional(picklist(["overhead-cam", "pushrod"]), "overhead-cam"),
	camsPerHead: optional(picklist([1, 2]), 2),
	camDrive: optional(picklist(CAM_DRIVES), "crank"),
	rods: optional(picklist(["side-by-side", "fork-blade"]), "side-by-side"),
	valveLift: optional(picklist(["fixed", "switched"]), "fixed"),
	injection: picklist(["port", "direct", "dual", "carburettor"]),
	plugsPerCylinder: optional(picklist([1, 2]), 1),
	lubrication: optional(picklist(["wet", "dry"]), "wet"),
	exhaustManifold: optional(picklist(["separate", "in-head"]), "separate"),
	boreMm: positive,
	strokeMm: positive,
	publishedCc: optional(count),
	rodMm: positive,
	firingOrder: array(count),
});

const rotaryEngine = strictObject({
	...common,
	layout: picklist(["rotary"]),
	induction: optional(picklist(["natural", "turbo"]), "natural"),
	rotors: pipe(count, maxValue(4)),
	radiusMm: positive,
	eccentricityMm: positive,
	rotorWidthMm: positive,
});

const laidOut = pipe(
	variant("layout", [pistonEngine, rotaryEngine]),
	check(
		(e) => e.layout === "rotary" || (e.layout === "radial") === (e.rows !== undefined),
		"rows (1 or 2) is required for a radial engine and only for one",
	),
	check(
		(e) => e.layout !== "radial" || (e.cylinders / (e.rows ?? 1)) % 2 === 1,
		"a four-stroke radial fires every other cylinder, so each row needs an odd number: set cylinders to an odd multiple of rows",
	),
	check(
		(e) =>
			e.layout !== "radial" ||
			firesAtTopDeadCentre(radialLayout(e.cylinders, e.rows ?? 1, e.firingOrder, e.boreMm)),
		"a radial's firingOrder must follow its throws: each next cylinder is the one a throw reaches 720 / cylinders degrees later (1-3-5-...-2-4-... for one row)",
	),
	check(
		(e) => e.layout === "rotary" || (e.layout === "radial") === (e.valvetrain === "pushrod"),
		"pushrods are drawn only on a radial, and a radial only with them: set valvetrain to match the layout",
	),
	check(
		(e) =>
			e.layout === "rotary" ||
			e.layout === "v" ||
			(e.layout === "radial") === (e.induction === "supercharged"),
		"a gear-driven supercharger is drawn only on a radial or a V, and a radial only with one: set induction to match the layout",
	),
	check(
		(e) =>
			e.layout !== "v" ||
			(e.induction === "supercharged") === e.parts.some((p) => p.stage === "propeller"),
		"a supercharged V is drawn as an aero engine, its blower where a car's flywheel goes: give it a part with stage propeller, and give no other V one",
	),
	check(
		(e) => e.layout === "rotary" || e.layout === "v" || e.rods === "side-by-side",
		"fork-and-blade rods join two facing cylinders on one crank pin: leave rods out except on a V",
	),
);

export const engineSchema = pipe(
	laidOut,
	check(
		(e) => e.layout === "rotary" || isFiringOrder(e.firingOrder, e.cylinders),
		"firingOrder must use each cylinder once",
	),
	check(
		(e) => e.ja.cars.length === e.cars.length,
		"ja.cars translates cars one for one: give every car its Japanese name, in the same order",
	),
	check(
		(e) => e.parts.every((p) => (p.note === undefined) === (p.ja.note === undefined)),
		"a part's ja.note translates its note: give one exactly when the part has a note",
	),
	check(
		(e) => e.parts.every((p) => p.shape === undefined || p.stage !== undefined),
		"a part's shape is drawn in its stage group: give a part with a shape a stage",
	),
	check(
		(e) => e.parts.every((p) => p.section !== "cam" || p.stage === "camshaft"),
		"the section's cam turns: point the cam spot at the camshaft (stage camshaft), not its cover or housing",
	),
	check(
		(e) => e.layout === "rotary" || e.camsPerHead === 2 || e.follower === "rocker",
		"one cam per head reaches both valves only through rockers: set follower to rocker",
	),
	check(
		(e) => e.layout === "rotary" || (e.layout === "v") === (e.bankAngleDeg !== undefined),
		"bankAngleDeg is required for a V engine and only for one",
	),
	check(
		(e) => (e.induction === "turbo") === (e.turbo !== undefined),
		"turbo (single, twin-scroll, parallel or sequential) is required for a turbo engine and only for one",
	),
	check(
		(e) =>
			e.layout === "rotary" ||
			e.publishedCc === undefined ||
			Math.abs(e.publishedCc - displacementCc(e.cylinders, e.boreMm, e.strokeMm)) <= 1,
		"publishedCc must be within 1 cc of bore and stroke: it only settles the maker's rounding",
	),
	check(
		(e) => e.layout === "flat" || e.layout === "rotary" || e.exhaustManifold === "separate",
		"exhaustManifold in-head is drawn only for a flat engine: leave it out on inline and V engines",
	),
	check(
		(e) => e.years.to === undefined || e.years.from <= e.years.to,
		"years.from must not be after years.to",
	),
	check(
		(e) => e.layout === "rotary" || e.rodMm > e.strokeMm / 2,
		"rodMm must be longer than the crank radius",
	),
	check(
		(e) => e.layout !== "rotary" || e.eccentricityMm < e.radiusMm / 3,
		"eccentricityMm must be under a third of radiusMm",
	),
	check(
		(e) => new Set(e.parts.map((p) => p.item)).size === e.parts.length,
		"parts must not repeat an item number",
	),
	check((e) => {
		const spots = e.parts.flatMap((p) => (p.section === undefined ? [] : [p.section]));
		return new Set(spots).size === spots.length;
	}, "parts must not point two items at one section spot"),
	check((e) => {
		const family: ReadonlyArray<string> = e.layout === "rotary" ? ROTOR_SPOTS : PISTON_SPOTS;
		return e.parts.every((p) => p.section === undefined || family.includes(p.section));
	}, "a part's section spot must be drawn for this engine: piston spots on a piston engine, rotor spots on a rotary"),
);

export type Engine = InferOutput<typeof engineSchema>;
export type PistonEngine = Extract<Engine, { layout: "flat" | "inline" | "v" | "radial" }>;
export type RotaryEngine = Extract<Engine, { layout: "rotary" }>;
export type Part = InferOutput<typeof partSchema>;
export type Source = InferOutput<typeof sourceSchema>;
export type SectionSpot = (typeof SECTION_SPOTS)[number];
export type PistonSpot = (typeof PISTON_SPOTS)[number];
export type RotorSpot = (typeof ROTOR_SPOTS)[number];
export type StagePart = (typeof STAGE_PARTS)[number];
export type PartShape = (typeof PART_SHAPES)[number];
export type PartRole = (typeof PART_ROLES)[number];
