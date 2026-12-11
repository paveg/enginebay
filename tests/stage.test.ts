import { Box3 } from "three";
import { describe, expect, it } from "vite-plus/test";
import { engines } from "../src/engines";
import { STAGE_PARTS } from "../src/engines/schema";
import type { Engine } from "../src/engines";
import { buildEngine } from "../src/stage/engine";
import { paperTheme } from "../src/stage/theme";

const { surface } = paperTheme({
	ink: "#000000",
	lit: "#2346c8",
	clay: "#888888",
	clayLight: "#aaaaaa",
	clayDeep: "#666666",
	clayDark: "#444444",
});

const built = (engine: Engine) => new Set(buildEngine(engine, surface).parts.map((p) => p.name));

const unbuilt = (engine: Engine, groups: ReadonlySet<string>) =>
	engine.parts.flatMap((p) =>
		p.stage === undefined || groups.has(p.stage) ? [] : [`${engine.slug} #${p.item} ${p.stage}`],
	);

const shafts = (engine: Engine) =>
	buildEngine(engine, surface)
		.parts.filter((p) => p.name === "camshaft")
		.map((p) => p.group.children.length);

describe("3D part groups (src/stage)", () => {
	it("G1 points every part's stage at a group the engine's own 3D model builds", () =>
		expect(engines.flatMap((e) => unbuilt(e, built(e)))).toEqual([]));

	it("G2 gives every part of every engine a 3D group", () =>
		expect(engines.flatMap((e) => e.parts.filter((p) => p.stage === undefined))).toEqual([]));

	it("G3 lists as stage groups exactly the groups the 3D models build", () =>
		expect(new Set(engines.flatMap((e) => [...built(e)]))).toEqual(new Set(STAGE_PARTS)));

	it("G4 turns each camshaft the same way as the crank at half its speed", () => {
		const engine = engines.find((e) => e.slug === "fa20");
		expect(engine).toBeDefined();
		if (engine !== undefined) {
			const model = buildEngine(engine, surface);
			model.turn(90);
			const crank = model.parts.find((p) => p.name === "crank")?.group.children[0]?.rotation.x;
			const spins = model.parts
				.filter((p) => p.name === "camshaft")
				.flatMap((p) => p.group.children.map((c) => c.rotation.x / (crank ?? 0)));
			expect(spins).toEqual([0.5, 0.5, 0.5, 0.5]);
		}
	});

	it("G5 builds one camshaft per bank for two valves a cylinder and two for four", () => {
		expect(
			Object.fromEntries(
				engines.flatMap((e) => (e.layout === "rotary" ? [] : [[e.slug, shafts(e)]])),
			),
		).toEqual({
			"flat-six-993": [1, 1],
			fa20: [2, 2],
			"2jz-gte": [2],
			"1fz-fe": [2],
			"1lr-gue": [2, 2],
		});
	});

	it("G6 keeps every valve clear of the pistons through two crank turns", () => {
		const clashes = engines.flatMap((engine) => {
			if (engine.layout === "rotary") {
				return [];
			}
			const model = buildEngine(engine, surface);
			for (const p of model.parts) {
				p.group.rotation.set(0, 0, 0);
			}
			return [0, 90, 180, 270, 360, 450, 540, 630].flatMap((deg) => {
				model.turn(deg);
				model.root.updateMatrixWorld(true);
				return model.parts
					.filter((v) => v.name === "valves")
					.flatMap((v) => {
						const valves = new Box3().setFromObject(v.group);
						return model.parts
							.filter((p) => p.name === "piston" && p.bank === v.bank)
							.flatMap((p) =>
								p.group.children.some((c) => new Box3().setFromObject(c).intersectsBox(valves))
									? [`${engine.slug} bank ${v.bank} at ${deg}`]
									: [],
							);
					});
			});
		});
		expect(clashes).toEqual([]);
	});

	it("G1 calibration: catches a group the model does not build", () => {
		const engine = engines.find((e) => e.layout === "rotary");
		expect(engine).toBeDefined();
		if (engine !== undefined) {
			const rodded = {
				...engine,
				parts: [{ item: 1, name: "Rod", role: "rod" as const, qty: 1, stage: "rod" as const }],
			};
			expect(unbuilt(rodded, built(engine))).toEqual([`${engine.slug} #1 rod`]);
		}
	});
});
