import { CylinderGeometry, Group, Shape, TorusGeometry } from "three";
import type { BufferGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { axisDeg, crankTurn, pinDeg, pistonPose } from "../../lib/cylinders";
import type { CylinderPlace } from "../../lib/cylinders";
import { EXHAUST_PEAK_DEG, INTAKE_PEAK_DEG } from "../../lib/valves";
import {
	ALONG_X,
	ALONG_Z,
	ORIGIN,
	bake,
	extrude,
	hole,
	lathe,
	merged,
	mesh,
	toYZ,
	tube,
} from "../kit";
import type { Triple } from "../kit";
import { MM, part, still, xOf } from "../rig";
import type { Build, Built, Part } from "../rig";
import { shapedMesh } from "./fittings";
import { onTilt } from "./vee";

const rad = (deg: number) => (deg * Math.PI) / 180;

const RING_R = 1.55;
const LOBE = 0.1;
const KNUCKLE = 0.55;
const VALVE_X = 0.3;
const LANE_Y = 0.22;
const TRACK = 0.07;

export const radialFrame = (b: Pick<Build, "crank" | "boreMm">) => {
	const r = b.crank.strokeMm / 2 / MM;
	const rod = b.crank.rodMm / MM;
	const bore = b.boreMm / 2 / MM;
	const pinUp = (b.boreMm * 0.32) / MM;
	const deck = r + rod + pinUp + 0.06;
	return {
		r,
		rod,
		bore,
		pinUp,
		deck,
		caseR: rod - r + pinUp - 0.15,
		push: bore + 0.28,
		tip: deck + 0.8,
	};
};

type Frame = ReturnType<typeof radialFrame>;

const rowsOf = (places: ReadonlyArray<CylinderPlace>) =>
	[...new Set(places.map(xOf))].map((x) => places.filter((c) => xOf(c) === x));

const aim = (p: Part, c: CylinderPlace, out: number) => {
	const rho = rad(c.tiltDeg);
	p.group.rotation.x = rho;
	p.explode.set(...onTilt(rho, [0, 0, out]));
	return p;
};

const along = (g: BufferGeometry) => bake(g, ORIGIN, ALONG_Z);

type Valve = { x: number; y: number; peak: number };

const valvesOf = (f: Frame): ReadonlyArray<Valve & { push: number }> => [
	{ x: VALVE_X, y: -LANE_Y, peak: INTAKE_PEAK_DEG, push: -f.push + TRACK },
	{ x: -VALVE_X, y: LANE_Y, peak: EXHAUST_PEAK_DEG, push: -f.push - TRACK },
];

const finned = (f: Frame) => {
	const pts: Array<readonly [number, number]> = [
		[f.bore, f.caseR - 0.12],
		[f.bore + 0.06, f.caseR - 0.12],
		[f.bore + 0.06, f.caseR + 0.02],
		[f.bore + 0.13, f.caseR + 0.02],
		[f.bore + 0.13, f.caseR + 0.08],
	];
	const from = f.caseR + 0.14;
	const n = Math.floor((f.deck - 0.04 - from) / 0.065);
	for (let i = 0; i < n; i++) {
		const h = from + i * 0.065;
		const deep = f.bore + 0.1 + (0.08 * i) / n;
		pts.push([f.bore + 0.05, h], [deep, h], [deep, h + 0.022], [f.bore + 0.05, h + 0.022]);
	}
	pts.push([f.bore + 0.05, f.deck], [f.bore, f.deck]);
	return along(lathe(pts, 28));
};

const headOf = (f: Frame) => {
	const pts: Array<readonly [number, number]> = [[f.bore + 0.08, f.deck]];
	for (let i = 0; i < 8; i++) {
		const h = f.deck + 0.06 + i * 0.065;
		const w = f.bore + 0.24 - i * i * 0.008;
		pts.push([w - 0.14, h], [w, h], [w, h + 0.024], [w - 0.14, h + 0.024]);
	}
	pts.push([0.32, f.deck + 0.64], [0, f.deck + 0.66]);
	const geo = [along(lathe(pts, 28))];
	for (const v of valvesOf(f)) {
		const z = f.deck + 0.4;
		geo.push(
			bake(new RoundedBoxGeometry(0.1, 0.12, f.tip - z, 1, 0.03), [
				(v.x + v.push) / 2,
				v.y,
				(f.tip + z) / 2,
			]),
		);
	}
	return geo;
};

const plugAt = (x: number, z: number, lean: number) =>
	bake(
		lathe(
			[
				[0.03, 0],
				[0.05, 0],
				[0.05, 0.12],
				[0.07, 0.12],
				[0.07, 0.2],
				[0.04, 0.22],
				[0.035, 0.36],
			],
			14,
		)
			.rotateZ(-lean)
			.translate(x, 0, z),
	);

const pistonOf = (f: Frame, boreMm: number) => {
	const len = (boreMm * 0.62) / MM;
	const r = f.bore - 0.01;
	return along(
		lathe([
			[0, f.pinUp],
			[r, f.pinUp],
			[r, f.pinUp - 0.08],
			[r - 0.02, f.pinUp - 0.08],
			[r - 0.02, f.pinUp - 0.12],
			[r, f.pinUp - 0.12],
			[r, f.pinUp - len],
			[r - 0.04, f.pinUp - len],
			[r - 0.04, f.pinUp - 0.06],
			[0, f.pinUp - 0.06],
		]),
	);
};

export const radialCylinders = (b: Build): Built => {
	const f = radialFrame(b);
	const { surface } = b;
	const barrelGeo = finned(f);
	const headGeo = headOf(f);
	const pistonGeo = pistonOf(f, b.boreMm);
	const wristGeo = bake(new CylinderGeometry(0.1, 0.1, f.bore * 1.9, 16), ORIGIN, ALONG_X);
	const parts: Array<Part> = [];
	const moves: Array<(deg: number) => void> = [];
	for (const c of b.places) {
		const x = xOf(c);
		const barrel = aim(part("barrel", ORIGIN), c, 3.0);
		mesh(barrelGeo, surface.cast, barrel.group, [x, 0, 0]);

		const head = aim(part("head", ORIGIN), c, 3.8);
		merged(
			headGeo.map((g) => g.clone().translate(x, 0, 0)),
			surface.cast,
			head.group,
		);
		shapedMesh(
			"plug",
			[1, -1].map((v) => plugAt(x + v * 0.56, f.deck + 0.26, v * 1.2)),
			surface.ceramic,
			head.group,
		);

		const valves = aim(part("valves", ORIGIN), c, 4.6);
		const stems = [];
		const rockers = [];
		for (const v of valvesOf(f)) {
			const vx = x + v.x;
			stems.push(
				bake(
					new CylinderGeometry(0.17, 0.05, 0.05, 20),
					[vx, v.y, f.deck + 0.035],
					[-Math.PI / 2, 0, 0],
				),
				bake(
					new CylinderGeometry(0.025, 0.025, f.tip - f.deck, 8),
					[vx, v.y, (f.tip + f.deck) / 2],
					ALONG_Z,
				),
				...[0, 1, 2, 3].map((i) =>
					bake(new TorusGeometry(0.07, 0.012, 6, 16), [vx, v.y, f.tip - 0.22 + i * 0.05]),
				),
			);
			const far = x + v.push;
			rockers.push(
				bake(new RoundedBoxGeometry(Math.abs(vx - far) + 0.1, 0.08, 0.07, 1, 0.025), [
					(vx + far) / 2,
					v.y,
					f.tip + 0.04,
				]),
				bake(new CylinderGeometry(0.05, 0.05, 0.16, 12), [(vx + far) / 2, v.y, f.tip + 0.04]),
			);
		}
		merged(stems, surface.steel, valves.group);
		shapedMesh("follower", rockers, surface.machined, valves.group);

		const pushrods = aim(part("pushrods", ORIGIN), c, 2.2);
		merged(
			valvesOf(f).flatMap((v) => {
				const foot = RING_R + LOBE + 0.02;
				return [
					bake(
						new CylinderGeometry(0.03, 0.03, f.tip - foot, 8),
						[x + v.push, v.y, (f.tip + foot) / 2],
						ALONG_Z,
					),
					bake(
						new CylinderGeometry(0.055, 0.055, f.deck - f.caseR, 12),
						[x + v.push, v.y, (f.deck + f.caseR) / 2 + 0.1],
						ALONG_Z,
					),
				];
			}),
			surface.steel,
			pushrods.group,
		);

		const pistonPart = aim(part("piston", ORIGIN), c, 1.2);
		const piston = new Group();
		mesh(pistonGeo, surface.machined, piston);
		mesh(wristGeo, surface.steel, piston);
		pistonPart.group.add(piston);
		moves.push((deg) => {
			piston.position.set(x, 0, pistonPose(c, b.crank, deg).reachMm / MM);
		});
		parts.push(barrel, head, pistonPart, valves, pushrods);
	}
	return {
		parts,
		turn: (deg) => {
			for (const move of moves) {
				move(deg);
			}
		},
	};
};

const toward = (from: readonly [number, number], to: readonly [number, number]) =>
	Math.atan2(to[0] - from[0], to[1] - from[1]);

const onAxis = (deg: number, reach: number): readonly [number, number] => [
	reach * Math.sin(rad(deg)),
	reach * Math.cos(rad(deg)),
];

const eye = (z: number, r: number) =>
	bake(new CylinderGeometry(r, r, 0.12, 20), [0, 0, z], ALONG_X);

export const radialRods = (b: Build): Built => {
	const f = radialFrame(b);
	const { surface } = b;
	const short = f.rod - KNUCKLE;
	const linkGeo = [
		bake(new RoundedBoxGeometry(0.08, 0.11, short, 1, 0.03), [0, 0, short / 2]),
		eye(0, 0.09),
		eye(short, 0.08),
	];
	const parts: Array<Part> = [];
	const moves: Array<(deg: number) => void> = [];
	for (const row of rowsOf(b.places)) {
		const [master, ...others] = row;
		if (master === undefined) {
			continue;
		}
		const x = xOf(master);
		const p = part("rod", [Math.sign(x) * 0.45, 0, 0]);
		const hub = new Group();
		merged(
			[
				bake(new CylinderGeometry(KNUCKLE + 0.14, KNUCKLE + 0.14, 0.1, 40), ORIGIN, ALONG_X),
				bake(new RoundedBoxGeometry(0.12, 0.17, f.rod, 1, 0.04), [0, 0, f.rod / 2]),
				eye(f.rod, 0.11),
				...others.map((c) => {
					const [y, z] = onAxis(axisDeg(c) - axisDeg(master), KNUCKLE);
					return bake(new CylinderGeometry(0.05, 0.05, 0.16, 12), [0, y, z], ALONG_X);
				}),
			],
			surface.cast,
			hub,
		);
		p.group.add(hub);
		const links = others.map((c) => {
			const link = new Group();
			shapedMesh(
				"articulated",
				linkGeo.map((g) => g.clone()),
				surface.cast,
				link,
			);
			p.group.add(link);
			return { c, link };
		});
		parts.push(p);
		moves.push((deg) => {
			const pin = onAxis(pinDeg(master) + deg, f.r);
			const lean = toward(
				pin,
				onAxis(axisDeg(master), pistonPose(master, b.crank, deg).reachMm / MM),
			);
			hub.position.set(x, ...pin);
			hub.rotation.x = -lean;
			for (const { c, link } of links) {
				const knuckle = onAxis((lean * 180) / Math.PI + axisDeg(c) - axisDeg(master), KNUCKLE);
				const at: readonly [number, number] = [pin[0] + knuckle[0], pin[1] + knuckle[1]];
				link.position.set(x, ...at);
				link.rotation.x = -toward(at, onAxis(axisDeg(c), pistonPose(c, b.crank, deg).reachMm / MM));
			}
		});
	}
	for (const g of linkGeo) {
		g.dispose();
	}
	return {
		parts,
		turn: (deg) => {
			for (const move of moves) {
				move(deg);
			}
		},
	};
};

export const radialCrank = (b: Build): Built => {
	const f = radialFrame(b);
	const xs = b.places.map(xOf);
	const front = Math.min(...xs) - f.push - 0.9;
	const rear = Math.max(...xs) + 1.2;
	const p = part("crank", ORIGIN);
	const shaft = new Group();
	p.group.add(shaft);
	const web = new Shape();
	web.absarc(0, -f.r * 0.1, 0.95, Math.PI * 1.15, Math.PI * 1.85, false);
	web.lineTo(0.3, f.r);
	web.absarc(0, f.r, 0.3, 0, Math.PI, false);
	web.closePath();
	const body = [
		bake(new CylinderGeometry(0.3, 0.3, rear - front, 36), [(rear + front) / 2, 0, 0], ALONG_X),
	];
	for (const row of rowsOf(b.places)) {
		const c = row[0];
		if (c === undefined) {
			continue;
		}
		const a = rad(pinDeg(c));
		const x = xOf(c);
		body.push(
			bake(
				new CylinderGeometry(0.28, 0.28, 0.4, 28),
				[x, f.r * Math.sin(a), f.r * Math.cos(a)],
				ALONG_X,
			),
		);
		for (const side of [-0.25, 0.25]) {
			body.push(bake(toYZ(extrude(web, 0.1, 0.01)), [x + side, 0, 0], [Math.PI / 2 - a, 0, 0]));
		}
	}
	merged(body, b.surface.machined, shaft);
	return {
		parts: [p],
		turn: (deg) => {
			shaft.rotation.x = crankTurn(deg);
		},
	};
};

const lobeShape = (lobes: ReadonlyArray<number>, base: number) => {
	const s = new Shape();
	for (let a = 0; a < 360; a += 2) {
		const near = Math.min(...lobes.map((l) => Math.abs(((((a - l) % 360) + 540) % 360) - 180)));
		const r = base + (near < 25 ? LOBE * Math.cos((Math.PI * near) / 50) ** 2 : 0);
		const [y, z] = [r * Math.sin(rad(a)), r * Math.cos(rad(a))];
		if (a === 0) {
			s.moveTo(-z, y);
		} else {
			s.lineTo(-z, y);
		}
	}
	s.closePath();
	s.holes.push(hole(base - 0.14));
	return s;
};

export const camRings = (b: Build): Built => {
	const f = radialFrame(b);
	const spins: Array<{ spin: Group; k: number }> = [];
	const parts = rowsOf(b.places).flatMap((row) => {
		const [c] = row;
		if (c === undefined) {
			return [];
		}
		const k = row.length + 1;
		const p = part("camshaft", ORIGIN);
		const spin = new Group();
		merged(
			valvesOf(f).map((v) => {
				const offset = (Math.atan2(v.y, RING_R + LOBE) * 180) / Math.PI;
				const first = axisDeg(c) + offset - (c.fireAtDeg + v.peak) / k;
				const lobes = Array.from({ length: k / 2 }, (_, j) => first + (j * 720) / k);
				return bake(toYZ(extrude(lobeShape(lobes, RING_R), 0.07, 0, 4)), [xOf(c) + v.push, 0, 0]);
			}),
			b.surface.machined,
			spin,
		);
		p.group.add(spin);
		spins.push({ spin, k });
		return [p];
	});
	return {
		parts,
		turn: (deg) => {
			for (const { spin, k } of spins) {
				spin.rotation.x = crankTurn(deg / k);
			}
		},
	};
};

const ends = (b: Build) => {
	const f = radialFrame(b);
	const xs = b.places.map(xOf);
	return { f, front: Math.min(...xs) - f.bore - 0.4, rear: Math.max(...xs) + f.bore + 0.3 };
};

export const radialCase = (b: Build): Built => {
	const { f, front, rear } = ends(b);
	const nose = front - 1.1;
	const half = (name: "front" | "rear") => {
		const p = part("case", [name === "front" ? -3.2 : 3.2, 0, 0]);
		const pts: ReadonlyArray<readonly [number, number]> =
			name === "front"
				? [
						[0.45, -nose],
						[1.1, -nose],
						[1.4, -front + 0.45],
						[f.caseR - 0.2, -front + 0.1],
						[f.caseR, -front],
						[f.caseR, 0],
						[f.caseR - 0.15, 0],
					]
				: [
						[f.caseR - 0.15, 0],
						[f.caseR, 0],
						[f.caseR, -rear],
						[f.caseR - 0.3, -rear - 0.1],
						[0.4, -rear - 0.1],
					];
		merged([bake(lathe(pts, 56), ORIGIN, ALONG_X)], b.surface.cast, p.group);
		return p;
	};
	return { parts: [half("front"), half("rear")], turn: still };
};

export const supercharger = (b: Build): Built => {
	const { f, rear } = ends(b);
	const p = part("supercharger", [4.5, 0, 0]);
	const x0 = rear + 0.1;
	merged(
		[
			bake(
				lathe(
					[
						[0.4, -x0],
						[f.caseR - 0.25, -x0],
						[f.caseR - 0.05, -x0 - 0.25],
						[f.caseR - 0.1, -x0 - 0.65],
						[1.5, -x0 - 0.8],
						[1.1, -x0 - 1.3],
						[0.3, -x0 - 1.4],
					],
					56,
				),
				ORIGIN,
				ALONG_X,
			),
		],
		b.surface.cast,
		p.group,
	);
	shapedMesh(
		"carburettor",
		[
			bake(new RoundedBoxGeometry(0.55, 0.6, 0.5, 2, 0.06), [x0 + 0.95, 0, f.caseR + 0.1]),
			bake(new CylinderGeometry(0.2, 0.24, 0.35, 20), [x0 + 0.95, 0, f.caseR + 0.5]),
			tube(
				[
					[x0 + 0.95, 0, f.caseR - 0.15],
					[x0 + 0.95, 0, f.caseR - 0.5],
					[x0 + 0.75, 0, f.caseR - 0.8],
				],
				0.14,
				12,
			),
		],
		b.surface.paint,
		p.group,
	);
	return { parts: [p], turn: still };
};

const portOf = (c: CylinderPlace, x: number, z: number): Triple =>
	onTilt(rad(c.tiltDeg), [xOf(c) + x, 0, z]);

export const radialIntake = (b: Build): Built => {
	const { f, rear } = ends(b);
	const p = part("intake", [2.2, 0, 0]);
	merged(
		b.places.map((c) => {
			const out = onTilt(rad(c.tiltDeg), [rear + 0.3, 0, f.caseR - 0.3]);
			const bend = portOf(c, 0.9, f.deck - 0.5);
			return tube(
				[out, [rear, out[1] * 1.25, out[2] * 1.25], bend, portOf(c, 0.45, f.deck + 0.25)],
				0.08,
				20,
			);
		}),
		b.surface.pipe,
		p.group,
	);
	return { parts: [p], turn: still };
};

export const collector = (b: Build): Built => {
	const { f, front } = ends(b);
	const p = part("exhaust", [-2.4, 0, 0]);
	const ringX = front - 0.5;
	const ringR = f.deck - 0.6;
	merged(
		[
			bake(new TorusGeometry(ringR, 0.16, 12, 96), [ringX, 0, 0], [0, Math.PI / 2, 0]),
			...b.places.map((c) => {
				const out = portOf(c, -0.45, f.deck + 0.2);
				const ring = onTilt(rad(c.tiltDeg), [ringX, 0, ringR]);
				return tube(
					[out, portOf(c, -0.9, f.deck - 0.1), [ringX + 0.3, ring[1], ring[2]], ring],
					0.09,
					16,
				);
			}),
		],
		b.surface.pipe,
		p.group,
	);
	return { parts: [p], turn: still };
};

export const propeller = (b: Build): Built => {
	const { front } = ends(b);
	const p = part("propeller", [-5.0, 0, 0]);
	const gearX = front - 0.65;
	const tip = front - 2.6;
	merged(
		[
			bake(new CylinderGeometry(0.32, 0.36, gearX - tip, 32), [(gearX + tip) / 2, 0, 0], ALONG_X),
			bake(new CylinderGeometry(0.55, 0.55, 0.12, 36), [gearX - 0.5, 0, 0], ALONG_X),
		],
		b.surface.machined,
		p.group,
	);
	shapedMesh(
		"gear",
		[
			bake(new TorusGeometry(0.85, 0.08, 10, 60), [gearX, 0, 0], [0, Math.PI / 2, 0]),
			bake(new CylinderGeometry(0.22, 0.22, 0.16, 24), [gearX, 0, 0], ALONG_X),
			...[0, 1, 2, 3].map((i) =>
				bake(
					new CylinderGeometry(0.28, 0.28, 0.16, 24),
					[gearX, 0.52 * Math.sin((i * Math.PI) / 2), 0.52 * Math.cos((i * Math.PI) / 2)],
					ALONG_X,
				),
			),
		],
		b.surface.steel,
		p.group,
	);
	return { parts: [p], turn: still };
};
