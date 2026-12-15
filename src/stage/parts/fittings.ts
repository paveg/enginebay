import { CylinderGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { BufferGeometry, Group, Material } from "three";
import { ALONG_X, bake, merged, shaped, tube } from "../kit";
import type { Triple } from "../kit";
import type { PartShape } from "../../engines/schema";

const FIN_PITCH = 0.07;

export type Box = { centre: Triple; size: Triple };

export const intercoolerCore = ({ centre: [x, y, z], size: [w, h, d] }: Box) => {
	const thin = Math.min(w, h, d);
	const flat = thin === h;
	const fins: Array<BufferGeometry> = [
		bake(new RoundedBoxGeometry(w, h, d, 3, thin * 0.2), [x, y, z]),
	];
	const along = flat ? w : d;
	const n = Math.floor((along * 0.8) / FIN_PITCH);
	for (let i = 0; i < n; i++) {
		const t = -along * 0.4 + i * FIN_PITCH;
		fins.push(
			flat
				? bake(new RoundedBoxGeometry(0.02, h + 0.04, d * 0.86, 1, 0.008), [x + t, y, z])
				: bake(new RoundedBoxGeometry(w + 0.04, h * 0.86, 0.02, 1, 0.008), [x, y, z + t]),
		);
	}
	return fins;
};

export const pipe = (from: Triple, to: Triple, r: number) => tube([from, to], r, 8);

export const throttleBody = ([x, y, z]: Triple, r: number) => [
	bake(new CylinderGeometry(r, r, 0.3, 40), [x, y, z], ALONG_X),
	bake(new CylinderGeometry(r * 0.35, r * 0.35, 0.36, 16), [x, y + r * 0.6, z], ALONG_X),
];

export const injector = (at: Triple, rot: Triple) =>
	bake(new CylinderGeometry(0.035, 0.045, 0.22, 12), at, rot);

export const coil = (at: Triple, rot: Triple) => [
	bake(new CylinderGeometry(0.09, 0.09, 0.3, 20), at, rot),
	bake(new RoundedBoxGeometry(0.26, 0.12, 0.3, 2, 0.04).translate(0, 0.17, 0), at, rot),
];

export const distributor = ([x, y, z]: Triple) => [
	bake(new CylinderGeometry(0.09, 0.11, 0.32, 24), [x, y, z]),
	bake(new CylinderGeometry(0.17, 0.15, 0.14, 32), [x, y + 0.22, z]),
	bake(new CylinderGeometry(0.06, 0.06, 0.08, 12), [x, y + 0.33, z]),
];

export const shapedMesh = (
	shape: PartShape,
	list: ReadonlyArray<BufferGeometry>,
	material: Material,
	parent: Group,
) => (list.length === 0 ? undefined : shaped(shape, merged(list, material, parent)));

export const everyNth = (count: number, qty: number) => {
	const step = Math.max(1, Math.round(count / qty));
	return (i: number) => i % step === 0;
};
