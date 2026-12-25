import {
	BoxGeometry,
	BufferAttribute,
	BufferGeometry,
	EdgesGeometry,
	LatheGeometry,
	Vector2,
} from "three";
import { describe, expect, it } from "vite-plus/test";
import { engines } from "../src/engines";
import { edgesOf } from "../src/stage/edges";
import { buildEngine } from "../src/stage/engine";
import { meshesOf } from "../src/stage/kit";
import { paperTheme } from "../src/stage/theme";

const { surface } = paperTheme({
	ink: "#000000",
	lit: "#2346c8",
	clay: "#888888",
	clayLight: "#aaaaaa",
	clayDeep: "#666666",
	clayDark: "#444444",
});

const ANGLE = 32;
const same = (geo: BufferGeometry) =>
	expect(edgesOf(geo, ANGLE).getAttribute("position").array).toEqual(
		new EdgesGeometry(geo, ANGLE).getAttribute("position").array,
	);

describe("edgesOf", () => {
	it.each(engines.map((e) => [e.slug, e] as const))(
		"G23 %s draws the lines three's EdgesGeometry draws on every mesh",
		(_, engine) => {
			for (const geo of new Set(
				meshesOf(buildEngine(engine, surface).root).map((m) => m.geometry),
			)) {
				same(geo);
			}
		},
		30_000,
	);

	it("G24 reads an indexed geometry through its index", () => {
		same(new BoxGeometry(1, 2, 3));
		same(new LatheGeometry([new Vector2(1, 0), new Vector2(0.5, 1), new Vector2(1, 2)], 12));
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
