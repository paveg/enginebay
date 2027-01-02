import { Group, Vector3 } from "three";
import type { Material } from "three";
import type { PartShape, StagePart } from "../engines/schema";
import type { Bank, Crank, CylinderPlace, Rods } from "../lib/cylinders";
import type { CamDrive } from "../lib/valves";
import type { Triple } from "./kit";
import type { Role } from "./theme";

export type PartName = StagePart;

export type Part = { name: PartName; group: Group; explode: Vector3; bank: Bank | undefined };

export type Build = {
	places: ReadonlyArray<CylinderPlace>;
	crank: Crank;
	boreMm: number;
	valvesPerCylinder: number;
	camsPerHead: number;
	camDrive: CamDrive;
	plugsPerCylinder: number;
	rods: Rods;
	inletSide: 1 | -1;
	follower: "bucket" | "rocker";
	cooling: "air" | "water";
	surface: Readonly<Record<Role, Material>>;
	shows: Shows;
};

export type Shown = { qty: number; stage: StagePart };
export type Shows = ReadonlyMap<PartShape, Shown>;

export type ShapedPart = {
	shape?: PartShape | undefined;
	qty: number;
	stage?: StagePart | undefined;
};

export const showsOf = (parts: ReadonlyArray<ShapedPart> = []): Shows =>
	new Map(
		parts.flatMap((p): Array<[PartShape, Shown]> =>
			p.shape === undefined || p.stage === undefined
				? []
				: [[p.shape, { qty: p.qty, stage: p.stage }]],
		),
	);

export type Use = "car" | "aero";

export type Built = { parts: ReadonlyArray<Part>; turn: (crankDeg: number) => void };

export const MM = 100;
export const BANKS: ReadonlyArray<Bank> = [1, -1];

export const banksOf = (places: ReadonlyArray<CylinderPlace>) =>
	BANKS.filter((s) => places.some((p) => p.bank === s));

export const xOf = (p: CylinderPlace) => p.alongMm / MM;

export const onBank = (places: ReadonlyArray<CylinderPlace>, bank: Bank) =>
	places.flatMap((p) => (p.bank === bank ? [xOf(p)] : []));

export const span = (places: ReadonlyArray<CylinderPlace>) =>
	Math.max(...places.map((p) => Math.abs(xOf(p))));

export const part = (name: PartName, explode: Triple, bank?: Bank): Part => {
	const group = new Group();
	group.name = name;
	return { name, group, explode: new Vector3(...explode), bank };
};

export const still = () => undefined;

const PROTOTYPE_MM = 100;

export const outgrown = (mm: number) => Math.max(1, mm / PROTOTYPE_MM);

const PROTOTYPE_DECK = 1.652;

export const deckShift = (b: Build) => {
	const deck = (b.crank.strokeMm / 2 + b.crank.rodMm) / MM;
	return (z: number) => z - PROTOTYPE_DECK + deck;
};

const PROTOTYPE_SPAN = 1.42;

export const alongShift = (b: Build) => {
	const k = span(b.places) / PROTOTYPE_SPAN;
	return (x: number) => x * k;
};
