import { CylinderGeometry, Shape } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { bake, extrude, hex, hole, toYZ } from "../kit";

const BLADE_X = 0.15;
const BLADE = 0.07;
const CROTCH = 0.72;
const SIDES = [-1, 1] as const;

export const forkedRod = (length: number) => {
	const blade = new Shape();
	blade.absarc(0, 0, 0.34, Math.PI * 0.82, Math.PI * 2.18, false);
	blade.lineTo(0.14, CROTCH + 0.1);
	blade.lineTo(-0.14, CROTCH + 0.1);
	blade.closePath();
	blade.holes.push(hole(0.215));
	const shank = new Shape();
	shank.moveTo(-0.15, CROTCH + 0.08);
	shank.lineTo(0.15, CROTCH + 0.08);
	shank.lineTo(0.12, length - 0.12);
	shank.absarc(0, length, 0.17, -0.25, Math.PI + 0.25, false);
	shank.closePath();
	shank.holes.push(hole(0.095, 0, length));
	return {
		cast: [
			...SIDES.map((side) => bake(toYZ(extrude(blade, BLADE, 0.012)), [side * BLADE_X, 0, 0])),
			bake(new RoundedBoxGeometry(2 * BLADE_X + BLADE + 0.024, 0.2, 0.3, 2, 0.04), [
				0,
				CROTCH + 0.1,
				0,
			]),
			bake(toYZ(extrude(shank, 0.13, 0.018))),
		],
		bolts: SIDES.flatMap((side) =>
			SIDES.flatMap((z) => [
				bake(new CylinderGeometry(0.03, 0.03, 0.5, 12), [side * BLADE_X, 0, z * 0.25]),
				bake(hex(0.045, 0.06), [side * BLADE_X, -0.27, z * 0.25]),
			]),
		),
	};
};
