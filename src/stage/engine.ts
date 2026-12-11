import { Group } from "three";
import type { Material } from "three";
import { flatLayout, inlineLayout } from "../lib/cylinders";
import type { Numbering } from "../lib/cylinders";
import { crankcase } from "./parts/case";
import { accessories, cooling } from "./parts/cooling";
import { crankshaft } from "./parts/crank";
import { cylinders } from "./parts/cylinders";
import { exhaust, headers } from "./parts/exhaust";
import { plainExhaust, sideIntake, turboExhaust } from "./parts/inline";
import { camHousings, intake } from "./parts/top";
import type { Build, Built, Part, PartName } from "./rig";
import type { Role } from "./theme";

export type EngineSpec = {
	layout: "flat" | "inline" | "v";
	cylinders: number;
	numbering: Numbering;
	cooling: "air" | "water";
	induction: "natural" | "turbo";
	firingOrder: ReadonlyArray<number>;
	boreMm: number;
	strokeMm: number;
	rodMm: number;
};

export type Model = { root: Group; parts: ReadonlyArray<Part>; turn: (crankDeg: number) => void };

type Builder = (b: Build) => Built;

const upright =
	(make: Builder): Builder =>
	(b) => {
		const built = make(b);
		for (const p of built.parts) {
			p.group.rotation.x = Math.PI / 2;
		}
		return built;
	};

const FLAT: Readonly<Record<EngineSpec["cooling"], ReadonlyArray<Builder>>> = {
	air: [crankcase, crankshaft, cylinders, camHousings, intake, exhaust, cooling],
	water: [crankcase, crankshaft, cylinders, camHousings, intake, headers, accessories],
};

const INLINE_EXHAUST: Readonly<Record<EngineSpec["induction"], Builder>> = {
	natural: plainExhaust,
	turbo: turboExhaust,
};

const inline = (spec: EngineSpec): ReadonlyArray<Builder> => [
	crankcase,
	crankshaft,
	cylinders,
	camHousings,
	sideIntake,
	INLINE_EXHAUST[spec.induction],
	upright(accessories),
];

const INLINE_DROP: Partial<Record<PartName, number>> = { crank: 2.0, rod: 1.1 };

const placesOf = (spec: EngineSpec) =>
	spec.layout === "inline"
		? inlineLayout(spec.cylinders, spec.firingOrder, spec.boreMm)
		: flatLayout(spec.cylinders, spec.firingOrder, spec.boreMm, spec.numbering);

export const buildEngine = (spec: EngineSpec, surface: Readonly<Record<Role, Material>>): Model => {
	const b: Build = {
		places: placesOf(spec),
		crank: { strokeMm: spec.strokeMm, rodMm: spec.rodMm },
		boreMm: spec.boreMm,
		cooling: spec.cooling,
		surface,
	};
	const built = (spec.layout === "inline" ? inline(spec) : FLAT[spec.cooling]).map((make) =>
		make(b),
	);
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
