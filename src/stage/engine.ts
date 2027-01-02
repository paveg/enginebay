import { Group, Vector3 } from "three";
import type { Material } from "three";
import { cylinderPlaces } from "../lib/cylinders";
import type { Numbering, Rods } from "../lib/cylinders";
import type { CamDrive } from "../lib/valves";
import { airscrew, blower, ejectorStubs, inductionTrunk, noseCase } from "./parts/aero";
import { crankcase, flatSump } from "./parts/case";
import { accessories, cooling } from "./parts/cooling";
import { crankshaft } from "./parts/crank";
import { cylinders } from "./parts/cylinders";
import { exhaust, headers, inHeadExhaust, turbocharged } from "./parts/exhaust";
import { plainExhaust, sideIntake, turboExhaust } from "./parts/inline";
import { camHousings, intake } from "./parts/top";
import {
	camRings,
	stacks,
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
	rods: Rods;
	valvesPerCylinder: number;
	camsPerHead: number;
	camDrive: CamDrive;
	plugsPerCylinder: number;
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

const AERO_VEE: ReadonlyArray<Builder> = [
	(b) => crankcase(b, "aero"),
	noseCase,
	drySump,
	(b) => crankshaft(b, "aero"),
	cylinders,
	camHousings,
	valvetrain,
	inductionTrunk,
	ejectorStubs,
	blower,
	airscrew,
];

const RADIAL: ReadonlyArray<Builder> = [
	radialCase,
	radialCrank,
	radialRods,
	radialCylinders,
	camRings,
	supercharger,
	radialIntake,
	stacks,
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
		return spec.induction === "supercharged" ? AERO_VEE : vee(spec);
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

type Draft = {
	makes: ReadonlyArray<() => Built>;
	settle: (built: ReadonlyArray<Built>) => Model;
};

const settlePiston = (
	spec: PistonSpec,
	places: ReturnType<typeof cylinderPlaces>,
	built: ReadonlyArray<Built>,
): Model => {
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

const pistonDraft = (spec: PistonSpec, surface: Readonly<Record<Role, Material>>): Draft => {
	const places = cylinderPlaces(spec);
	const b: Build = {
		places,
		crank: { strokeMm: spec.strokeMm, rodMm: spec.rodMm },
		boreMm: spec.boreMm,
		valvesPerCylinder: spec.valvesPerCylinder,
		camsPerHead: spec.camsPerHead,
		camDrive: spec.camDrive,
		plugsPerCylinder: spec.plugsPerCylinder,
		rods: spec.rods,
		inletSide: spec.layout === "v" && spec.induction === "supercharged" ? -1 : 1,
		follower: spec.follower,
		cooling: spec.cooling,
		surface,
		shows: showsOf(spec.parts),
	};
	return {
		makes: buildersOf(spec).map((make) => () => make(b)),
		settle: (built) => settlePiston(spec, places, built),
	};
};

export type Plan = { steps: ReadonlyArray<() => void>; finish: () => Model };

export const planEngine = (spec: EngineSpec, surface: Readonly<Record<Role, Material>>): Plan => {
	const { makes, settle }: Draft =
		spec.layout === "rotary"
			? {
					makes: [() => buildRotary(spec, surface)],
					settle: (built) => assemble(built, new Group()),
				}
			: pistonDraft(spec, surface);
	const built: Array<Built> = [];
	return {
		steps: makes.map((make) => () => {
			built.push(make());
		}),
		finish: () => {
			const model = settle(built);
			model.turn(0);
			model.root.updateMatrixWorld(true);
			for (const p of model.parts) {
				separate(p);
			}
			return model;
		},
	};
};

export const buildEngine = (spec: EngineSpec, surface: Readonly<Record<Role, Material>>): Model => {
	const plan = planEngine(spec, surface);
	for (const step of plan.steps) {
		step();
	}
	return plan.finish();
};
