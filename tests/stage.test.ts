import { Box3, Group, Ray, Vector3 } from "three";
import type { Mesh, Object3D } from "three";
import { describe, expect, it } from "vite-plus/test";
import { engines } from "../src/engines";
import { STAGE_PARTS } from "../src/engines/schema";
import type { PartShape } from "../src/engines/schema";
import type { Engine } from "../src/engines";
import { bankPose, pistonFrame } from "../src/cycle/pose";
import { axisDeg, cylinderPlaces, sectionBanks } from "../src/lib/cylinders";
import { EXHAUST_PEAK_DEG, INTAKE_PEAK_DEG } from "../src/lib/valves";
import { TURBOS, buildEngine } from "../src/stage/engine";
import { turbo } from "../src/stage/parts/inline";
import { meshesOf, shapeOf } from "../src/stage/kit";
import { caseBox } from "../src/stage/parts/case";
import { radialFrame } from "../src/stage/parts/radial";
import { anchorOf, lift, litBy } from "../src/stage/pieces";
import type { Lit } from "../src/stage/pieces";
import type { Part } from "../src/stage/rig";
import { paperTheme } from "../src/stage/theme";

const { surface } = paperTheme({
	ink: "#000000",
	lit: "#2346c8",
	clay: "#888888",
	clayLight: "#aaaaaa",
	clayDeep: "#666666",
	clayDark: "#444444",
});

const models = new Map<string, ReturnType<typeof buildEngine>>();
const modelOf = (engine: Engine) => {
	const cached = models.get(engine.slug);
	if (cached !== undefined) {
		return cached;
	}
	const model = buildEngine(engine, surface);
	models.set(engine.slug, model);
	return model;
};

const isIn = (o: Object3D, root: Object3D): boolean => {
	for (let at: Object3D | null = o; at !== null; at = at.parent) {
		if (at === root) {
			return true;
		}
	}
	return false;
};

const sump = (slug: string) => {
	const e = engines.find((x) => x.slug === slug);
	return e === undefined
		? 0
		: meshesOf(modelOf(e).root)
				.filter((m) => modelOf(e).parts.some((p) => p.name === "sump" && isIn(m, p.group)))
				.reduce((n, m) => n + m.geometry.getAttribute("position").count, 0);
};

const builtFresh = (x: Engine) => new Set(buildEngine(x, surface).parts.map((p) => p.name));
const built = (engine: Engine) => new Set(modelOf(engine).parts.map((p) => p.name));

const unbuilt = (engine: Engine, groups: ReadonlySet<string>) =>
	engine.parts.flatMap((p) =>
		p.stage === undefined || groups.has(p.stage) ? [] : [`${engine.slug} #${p.item} ${p.stage}`],
	);

const shafts = (engine: Engine) =>
	modelOf(engine)
		.parts.filter((p) => p.name === "camshaft")
		.map((p) => p.group.children.length);

const turns = (engine: Engine) => {
	const model = modelOf(engine);
	model.turn(90);
	const crank = model.parts.find((p) => p.name === "crank")?.group.children[0]?.rotation.x;
	return [
		...new Set(
			model.parts
				.filter((p) => p.name === "camshaft")
				.flatMap((p) => p.group.children.map((c) => c.rotation.x / (crank ?? 0))),
		),
	];
};

const fromPulley = (o: Object3D) => {
	const v = o.getWorldPosition(new Vector3());
	return [-v.z, v.y] as const;
};

const sense = (engine: Engine) => {
	const model = modelOf(engine);
	const crank = model.parts.find((p) => p.name === "crank")?.group.children[0];
	const pins = model.parts
		.filter((p) => p.name === (engine.layout === "rotary" ? "piston" : "rod"))
		.flatMap((p) => p.group.children);
	const at = (deg: number) => {
		model.turn(deg);
		model.root.updateMatrixWorld(true);
		const [cx, cy] = crank === undefined ? [0, 0] : fromPulley(crank);
		return pins.map((pin) => {
			const [x, y] = fromPulley(pin);
			return [x - cx, y - cy] as const;
		});
	};
	const [a, b] = [at(10), at(14)];
	return [
		...new Set(
			a.map(([x0, y0], i) => {
				const [x1, y1] = b[i] ?? [x0, y0];
				return x0 * y1 - y0 * x1 < 0 ? "clockwise" : "anticlockwise";
			}),
		),
	];
};

const lowBarrels = (engine: Engine) => {
	const model = modelOf(engine);
	model.turn(0);
	model.root.updateMatrixWorld(true);
	const centre = (name: string) =>
		model.parts
			.filter((p) => p.name === name)
			.map((p) => new Box3().setFromObject(p.group).getCenter(new Vector3()).y);
	const [crank] = centre("crank");
	const barrels = centre("barrel");
	return (engine.layout === "radial" ? barrels.slice(0, 1) : barrels).flatMap((y, i) =>
		crank !== undefined && y < crank - 0.05 ? [`${engine.slug} barrel ${i}`] : [],
	);
};

const outsideCase = (p: Vector3, box: ReturnType<typeof caseBox>, bank: number) => {
	const centre = new Vector3(0, (box.top + box.bottom) / 2, (bank * box.depth) / 2);
	const halfSize = new Vector3(box.half, (box.top - box.bottom) / 2, box.depth / 2);
	const q = new Vector3(Math.abs(p.x), Math.abs(p.y - centre.y), Math.abs(p.z - centre.z));
	q.sub(halfSize).addScalar(box.round);
	const out = new Vector3(Math.max(q.x, 0), Math.max(q.y, 0), Math.max(q.z, 0)).length();
	const inBox = out + Math.min(Math.max(q.x, q.y, q.z), 0) - box.round <= 0;
	const onFace =
		Math.abs(p.x) <= box.half + box.face &&
		Math.abs(p.y - centre.y) <= halfSize.y + box.face &&
		bank * p.z >= 0 &&
		bank * p.z <= box.face;
	return !inBox && !onFace;
};

const engine = (slug: string): Engine => {
	const found = engines.find((e) => e.slug === slug);
	if (found === undefined) {
		throw new Error(`no engine ${slug}`);
	}
	return found;
};

const NAMED: ReadonlyArray<readonly [PartShape, RegExp]> = [
	["intercooler", /intercooler/i],
	["coil", /\bcoil/i],
	["distributor", /distributor/i],
	["injector", /injector/i],
	["throttle", /throttle/i],
	["plug", /spark plug/i],
	["flywheel", /flywheel/i],
	["turbo", /turbo/i],
	["follower", /rocker|tappet|follower|lifter/i],
	["gear", /stationary gear/i],
	["catalyst", /catalytic/i],
	["silencer", /silencer/i],
];

const unshaped = (e: Engine) =>
	e.parts.flatMap((p) =>
		p.stage !== undefined && p.shape === undefined && NAMED.some(([, name]) => name.test(p.name))
			? [`${e.slug} #${p.item} ${p.name}`]
			: [],
	);

const undrawn = (e: Engine) => {
	const model = modelOf(e);
	return e.parts.flatMap((p) =>
		p.shape === undefined ||
		model.parts.some(
			(g) => g.name === p.stage && meshesOf(g.group).some((m) => shapeOf(m) === p.shape),
		)
			? []
			: [`${e.slug} #${p.item} ${p.shape}`],
	);
};

const twins = (e: Engine, model = modelOf(e)) => {
	const seen = new Map<string, number>();
	return e.parts.flatMap((p) => {
		const lit = litBy(model.parts, p);
		if (lit.length === 0) {
			return [];
		}
		const key = lit.map((m) => m.id).join(",");
		const first = seen.get(key);
		if (first === undefined) {
			seen.set(key, p.item);
			return [];
		}
		return [`${e.slug} #${first} = #${p.item} ${p.name}`];
	});
};

const reach = (meshes: ReadonlyArray<Mesh>, axis: Vector3) => {
	let lo = Number.POSITIVE_INFINITY;
	let hi = Number.NEGATIVE_INFINITY;
	for (const m of meshes) {
		const pos = m.geometry.getAttribute("position");
		for (let i = 0; i < pos.count; i++) {
			const d = new Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).dot(axis);
			lo = Math.min(lo, d);
			hi = Math.max(hi, d);
		}
	}
	return { lo, hi };
};

type Model = ReturnType<typeof buildEngine>;

const explodeFully = (model: Model, pieces = 1) => {
	for (const p of model.parts) {
		p.group.position.add(p.explode);
		lift(p, pieces);
	}
	model.root.updateMatrixWorld(true);
	return model;
};

const exploded = new Map<string, Model>();
const explodedOf = (e: Engine) => {
	const model = exploded.get(e.slug) ?? explodeFully(buildEngine(e, surface));
	exploded.set(e.slug, model);
	return model;
};

const buriedCamshafts = (engine: Engine, model = explodedOf(engine)) => {
	return model.parts.flatMap((shaft) => {
		const of = (name: string) => model.parts.find((p) => p.name === name && p.bank === shaft.bank);
		const head = of("head");
		const cover = of("cam");
		if (shaft.name !== "camshaft" || head === undefined || cover === undefined) {
			return [];
		}
		const axis = head.explode.clone().transformDirection(model.root.matrixWorld);
		return reach(meshesOf(shaft.group), axis).hi < reach(meshesOf(cover.group), axis).lo
			? []
			: [`${engine.slug} bank ${shaft.bank}`];
	});
};

const stuckShapes = (e: Engine, model = explodedOf(e)) => {
	const stuck = model.parts.flatMap((p) => {
		const axis = p.explode.clone().transformDirection(model.root.matrixWorld);
		const meshes = meshesOf(p.group);
		const body = reach(
			meshes.filter((m) => shapeOf(m) === undefined),
			axis,
		);
		return [...new Set(meshes.flatMap((m) => shapeOf(m) ?? []))].flatMap((shape) =>
			reach(
				meshes.filter((m) => shapeOf(m) === shape),
				axis,
			).lo > body.hi
				? []
				: [`${e.slug} ${p.name} ${shape}`],
		);
	});
	return [...new Set(stuck)];
};

const centreAnchor = (parts: ReadonlyArray<Part>, row: Lit, at: Vector3) => {
	const box = new Box3();
	for (const m of litBy(parts, row)) {
		box.expandByObject(m);
	}
	return box.getCenter(at);
};

const offPart = (e: Engine, anchor = anchorOf, model = explodedOf(e)) =>
	e.parts.flatMap((p) => {
		const meshes = litBy(model.parts, p);
		if (meshes.length === 0) {
			return [];
		}
		const at = anchor(model.parts, p, new Vector3());
		const v = new Vector3();
		let near = Number.POSITIVE_INFINITY;
		for (const m of meshes) {
			const pos = m.geometry.getAttribute("position");
			for (let i = 0; i < pos.count; i++) {
				near = Math.min(near, m.localToWorld(v.fromBufferAttribute(pos, i)).distanceTo(at));
			}
		}
		return near > 0.05 ? [`${e.slug} #${p.item} ${p.name} ${near.toFixed(2)} off`] : [];
	});

const sharedAnchors = (e: Engine, anchor = anchorOf, model = explodedOf(e)) => {
	const seen: Array<readonly [number, Vector3]> = [];
	return e.parts.flatMap((p) => {
		if (litBy(model.parts, p).length === 0) {
			return [];
		}
		const at = anchor(model.parts, p, new Vector3());
		const twin = seen.find(([, q]) => q.distanceTo(at) < 0.05);
		seen.push([p.item, at]);
		return twin === undefined ? [] : [`${e.slug} #${twin[0]} = #${p.item} ${p.name}`];
	});
};

describe("3D part groups (src/stage)", { timeout: 30_000 }, () => {
	it("G11 stands every engine the right way up: no cylinder sits below the crank, and a radial's cylinder 1 at the top", () =>
		expect(engines.flatMap(lowBarrels)).toEqual([]));

	it("G10 turns every engine clockwise seen from its pulley, as a real crank turns", () =>
		expect(Object.fromEntries(engines.map((e) => [e.slug, sense(e)]))).toEqual(
			Object.fromEntries(engines.map((e) => [e.slug, ["clockwise"]])),
		));

	it("G1 points every part's stage at a group the engine's own 3D model builds", () =>
		expect(engines.flatMap((e) => unbuilt(e, built(e)))).toEqual([]));

	it("G2 gives a shape to every part named after one, unless the part is left out of 3D", () =>
		expect(engines.flatMap(unshaped)).toEqual([]));

	it("G2 calibration: catches an intercooler row with no shape", () =>
		expect(
			unshaped({
				...engine("2jz-gte"),
				parts: [
					{
						item: 99,
						name: "Intercooler",
						role: "intake",
						stage: "intake",
						qty: 1,
						ja: { name: "x" },
					},
				],
			}),
		).toEqual(["2jz-gte #99 Intercooler"]));

	it("G17 draws every part's shape inside its own 3D group", () =>
		expect(engines.flatMap((e) => undrawn(e))).toEqual([]));

	it("G18 lights a different set of meshes for every row of an engine", () =>
		expect(engines.flatMap((e) => twins(e))).toEqual([]));

	it("G18 calibration: catches a flywheel row that lights the whole crankshaft", () => {
		const base = engine("1fz-fe");
		const plain = {
			...base,
			parts: base.parts.map(({ shape, ...p }) => (shape === "flywheel" ? p : { ...p, shape })),
		};
		expect(twins(plain, buildEngine(plain, surface))).toEqual(["1fz-fe #13 = #18 Flywheel"]);
	});

	it("G17 calibration: catches a shape its group does not draw", () => {
		const base = engine("1fz-fe");
		expect(
			undrawn({
				...base,
				parts: [
					...base.parts,
					{
						item: 99,
						name: "Intercooler",
						role: "intake",
						stage: "exhaust",
						shape: "intercooler",
						qty: 1,
						ja: { name: "x" },
					},
				],
			}),
		).toEqual(["1fz-fe #99 intercooler"]);
	});

	it("G3 lists as stage groups exactly the groups the 3D models build", () =>
		expect(new Set(engines.flatMap((e) => [...built(e)]))).toEqual(new Set(STAGE_PARTS)));

	it("G4 turns each camshaft at half crank speed (with the crank, against it on the 993's layshaft) and a radial's cam rings at 1 / (cylinders per row + 1)", () => {
		expect(
			Object.fromEntries(
				engines.flatMap((e) => (e.layout === "rotary" ? [] : [[e.slug, turns(e)]])),
			),
		).toEqual({
			"flat-six-993": [-0.5],
			fa20: [0.5],
			"2jz-gte": [0.5],
			"1fz-fe": [0.5],
			"1lr-gue": [0.5],
			"1jz-gte": [0.5],
			k20a: [0.5],
			b58: [0.5],
			n54: [0.5],
			k24a2: [0.5],
			sr20det: [0.5],
			rb26dett: [0.5],
			"1gr-fe": [0.5],
			fa24: [0.5],
			"g16e-gts": [0.5],
			cb18: [0.5],
			"merlin-66": [0.5],
			"sakae-21": [0.125],
		});
	});

	it("G12 draws one turbo housing for a single or twin-scroll turbo and two for a pair, flat engines too", () => {
		const perTurbo = turbo(0, 0, 0).reduce((n, g) => n + g.getAttribute("position").count, 0);
		const housings = (e: Engine) =>
			meshesOf(modelOf(e).root)
				.filter((m) => m.material === surface.cast)
				.filter((m) => modelOf(e).parts.some((p) => p.name === "exhaust" && isIn(m, p.group)))
				.reduce((n, m) => n + m.geometry.getAttribute("position").count, 0) / perTurbo;
		expect(
			Object.fromEntries(
				engines.flatMap((e) =>
					e.layout !== "rotary" && e.turbo !== undefined ? [[e.slug, [e.turbo, housings(e)]]] : [],
				),
			),
		).toEqual({
			"1jz-gte": ["parallel", TURBOS.parallel],
			"2jz-gte": ["sequential", 2],
			b58: ["twin-scroll", 1],
			n54: ["parallel", 2],
			rb26dett: ["parallel", 2],
			sr20det: ["single", 1],
			"g16e-gts": ["single", 1],
			cb18: ["single", 1],
		});
	});

	it("G12 calibration: a flat engine with a pair of turbos draws two housings", () => {
		const cb = engines.find((x) => x.slug === "cb18");
		const perTurbo = turbo(0, 0, 0).reduce((n, g) => n + g.getAttribute("position").count, 0);
		const housings = (e: Engine) => {
			const model = buildEngine(e, surface);
			const exhaust = model.parts.filter((p) => p.name === "exhaust");
			return (
				meshesOf(model.root)
					.filter((m) => m.material === surface.cast)
					.filter((m) => exhaust.some((p) => isIn(m, p.group)))
					.reduce((n, m) => n + m.geometry.getAttribute("position").count, 0) / perTurbo
			);
		};
		expect(cb && [housings(cb), housings({ ...cb, turbo: "parallel" })]).toEqual([1, 2]);
	});

	it("G15 keeps the shroud and fan on an air-cooled flat engine when it gains a turbo", () => {
		const e = engines.find((x) => x.slug === "flat-six-993");
		expect(
			e && [...builtFresh({ ...e, induction: "turbo", turbo: "parallel" })].toSorted(),
		).toEqual(e && [...builtFresh(e)].toSorted());
	});

	it("G13 hangs a wet sump under a V engine and scavenge pumps only under a dry one", () => {
		const gr = engines.find((x) => x.slug === "1gr-fe");
		const lr = engines.find((x) => x.slug === "1lr-gue");
		expect([gr?.layout === "v" && gr.lubrication, lr?.layout === "v" && lr.lubrication]).toEqual([
			"wet",
			"dry",
		]);
		expect(sump("1lr-gue") - sump("1gr-fe")).toBeGreaterThan(0);
	});

	it("G5 builds one camshaft per bank where a head has one cam and two where it has two, and one cam ring per radial row", () => {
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
			"1jz-gte": [2],
			k20a: [2],
			b58: [2],
			n54: [2],
			k24a2: [2],
			sr20det: [2],
			rb26dett: [2],
			"1gr-fe": [2, 2],
			fa24: [2, 2],
			"g16e-gts": [2],
			cb18: [2, 2],
			"merlin-66": [1, 1],
			"sakae-21": [1, 1],
		});
	});

	it("G6 keeps every valve clear of the pistons through two crank turns", () => {
		const clashes = engines.flatMap((engine) => {
			if (engine.layout === "rotary") {
				return [];
			}
			const model = modelOf(engine);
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

	it("G8 points every 3D cam lobe at its follower when that valve should be fully open", () => {
		const late = engines.flatMap((e) => lobeTiming(e).filter((t) => t !== "on time"));
		expect(late).toEqual([]);
		expect(engines.flatMap(lobeTiming)).toContain("on time");
		expect(lobeTiming(engine("merlin-66"))).toHaveLength(48);
	});

	it("G9 keeps a flat engine's cam chain above the bottom of its crankcase", () => {
		const low = engines.flatMap((e) => {
			if (e.layout !== "flat") {
				return [];
			}
			const model = modelOf(e);
			model.root.updateMatrixWorld(true);
			const bottom = (name: string) =>
				model.parts
					.filter((p) => p.name === name)
					.reduce((b, p) => b.union(new Box3().setFromObject(p.group)), new Box3()).min.y;
			return bottom("camdrive") < bottom("case") ? [e.slug] : [];
		});
		expect(low).toEqual([]);
	});

	it("G1 calibration: catches a group the model does not build", () => {
		const engine = engines.find((e) => e.layout === "rotary");
		expect(engine).toBeDefined();
		if (engine !== undefined) {
			const rodded = {
				...engine,
				parts: [
					{
						item: 1,
						name: "Rod",
						role: "rod" as const,
						qty: 1,
						stage: "rod" as const,
						ja: { name: "コンロッド" },
					},
				],
			};
			expect(unbuilt(rodded, built(engine))).toEqual([`${engine.slug} #1 rod`]);
		}
	});

	it("G19 pulls every shape clear of the rest of its group in the exploded view", () =>
		expect(engines.flatMap((e) => stuckShapes(e))).toEqual([]));

	it("G19 calibration: catches a throttle body and injectors left in the intake", () =>
		expect(
			stuckShapes(
				engine("flat-six-993"),
				explodeFully(buildEngine(engine("flat-six-993"), surface), 0),
			),
		).toEqual(
			expect.arrayContaining(["flat-six-993 intake throttle", "flat-six-993 intake injector"]),
		));

	it("G20 points every row's balloon at its own spot in the exploded view", () =>
		expect(engines.flatMap((e) => sharedAnchors(e))).toEqual([]));

	it("G20 calibration: catches balloons that point at their group's centre", () =>
		expect(
			sharedAnchors(engine("flat-six-993"), (parts, row, at) =>
				new Box3()
					.setFromObject(parts.find((p) => p.name === row.stage)?.group ?? new Group())
					.getCenter(at),
			),
		).toEqual(expect.arrayContaining(["flat-six-993 #2 = #3 Throttle body"])));

	it("G23 lands every balloon's leader on a mesh of the part it names", () =>
		expect(engines.flatMap((e) => offPart(e))).toEqual([]));

	it("G23 calibration: catches a leader at the centre of a ring", () =>
		expect(offPart(engine("sakae-21"), centreAnchor)).toEqual(
			expect.arrayContaining([expect.stringMatching(/^sakae-21 #16 /)]),
		));

	it("G24 keeps a radial's intake pipes out of the barrels and the crankcase, assembled and exploded", () =>
		expect(
			engines.flatMap((e) => [...buriedIntake(e, modelOf(e)), ...buriedIntake(e, explodedOf(e))]),
		).toEqual([]));

	it("G24 calibration: catches pipes pulled into the barrels, and pipes left inside the rear case half", () => {
		const e = engine("sakae-21");
		const sunk = buildEngine(e, surface);
		const crowded = buildEngine(e, surface);
		for (const p of sunk.parts.filter((p) => p.name === "intake")) {
			p.group.scale.setScalar(0.85);
		}
		for (const p of crowded.parts.filter((p) => p.name === "intake")) {
			p.explode.set(2.2, 0, 0);
		}
		sunk.root.updateMatrixWorld(true);
		expect([...buriedIntake(e, sunk), ...buriedIntake(e, explodeFully(crowded))]).toEqual(
			expect.arrayContaining(["sakae-21 intake in a barrel", "sakae-21 intake in the crankcase"]),
		);
	});

	it("G16 lifts every cam cover clear of its camshafts in the exploded view", () =>
		expect(engines.flatMap((e) => buriedCamshafts(e))).toEqual([]));

	it("G16 calibration: catches a cam cover left over its camshafts", () => {
		const engine = engines.find((e) => e.layout === "inline");
		const model = engine === undefined ? undefined : buildEngine(engine, surface);
		for (const p of model?.parts ?? []) {
			if (p.name === "cam") {
				p.explode.set(0, 0, 0);
			}
		}
		expect(
			engine === undefined || model === undefined
				? []
				: buriedCamshafts(engine, explodeFully(model)),
		).not.toEqual([]);
	});

	it("G14 keeps every connecting rod inside its crankcase through a full turn", () => {
		const poking = engines.flatMap((engine) => {
			if (engine.layout === "rotary" || engine.layout === "radial") {
				return [];
			}
			const box = caseBox({
				places: cylinderPlaces(engine),
				crank: { strokeMm: engine.strokeMm, rodMm: engine.rodMm },
			});
			const model = modelOf(engine);
			const rods = model.parts.filter((p) => p.name === "rod");
			const halves = model.parts.filter((p) => p.name === "case" || p.name === "sump");
			const found = new Set<string>();
			for (let deg = 0; deg < 360; deg += 15) {
				model.turn(deg);
				model.root.updateMatrixWorld(true);
				const intoHalves = halves.flatMap((h) =>
					h.bank === undefined
						? []
						: [{ bank: h.bank, toLocal: h.group.matrixWorld.clone().invert() }],
				);
				const pans = halves.flatMap((h) =>
					h.bank === undefined ? [new Box3().setFromObject(h.group)] : [],
				);
				for (const rod of rods) {
					for (const m of meshesOf(rod.group)) {
						const pos = m.geometry.getAttribute("position");
						for (let i = 0; i < pos.count; i++) {
							const v = new Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
							const held =
								pans.some((pan) => pan.containsPoint(v)) ||
								intoHalves.some(({ bank, toLocal }) => {
									const local = v.clone().applyMatrix4(toLocal);
									return !outsideCase(local, box, bank);
								});
							const own = v.clone().applyMatrix4(rod.group.matrixWorld.clone().invert());
							if (!held && Math.abs(own.z) < box.depth) {
								found.add(`${engine.slug} bank ${rod.bank}`);
							}
						}
					}
				}
			}
			return [...found];
		});
		expect(poking).toEqual([]);
	});
});

const lobeCentres = (spin: Object3D) => {
	const pts: Array<Vector3> = [];
	for (const mesh of meshesOf(spin)) {
		const pos = mesh.geometry.getAttribute("position");
		for (let i = 0; i < pos.count; i++) {
			const v = new Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
			if (Math.hypot(v.y, v.z) > 0.045 && Math.hypot(v.y, v.z) < 0.15) {
				pts.push(v);
			}
		}
	}
	const groups: Array<Array<Vector3>> = [];
	for (const p of pts.toSorted((a, b) => a.x - b.x)) {
		const g = groups.at(-1);
		if (g !== undefined && Math.abs((g[0]?.x ?? 0) - p.x) < 0.1) {
			g.push(p);
		} else {
			groups.push([p]);
		}
	}
	return groups.map((g) => g.reduce((a, p) => a.add(p), new Vector3()).divideScalar(g.length));
};

const inValley = (model: Model, bank: number, x: number) => {
	const ys = model.parts
		.filter((p) => p.name === "valves" && p.bank === bank)
		.flatMap((p) => meshesOf(p.group).filter((m) => shapeOf(m) === undefined))
		.flatMap((m) => {
			const pos = m.geometry.getAttribute("position");
			return Array.from({ length: pos.count }, (_, i) =>
				Math.abs(pos.getX(i) - x) < 0.01 ? [pos.getY(i)] : [],
			).flat();
		});
	return ys.length > 0 && ys.reduce((n, y) => n + y, 0) / ys.length < 0;
};

const lobeTiming = (engine: Engine) => {
	if (engine.layout === "rotary" || engine.layout === "radial") {
		return [];
	}
	const model = modelOf(engine);
	const places = cylinderPlaces(engine);
	const spins = model.parts.filter((p) => p.name === "camshaft").flatMap((p) => p.group.children);
	const shared = engine.camsPerHead === 1 && engine.valvesPerCylinder === 4;
	const ends = Math.max(...places.map((c) => c.alongMm)) + engine.boreMm / 2;
	return spins.flatMap((spin) => {
		const bank = Math.sign(spin.position.z);
		const mine = places.filter((c) => c.bank === bank);
		const lobes = lobeCentres(spin).filter((l) => !shared || Math.abs(l.x) < ends / 100);
		return lobes.map((lobe) => {
			const cyl = mine.reduce((a, c) =>
				Math.abs(c.alongMm / 100 - lobe.x) < Math.abs(a.alongMm / 100 - lobe.x) ? c : a,
			);
			const sided =
				spins.length > 2 || engine.valvesPerCylinder === 4
					? spin.position.y > 0
					: lobe.x < cyl.alongMm / 100;
			const intake = shared ? inValley(model, bank, lobe.x) : sided;
			let best = -Infinity;
			let at = 0;
			for (let deg = 0; deg < 720; deg++) {
				model.turn(deg);
				const a = Math.atan2(lobe.z, lobe.y) + spin.rotation.x;
				const toward = -bank * Math.sin(a);
				if (toward > best) {
					best = toward;
					at = deg;
				}
			}
			const expected = (cyl.fireAtDeg + (intake ? INTAKE_PEAK_DEG : EXHAUST_PEAK_DEG)) % 720;
			const off = Math.abs(((((at - expected) % 720) + 1080) % 720) - 360);
			return off <= 1
				? "on time"
				: `${engine.slug} cyl ${cyl.n} ${intake ? "in" : "ex"} peaks at ${at}, not ${expected}`;
		});
	});
};

const turnRatio = (engine: Engine, bank: number) => {
	if (engine.layout === "rotary") {
		return [];
	}
	const banks = sectionBanks(cylinderPlaces(engine));
	const f = pistonFrame({
		kind: "piston",
		...engine,
		plugs: engine.plugsPerCylinder,
		banks,
	});
	const at = (deg: number) => {
		const b = banks[bank];
		return b === undefined ? undefined : bankPose(f, b, bank, deg);
	};
	const [a, z] = [at(100), at(110)];
	if (a === undefined || z === undefined) {
		return [];
	}
	const crankSvg = (p: typeof a) => (Math.atan2(p.crankPin[1], p.crankPin[0]) * 180) / Math.PI;
	const sweep = ((crankSvg(z) - crankSvg(a) + 540) % 360) - 180;
	const ratio = (key: "in" | "ex") =>
		Math.round(((z.camDeg[key] - a.camDeg[key]) / sweep) * 100) / 100;
	return [...new Set([ratio("in"), ratio("ex")])];
};

describe("section cams (src/cycle)", () => {
	it("G7 turns the drawn cams like the 3D camshafts: with the crank, against it on the 993, on both banks", () => {
		expect(
			Object.fromEntries(
				engines.flatMap((e) =>
					e.layout === "rotary" ? [] : [[e.slug, [...turnRatio(e, 0), ...turnRatio(e, 1)]]],
				),
			),
		).toEqual({
			"flat-six-993": [-0.5, -0.5],
			fa20: [0.5, 0.5],
			"2jz-gte": [0.5],
			"1fz-fe": [0.5],
			"1lr-gue": [0.5, 0.5],
			"1jz-gte": [0.5],
			k20a: [0.5],
			b58: [0.5],
			n54: [0.5],
			k24a2: [0.5],
			sr20det: [0.5],
			rb26dett: [0.5],
			"1gr-fe": [0.5, 0.5],
			fa24: [0.5, 0.5],
			"g16e-gts": [0.5],
			cb18: [0.5, 0.5],
			"merlin-66": [0.5, 0.5],
			"sakae-21": [0.5],
		});
	});
});

const inRoot = (model: Model) => (part: { group: Object3D }) => {
	model.root.updateMatrixWorld(true);
	const toRoot = model.root.matrixWorld.clone().invert();
	return meshesOf(part.group).flatMap((m) => {
		const pos = m.geometry.getAttribute("position");
		return Array.from({ length: pos.count }, (_, i) =>
			new Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).applyMatrix4(toRoot),
		);
	});
};

const angleOf = (v: Vector3) => ((Math.atan2(v.y, v.z) * 180) / Math.PI + 360) % 360;

const turnGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

const clusters = (angles: ReadonlyArray<number>) => {
	const sorted = [...angles].toSorted((a, b) => a - b);
	const groups: Array<Array<number>> = [];
	for (const a of sorted) {
		const g = groups.at(-1);
		if (g !== undefined && a - (g.at(-1) ?? a) < 4) {
			g.push(a);
		} else {
			groups.push([a]);
		}
	}
	const [first, ...rest] = groups;
	const last = rest.at(-1);
	if (first !== undefined && last !== undefined && (first[0] ?? 0) + 360 - (last.at(-1) ?? 0) < 4) {
		rest.pop();
		first.push(...last.map((a) => a - 360));
	}
	return [first ?? [], ...rest].map((g) => g.reduce((n, a) => n + a, 0) / g.length);
};

const buriedIntake = (engine: Engine, model: Model) => {
	if (engine.layout !== "radial") {
		return [];
	}
	const f = radialFrame({
		crank: { strokeMm: engine.strokeMm, rodMm: engine.rodMm },
		boreMm: engine.boreMm,
	});
	const of = (name: string) =>
		model.parts.filter((p) => p.name === name).flatMap((p) => meshesOf(p.group));
	const inBarrel = (m: Mesh, v: Vector3) => {
		const q = m.worldToLocal(v.clone());
		return Math.hypot(q.x, q.y) < f.bore + 0.18 && q.z > f.caseR && q.z < f.deck;
	};
	const inCase = (m: Mesh, v: Vector3) => {
		m.geometry.computeBoundingBox();
		const box = m.geometry.boundingBox;
		const q = m.worldToLocal(v.clone());
		return box !== null && q.x > box.min.x && q.x < box.max.x && Math.hypot(q.y, q.z) < f.caseR;
	};
	const hits = new Set<string>();
	const v = new Vector3();
	for (const pipe of of("intake")) {
		const pos = pipe.geometry.getAttribute("position");
		for (let i = 0; i < pos.count; i++) {
			pipe.localToWorld(v.fromBufferAttribute(pos, i));
			if (of("barrel").some((m) => inBarrel(m, v))) {
				hits.add(`${engine.slug} intake in a barrel`);
			}
			if (of("case").some((m) => inCase(m, v))) {
				hits.add(`${engine.slug} intake in the crankcase`);
			}
		}
	}
	return [...hits];
};

const radialRodsOut = (engine: Engine, model: Model) => {
	if (engine.layout !== "radial") {
		return [];
	}
	const f = radialFrame(
		engine === undefined
			? { crank: { strokeMm: 0, rodMm: 0 }, boreMm: 0 }
			: {
					crank: { strokeMm: engine.strokeMm, rodMm: engine.rodMm },
					boreMm: engine.boreMm,
				},
	);
	const places = cylinderPlaces(engine);
	const held = (v: Vector3) =>
		Math.hypot(v.y, v.z) < f.caseR ||
		places.some((c) => {
			const u = new Vector3(
				0,
				Math.sin((axisDeg(c) * Math.PI) / 180),
				Math.cos((axisDeg(c) * Math.PI) / 180),
			);
			const p = v.clone().setX(v.x - c.alongMm / 100);
			return (
				p.dot(u) > 0 &&
				p
					.clone()
					.sub(u.multiplyScalar(p.dot(u)))
					.length() < f.bore
			);
		});
	const found = new Set<string>();
	for (let deg = 0; deg < 360; deg += 30) {
		model.turn(deg);
		const points = inRoot(model);
		for (const rod of model.parts.filter((p) => p.name === "rod")) {
			if (points(rod).some((v) => !held(v))) {
				found.add(`${engine.slug} at ${deg}`);
			}
		}
	}
	return [...found];
};

const ringTiming = (engine: Engine) => {
	if (engine.layout !== "radial") {
		return [];
	}
	const model = buildEngine(engine, surface);
	const places = cylinderPlaces(engine);
	const points = inRoot(model);
	const feet = model.parts
		.filter((p) => p.name === "pushrods")
		.flatMap((p) => points(p).filter((v) => Math.hypot(v.y, v.z) < 1.9));
	const tracks: Array<Array<Vector3>> = [];
	for (const v of feet.toSorted((a, b) => a.x - b.x)) {
		const t = tracks.at(-1);
		if (t !== undefined && v.x - (t.at(-1)?.x ?? v.x) < 0.05) {
			t.push(v);
		} else {
			tracks.push([v]);
		}
	}
	const rings = model.parts.filter((p) => p.name === "camshaft");
	return tracks.flatMap((mine) => {
		const x = mine.reduce((n, v) => n + v.x, 0) / mine.length;
		return clusters(mine.map(angleOf)).map((at) => {
			const row = places.filter((c) => Math.abs(c.alongMm / 100 - x) < 1.2);
			const cyl = row.reduce((a, c) => (turnGap(axisDeg(c), at) < turnGap(axisDeg(a), at) ? c : a));
			const intake = x > cyl.alongMm / 100 - 0.9;
			const when = cyl.fireAtDeg + (intake ? INTAKE_PEAK_DEG : EXHAUST_PEAK_DEG);
			model.turn(when);
			const track = rings.flatMap(points).filter((v) => Math.abs(v.x - x) < 0.05);
			const top = Math.max(...track.map((v) => Math.hypot(v.y, v.z)));
			const lobes = clusters(track.filter((v) => Math.hypot(v.y, v.z) > top - 0.02).map(angleOf));
			return lobes.some((l) => turnGap(l, at) < 2)
				? "on time"
				: `${engine.slug} cyl ${cyl.n} ${intake ? "in" : "ex"} at ${Math.round(at)}°: lobes ${lobes.map(Math.round).join(", ")}`;
		});
	});
};

describe("radial parts (src/stage/parts/radial)", { timeout: 30_000 }, () => {
	const sakae = engine("sakae-21");
	const shuffled =
		sakae.layout === "radial"
			? { ...sakae, firingOrder: [1, 6, 11, 2, 7, 12, 3, 8, 13, 4, 9, 14, 5, 10] }
			: sakae;

	it("G21 keeps every master and articulated rod inside the crankcase or its own bore through a turn", () =>
		expect(radialRodsOut(sakae, buildEngine(sakae, surface))).toEqual([]));

	it("G21 calibration: catches rods slid along the crank, out of their bores", () => {
		const model = buildEngine(sakae, surface);
		for (const p of model.parts.filter((x) => x.name === "rod")) {
			p.group.position.x += 0.8;
		}
		expect(radialRodsOut(sakae, model)).not.toEqual([]);
	});

	it("G22 brings a cam ring lobe under every pushrod when its valve should be fully open", () => {
		const timing = ringTiming(sakae);
		expect(timing.filter((t) => t !== "on time")).toEqual([]);
		expect(timing).toHaveLength(28);
	});

	it("G22 calibration: catches a firing order the rings were not cut for", () =>
		expect(ringTiming(shuffled).filter((t) => t !== "on time")).not.toEqual([]));
});

const windings = (m: Mesh) => {
	const pos = m.geometry.getAttribute("position");
	const index = m.geometry.getIndex();
	const corner = (i: number) =>
		new Vector3().fromBufferAttribute(pos, index?.getX(i) ?? i).applyMatrix4(m.matrixWorld);
	return Array.from({ length: (index?.count ?? pos.count) / 3 }, (_, t) => {
		const [a, b, c] = [corner(3 * t), corner(3 * t + 1), corner(3 * t + 2)];
		return { a, b, c, out: b.clone().sub(a).cross(c.clone().sub(a)) };
	});
};

const AWRY = new Vector3(0.31, 0.83, 0.46).normalize();

const holds = (solid: ReturnType<typeof windings>, v: Vector3) => {
	const ray = new Ray(v, AWRY);
	const hit = new Vector3();
	return (
		solid.reduce(
			(n, { a, b, c, out }) =>
				ray.intersectTriangle(a, b, c, false, hit) === null ? n : n + Math.sign(out.dot(AWRY)),
			0,
		) !== 0
	);
};

const cornersOf = (solid: ReturnType<typeof windings>) => [
	...new Map(
		solid
			.flatMap(({ a, b, c }) => [a, b, c])
			.map(
				(v) =>
					[
						v
							.toArray()
							.map((n) => n.toFixed(4))
							.join(),
						v,
					] as const,
			),
	).values(),
];

const pinX = (p: Part | undefined) => p?.group.children[0]?.position.x ?? Number.NaN;

const rodClashes = (model: Model) => {
	const rods = model.parts.filter((p) => p.name === "rod");
	const fork = rods.find((p) => meshesOf(p.group).some((m) => shapeOf(m) === "forked"));
	const plain = rods.find((p) => p.bank !== fork?.bank && Math.abs(pinX(p) - pinX(fork)) < 1e-6);
	return [0, 45, 90, 135, 180, 225, 270, 315].filter((deg) => {
		model.turn(deg);
		model.root.updateMatrixWorld(true);
		const [a, b] = [fork, plain].map((p) =>
			p === undefined ? [] : meshesOf(p.group).flatMap(windings),
		);
		return (
			a === undefined ||
			b === undefined ||
			a.length * b.length === 0 ||
			cornersOf(a).some((v) => holds(b, v)) ||
			cornersOf(b).some((v) => holds(a, v))
		);
	});
};

const plugsDrawn = (engine: Engine) =>
	new Set(
		modelOf(engine)
			.parts.flatMap((p) => meshesOf(p.group))
			.filter((m) => shapeOf(m) === "plug")
			.map((m) => m.parent),
	).size;

const pitchR = (tip: number | undefined, teeth: number) => ((tip ?? 0) * teeth) / (teeth + 2);

describe("aero V parts (src/stage/parts/aero)", { timeout: 30_000 }, () => {
	const merlin = engine("merlin-66");
	const fresh = () => buildEngine(merlin, surface);

	it("G26 straddles the plain rod with the forked rod on their shared crank pin, clear of it through a turn", () =>
		expect(rodClashes(fresh())).toEqual([]));

	it("G26 calibration: catches a fork slid along the crank pin into the plain rod", () => {
		const model = fresh();
		for (const p of model.parts.filter((x) => x.name === "rod" && x.bank === 1)) {
			for (const m of meshesOf(p.group)) {
				m.position.x += 0.1;
			}
		}
		expect(rodClashes(model)).not.toEqual([]);
	});

	it("G27 turns the propeller against the crank at 21/44 of its speed, its shaft above the crank by the two gears' pitch radii", () => {
		const model = fresh();
		model.turn(90);
		const groups = model.parts.find((p) => p.name === "propeller")?.group.children ?? [];
		const gears = groups.map((g) => {
			const [m] = meshesOf(g).filter((x) => shapeOf(x) === "gear");
			const pos = m?.geometry.getAttribute("position");
			const radii = Array.from({ length: pos?.count ?? 0 }, (_, i) =>
				Math.hypot(pos?.getY(i) ?? 0, pos?.getZ(i) ?? 0),
			);
			return { y: g.position.y, turn: g.rotation.x, tip: Math.max(...radii) };
		});
		const [slow, fast] = gears.toSorted((a, b) => b.y - a.y);
		const crank = model.parts.find((p) => p.name === "crank")?.group.children[0]?.rotation.x ?? 0;
		expect(fast?.y).toBe(0);
		expect(fast?.turn).toBe(crank);
		expect((slow?.turn ?? 0) / crank).toBeCloseTo(-21 / 44, 9);
		expect(pitchR(slow?.tip, 44) + pitchR(fast?.tip, 21)).toBeCloseTo(slow?.y ?? 0, 2);
	});

	it("G28 bends one exhaust stub per cylinder rearwards, away from the propeller, on the outside of the V", () => {
		const model = fresh();
		const points = inRoot(model);
		const shaft = model.parts.filter((p) => p.name === "propeller").flatMap(points);
		const stubs = model.parts.filter((p) => p.name === "exhaust");
		const bent = (merlin.layout === "v" ? cylinderPlaces(merlin) : []).filter((c) => {
			const x = c.alongMm / 100;
			const own = stubs
				.filter((p) => p.bank === c.bank)
				.flatMap(points)
				.filter((v) => v.x > x - 1 && v.x < x + 0.3);
			const tip = own.reduce((a, v) => (Math.abs(v.z) > Math.abs(a.z) ? v : a));
			return tip.x < x - 0.5 && Math.sign(tip.z) === -c.bank;
		});
		expect(bent).toHaveLength(12);
		expect(Math.min(...shaft.map((v) => v.x))).toBeGreaterThan(0);
	});

	it("G29 draws as many spark plugs as the engine has, whatever cools it", () =>
		expect(
			engines.flatMap((e) =>
				e.layout === "rotary" ||
				e.layout === "radial" ||
				plugsDrawn(e) === e.cylinders * e.plugsPerCylinder
					? []
					: [`${e.slug} ${plugsDrawn(e)}`],
			),
		).toEqual([]));

	it("G30 leaves the car's flywheel, chain and belt off a supercharged V", () => {
		expect([...built(merlin)].filter((n) => n === "belt" || n === "fan")).toEqual([]);
		expect(
			modelOf(merlin)
				.parts.flatMap((p) => meshesOf(p.group))
				.filter((m) => shapeOf(m) === "flywheel"),
		).toEqual([]);
	});
});
