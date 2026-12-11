import { Group } from "three";
import type { Material } from "three";
import { flatLayout } from "../lib/cylinders";
import type { Numbering } from "../lib/cylinders";
import { crankcase } from "./parts/case";
import { accessories, cooling } from "./parts/cooling";
import { crankshaft } from "./parts/crank";
import { cylinders } from "./parts/cylinders";
import { exhaust, headers } from "./parts/exhaust";
import { camHousings, intake } from "./parts/top";
import type { Build, Part } from "./rig";
import type { Role } from "./theme";

export type EngineSpec = {
	layout: "flat" | "inline" | "v";
	cylinders: number;
	numbering: Numbering;
	cooling: "air" | "water";
	firingOrder: ReadonlyArray<number>;
	boreMm: number;
	strokeMm: number;
	rodMm: number;
};

export type Model = { root: Group; parts: ReadonlyArray<Part>; turn: (crankDeg: number) => void };

const BUILDERS = {
	air: [crankcase, crankshaft, cylinders, camHousings, intake, exhaust, cooling],
	water: [crankcase, crankshaft, cylinders, camHousings, intake, headers, accessories],
} as const;

export const canDraw = (spec: EngineSpec) => spec.layout === "flat" && spec.cylinders % 2 === 0;

export const buildEngine = (spec: EngineSpec, surface: Readonly<Record<Role, Material>>): Model => {
	const b: Build = {
		places: flatLayout(spec.cylinders, spec.firingOrder, spec.boreMm, spec.numbering),
		crank: { strokeMm: spec.strokeMm, rodMm: spec.rodMm },
		boreMm: spec.boreMm,
		cooling: spec.cooling,
		surface,
	};
	const built = BUILDERS[spec.cooling].map((make) => make(b));
	const root = new Group();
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
