import {
	BoxGeometry,
	BufferAttribute,
	BufferGeometry,
	CylinderGeometry,
	EdgesGeometry,
	Group,
	MeshBasicMaterial,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { describe, expect, it } from "vite-plus/test";
import { edgesOf } from "../src/stage/edges";
import { ALONG_X, bake, hex, inward, lathe, merged, ring, tube } from "../src/stage/kit";

const ANGLE = 32;
const same = (geo: BufferGeometry) =>
	expect(edgesOf(geo, ANGLE).getAttribute("position").array).toEqual(
		new EdgesGeometry(geo, ANGLE).getAttribute("position").array,
	);

const KIT: ReadonlyArray<readonly [string, () => BufferGeometry]> = [
	["a rounded box", () => bake(new RoundedBoxGeometry(2, 1.5, 0.9, 5, 0.16))],
	["a box turned inside out", () => inward(new RoundedBoxGeometry(1.8, 1.3, 0.8, 3, 0.1))],
	["a bevelled ring", () => ring(0.62, 0.43, 0.2, 0.02)],
	["a flat ring", () => bake(ring(0.62, 0.48, 0.02), [0.4, 0, 1.025])],
	["a hexagon", () => bake(hex(0.065, 0.08), [0.3, 0.6, 0.95], ALONG_X)],
	["a tapered cylinder", () => bake(new CylinderGeometry(0.62, 0.69, 0.12, 56))],
	[
		"a lathed cap",
		() =>
			lathe(
				[
					[0, 0.12],
					[0.18, 0.1],
					[0.21, 0.05],
					[0.21, -0.06],
					[0.15, -0.06],
				],
				32,
			),
	],
	[
		"a bent tube",
		() =>
			tube(
				[
					[0, 0, 0],
					[0.4, 0.3, 0],
					[0.8, 0.3, 0.5],
				],
				0.09,
			),
	],
	[
		"parts merged into one mesh",
		() =>
			merged(
				[
					bake(new RoundedBoxGeometry(0.09, 1.2, 0.12, 2, 0.03), [0.2, 0, 0.94]),
					bake(new RoundedBoxGeometry(0.09, 1.2, 0.12, 2, 0.03), [0.29, 0, 0.94]),
					bake(new CylinderGeometry(0.14, 0.17, 0.5, 24), [0.2, 0.7, 0.45]),
					bake(ring(0.5, 0.3, 0.1), [0.2, 0.7, 0.7]),
				],
				new MeshBasicMaterial(),
				new Group(),
			).geometry,
	],
];

describe("edgesOf (src/stage/edges)", () => {
	it.each(KIT)("G23 draws the lines three's EdgesGeometry draws on %s", (_, make) => {
		same(make());
	});

	it("G24 reads an indexed geometry through its index", () => {
		same(new BoxGeometry(1, 2, 3));
	});

	it("G25 skips a triangle with two corners in one place and keeps an edge only one face owns", () => {
		const corners = [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0];
		same(
			new BufferGeometry().setAttribute(
				"position",
				new BufferAttribute(new Float32Array(corners), 3),
			),
		);
	});
});
