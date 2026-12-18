import { Group, Vector3 } from "three";
import type { Material } from "three";
import { cylinderPlaces } from "../lib/cylinders";
import type { Numbering } from "../lib/cylinders";
import type { CamDrive } from "../lib/valves";
import { crankcase, flatSump } from "./parts/case";
import { accessories, cooling } from "./parts/cooling";
import { crankshaft } from "./parts/crank";
import { cylinders } from "./parts/cylinders";
import { exhaust, headers, inHeadExhaust, turbocharged } from "./parts/exhaust";
import { plainExhaust, sideIntake, turboExhaust } from "./parts/inline";
import { camHousings, intake } from "./parts/top";
import {
	camRings,
	collector,
	propeller,
	radialCase,
	radialCrank,
	radialCylinders,
	radialIntake,
	radialRods,
	supercharger,
} from "./parts/radial";
import { buildRotary } from "./parts/rotary";
import type { RotarySpec } from "./parts/rotary";
import { valvetrain } from "./parts/valvetrain";
import { drySump, vHeaders, valleyIntake, wetSump } from "./parts/vee";
import { separate } from "./pieces";
import { showsOf } from "./rig";
import type { Build, Built, Part, PartName, ShapedPart } from "./rig";
import type { Role } from "./theme";

export type PistonSpec = {
	layout: "flat" | "inline" | "v" | "radial";
	cylinders: number;
	numbering: Numbering;
	bankAngleDeg?: number | undefined;
	rows?: number | undefined;
	valvesPerCylinder: number;
	camDrive: CamDrive;
	follower: "bucket" | "rocker";
	cooling: "air" | "water";
	induction: "natural" | "turbo" | "supercharged";
	turbo?: TurboLayout | undefined;
	lubrication?: "wet" | "dry" | undefined;
	exhaustManifold?: "separate" | "in-head" | undefined;
	firingOrder: ReadonlyArray<number>;
	boreMm: number;
	strokeMm: number;
	rodMm: number;
	parts?: ReadonlyArray<ShapedPart> | undefined;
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

export type TurboLayout = "single" | "twin-scroll" | "parallel" | "sequential";

export const TURBOS: Readonly<Record<TurboLayout, 1 | 2>> = {
	single: 1,
	"twin-scroll": 1,
	parallel: 2,
	sequential: 2,
};

const inlineExhaust = (spec: PistonSpec): Builder =>
	spec.induction === "turbo" ? turboExhaust(TURBOS[spec.turbo ?? "single"]) : plainExhaust;

const flat = (spec: PistonSpec): ReadonlyArray<Builder> => {
	const water = spec.exhaustManifold === "in-head" ? inHeadExhaust : headers;
	const pipes = spec.cooling === "air" ? exhaust : water;
	const out =
		spec.induction === "turbo" ? turbocharged(pipes, TURBOS[spec.turbo ?? "single"]) : pipes;
	const around = spec.cooling === "air" ? cooling : accessories;
	const sump = spec.lubrication === "wet" ? [flatSump] : [];
	return [crankcase, ...sump, crankshaft, cylinders, camHousings, valvetrain, intake, out, around];
};

const inline = (spec: PistonSpec): ReadonlyArray<Builder> => [
	crankcase,
	crankshaft,
	cylinders,
	camHousings,
	valvetrain,
	sideIntake,
	inlineExhaust(spec),
	upright(accessories),
];

const vee = (spec: PistonSpec): ReadonlyArray<Builder> => [
	crankcase,
	spec.lubrication === "dry" ? drySump : wetSump,
	crankshaft,
	cylinders,
	camHousings,
	valvetrain,
	valleyIntake,
	vHeaders,
	accessories,
];

const RADIAL: ReadonlyArray<Builder> = [
	radialCase,
	radialCrank,
	radialRods,
	radialCylinders,
	camRings,
	supercharger,
	radialIntake,
	collector,
	propeller,
];

const INLINE_DROP: Partial<Record<PartName, number>> = { crank: 2.0, rod: 1.1 };

const buildersOf = (spec: PistonSpec) => {
	if (spec.layout === "radial") {
		return RADIAL;
	}
	if (spec.layout === "inline") {
		return inline(spec);
	}
	if (spec.layout === "v") {
		return vee(spec);
	}
	return flat(spec);
};

const tilt = (parts: ReadonlyArray<Part>, places: ReturnType<typeof cylinderPlaces>) => {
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
	const places = cylinderPlaces(spec);
	const b: Build = {
		places,
		crank: { strokeMm: spec.strokeMm, rodMm: spec.rodMm },
		boreMm: spec.boreMm,
		valvesPerCylinder: spec.valvesPerCylinder,
		camDrive: spec.camDrive,
		follower: spec.follower,
		cooling: spec.cooling,
		surface,
		shows: showsOf(spec.parts),
	};
	const built = buildersOf(spec).map((make) => make(b));
	const root = new Group();
	if (spec.layout === "radial") {
		root.rotation.x = -Math.PI / 2;
	}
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

export const buildEngine = (spec: EngineSpec, surface: Readonly<Record<Role, Material>>): Model => {
	const model =
		spec.layout === "rotary"
			? assemble([buildRotary(spec, surface)], new Group())
			: buildPiston(spec, surface);
	model.turn(0);
	model.root.updateMatrixWorld(true);
	for (const p of model.parts) {
		separate(p);
	}
	return model;
};
