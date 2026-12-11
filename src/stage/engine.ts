import { Group, Vector3 } from "three";
import type { Material } from "three";
import { flatLayout, inlineLayout, vLayout } from "../lib/cylinders";
import type { Numbering } from "../lib/cylinders";
import { crankcase } from "./parts/case";
import { accessories, cooling } from "./parts/cooling";
import { crankshaft } from "./parts/crank";
import { cylinders } from "./parts/cylinders";
import { exhaust, headers } from "./parts/exhaust";
import { plainExhaust, sideIntake, turboExhaust } from "./parts/inline";
import { camHousings, intake } from "./parts/top";
import { buildRotary } from "./parts/rotary";
import type { RotarySpec } from "./parts/rotary";
import { valvetrain } from "./parts/valvetrain";
import { drySump, vHeaders, valleyIntake } from "./parts/vee";
import type { Build, Built, Part, PartName } from "./rig";
import type { Role } from "./theme";

export type PistonSpec = {
	layout: "flat" | "inline" | "v";
	cylinders: number;
	numbering: Numbering;
	bankAngleDeg?: number | undefined;
	valvesPerCylinder: number;
	follower: "bucket" | "rocker";
	cooling: "air" | "water";
	induction: "natural" | "turbo";
	firingOrder: ReadonlyArray<number>;
	boreMm: number;
	strokeMm: number;
	rodMm: number;
};

export type EngineSpec = PistonSpec | RotarySpec;

export type Model = { root: Group; parts: ReadonlyArray<Part>; turn: (crankDeg: number) => void };

type Builder = (b: Build) => Built;

const X_AXIS = new Vector3(1, 0, 0);

const upright =
	(make: Builder): Builder =>
	(b) => {
		const built = make(b);
		for (const p of built.parts) {
			p.group.rotation.x = Math.PI / 2;
		}
		return built;
	};

const FLAT: Readonly<Record<PistonSpec["cooling"], ReadonlyArray<Builder>>> = {
	air: [crankcase, crankshaft, cylinders, camHousings, valvetrain, intake, exhaust, cooling],
	water: [crankcase, crankshaft, cylinders, camHousings, valvetrain, intake, headers, accessories],
};

const INLINE_EXHAUST: Readonly<Record<PistonSpec["induction"], Builder>> = {
	natural: plainExhaust,
	turbo: turboExhaust,
};

const inline = (spec: PistonSpec): ReadonlyArray<Builder> => [
	crankcase,
	crankshaft,
	cylinders,
	camHousings,
	valvetrain,
	sideIntake,
	INLINE_EXHAUST[spec.induction],
	upright(accessories),
];

const VEE: ReadonlyArray<Builder> = [
	crankcase,
	drySump,
	crankshaft,
	cylinders,
	camHousings,
	valvetrain,
	valleyIntake,
	vHeaders,
	accessories,
];

const INLINE_DROP: Partial<Record<PartName, number>> = { crank: 2.0, rod: 1.1 };

const placesOf = (spec: PistonSpec) => {
	if (spec.layout === "inline") {
		return inlineLayout(spec.cylinders, spec.firingOrder, spec.boreMm);
	}
	if (spec.layout === "v") {
		return vLayout(
			spec.cylinders,
			spec.firingOrder,
			spec.boreMm,
			spec.numbering,
			spec.bankAngleDeg ?? 90,
		);
	}
	return flatLayout(spec.cylinders, spec.firingOrder, spec.boreMm, spec.numbering);
};

const buildersOf = (spec: PistonSpec) => {
	if (spec.layout === "inline") {
		return inline(spec);
	}
	return spec.layout === "v" ? VEE : FLAT[spec.cooling];
};

const tilt = (parts: ReadonlyArray<Part>, places: ReturnType<typeof placesOf>) => {
	for (const p of parts) {
		const deg = places.find((c) => c.bank === p.bank)?.tiltDeg ?? 0;
		const rho = (deg * Math.PI) / 180;
		p.group.rotation.x = rho;
		p.explode.applyAxisAngle(X_AXIS, rho);
	}
};

const assemble = (built: ReadonlyArray<Built>, root: Group): Model => {
	const parts = built.flatMap((x) => x.parts);
	for (const p of parts) {
		root.add(p.group);
	}
	return {
		root,
		parts,
		turn: (deg) => {
			for (const x of built) {
				x.turn(deg);
			}
		},
	};
};

const buildPiston = (spec: PistonSpec, surface: Readonly<Record<Role, Material>>): Model => {
	const places = placesOf(spec);
	const b: Build = {
		places,
		crank: { strokeMm: spec.strokeMm, rodMm: spec.rodMm },
		boreMm: spec.boreMm,
		valvesPerCylinder: spec.valvesPerCylinder,
		follower: spec.follower,
		cooling: spec.cooling,
		surface,
	};
	const built = buildersOf(spec).map((make) => make(b));
	const root = new Group();
	if (spec.layout === "inline") {
		root.rotation.x = -Math.PI / 2;
		for (const p of built.flatMap((x) => x.parts)) {
			const drop = INLINE_DROP[p.name];
			if (drop !== undefined) {
				p.explode.set(0, 0, -drop);
			}
		}
	}
	const parts = built.flatMap((x) => x.parts);
	if (spec.layout === "v") {
		tilt(parts, places);
		for (const p of parts.filter((x) => x.name === "rod")) {
			p.explode.set(0, -1.5, 0);
		}
	}
	return assemble(built, root);
};

export const buildEngine = (spec: EngineSpec, surface: Readonly<Record<Role, Material>>): Model =>
	spec.layout === "rotary"
		? assemble([buildRotary(spec, surface)], new Group())
		: buildPiston(spec, surface);
