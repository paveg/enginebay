import { Shape } from "three";
import type { BufferGeometry } from "three";
import { extrude, hole, toYZ } from "../kit";

const TOOTH = [
	["root", 0],
	["tip", 0.22],
	["tip", 0.5],
	["root", 0.72],
] as const;

export const TOOTH_CENTRE = 0.36;
export const GAP_CENTRE = 0.86;

export type Gear = {
	teeth: number;
	root: number;
	tip: number;
	bore: number;
	from?: number;
};

export const gearShape = ({ teeth, root, tip, bore, from = 0 }: Gear) => {
	const gear = new Shape();
	const step = (Math.PI * 2) / teeth;
	for (let i = 0; i < teeth; i++) {
		const a = (i - from) * step;
		for (const [j, [end, f]] of TOOTH.entries()) {
			const r = end === "tip" ? tip : root;
			const x = Math.cos(a + f * step) * r;
			const y = Math.sin(a + f * step) * r;
			if (i + j === 0) {
				gear.moveTo(x, y);
			} else {
				gear.lineTo(x, y);
			}
		}
	}
	gear.holes.push(hole(bore));
	return gear;
};

const ADDENDUM = 2;
const DEDENDUM = 2.5;

export const meshing = (teeth: number, pitchR: number) => ({
	teeth,
	root: pitchR * (1 - DEDENDUM / teeth),
	tip: pitchR * (1 + ADDENDUM / teeth),
});

export type Bevel = { teeth: number; r: number; apex: number; width: number; from: number };

export const bevelGear = ({ teeth, r, apex, width, from }: Bevel): BufferGeometry => {
	const g = toYZ(extrude(gearShape({ ...meshing(teeth, r), bore: r * 0.3, from }), width));
	const pos = g.getAttribute("position");
	for (let i = 0; i < pos.count; i++) {
		const x = apex - width / 2 + pos.getX(i);
		pos.setXYZ(i, x, (pos.getY(i) * x) / apex, (pos.getZ(i) * x) / apex);
	}
	g.computeVertexNormals();
	return g;
};
