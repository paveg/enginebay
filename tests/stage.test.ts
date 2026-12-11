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

describe("3D part groups (src/stage)", () => {
	it("G1 points every part's stage at a group the engine's own 3D model builds", () =>
		expect(engines.flatMap((e) => unbuilt(e, built(e)))).toEqual([]));

	it("G2 gives every part of every engine a 3D group", () =>
		expect(engines.flatMap((e) => e.parts.filter((p) => p.stage === undefined))).toEqual([]));

	it("G3 lists as stage groups exactly the groups the 3D models build", () =>
		expect(new Set(engines.flatMap((e) => [...built(e)]))).toEqual(new Set(STAGE_PARTS)));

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
