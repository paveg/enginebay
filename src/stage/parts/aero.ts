import { CylinderGeometry, Group, Shape, TorusGeometry } from "three";
import type { BufferGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { crankTurn } from "../../lib/cylinders";
import type { CylinderPlace } from "../../lib/cylinders";
import {
	ALONG_X,
	ORIGIN,
	bake,
	circle,
	extrude,
	hex,
	hull,
	lathe,
	merged,
	toYZ,
	tube,
} from "../kit";
import { banksOf, deckShift, outgrown, part, span, still, xOf } from "../rig";
import type { Build, Built } from "../rig";
import { caseBox } from "./case";
import { intercoolerCore, shapedMesh } from "./fittings";
import { GAP_CENTRE, TOOTH_CENTRE, gearShape, meshing } from "./gears";
import { onTilt, tiltOf } from "./vee";

const PINION_TEETH = 21;
const WHEEL_TEETH = 44;
const PINION_R = 0.46;
const WHEEL_R = (PINION_R * WHEEL_TEETH) / PINION_TEETH;
const PROPELLER_Y = PINION_R + WHEEL_R;
const GEAR_WIDTH = 0.34;

const noseAt = (b: Build) => caseBox(b).half + 0.06;
const backAt = (b: Build) => -caseBox(b).half - 0.06;

const turned = (pts: ReadonlyArray<readonly [number, number]>, y: number) =>
	bake(lathe(pts, 56), [0, y, 0], [0, 0, -Math.PI / 2]);

export const noseCase = (b: Build): Built => {
	const x = noseAt(b);
	const p = part("case", [1.5, 0, 0]);
	const outline = (grow: number) =>
		new Shape([
			...hull([...circle(0, 0.72 + grow), ...circle(PROPELLER_Y, WHEEL_R + 0.16 + grow)]),
		]);
	merged(
		[
			bake(toYZ(extrude(outline(0.1), 0.1, 0.02)), [x + 0.07, 0, 0]),
			bake(toYZ(extrude(outline(0), 0.74, 0.05)), [x + 0.42, 0, 0]),
			turned(
				[
					[1.06, x + 0.8],
					[0.98, x + 0.95],
					[0.66, x + 1.1],
					[0.56, x + 1.55],
					[0.5, x + 1.62],
					[0.3, x + 1.62],
				],
				PROPELLER_Y,
			),
		],
		b.surface.cast,
		p.group,
	);
	return { parts: [p], turn: still };
};

const spur = (teeth: number, pitchR: number, bore: number, from: number) =>
	toYZ(extrude(gearShape({ ...meshing(teeth, pitchR), bore, from }), GEAR_WIDTH));

export const airscrew = (b: Build): Built => {
	const { surface } = b;
	const x = noseAt(b) + 0.42;
	const tip = noseAt(b) + 2.5;
	const p = part("propeller", [3.3, 0, 0]);
	const slow = new Group();
	slow.position.set(0, PROPELLER_Y, 0);
	const fast = new Group();
	p.group.add(slow, fast);
	merged(
		[
			turned(
				[
					[0, x - 0.3],
					[0.24, x - 0.3],
					[0.24, tip - 0.75],
					[0.46, tip - 0.75],
					[0.46, tip - 0.63],
					[0.27, tip - 0.63],
					[0.27, tip - 0.1],
					[0.2, tip],
					[0, tip],
				],
				0,
			),
			...Array.from({ length: 16 }, (_, i) =>
				bake(
					new RoundedBoxGeometry(0.46, 0.03, 0.05, 1, 0.01).translate(tip - 0.36, 0.275, 0),
					ORIGIN,
					[(i * Math.PI) / 8, 0, 0],
				),
			),
		],
		surface.machined,
		slow,
	);
	shapedMesh(
		"gear",
		[bake(spur(WHEEL_TEETH, WHEEL_R, 0.26, GAP_CENTRE), [x, 0, 0], [-Math.PI / 2, 0, 0])],
		surface.steel,
		slow,
	);
	shapedMesh(
		"gear",
		[bake(spur(PINION_TEETH, PINION_R, 0.2, TOOTH_CENTRE), [x, 0, 0], [Math.PI / 2, 0, 0])],
		surface.steel,
		fast,
	);
	return {
		parts: [p],
		turn: (deg) => {
			fast.rotation.x = crankTurn(deg);
			slow.rotation.x = -crankTurn((deg * PINION_TEETH) / WHEEL_TEETH);
		},
	};
};

const inletAt = (b: Build, c: CylinderPlace, out: number, z: number) =>
	onTilt(tiltOf(b.places, c.bank), [
		xOf(c),
		-0.47 * outgrown(b.boreMm) - out,
		c.bank * deckShift(b)(z),
	]);

const trunkY = (b: Build) => Math.max(...b.places.map((c) => inletAt(b, c, 0.42, 2.24)[1]));

export const inductionTrunk = (b: Build): Built => {
	const { places, surface } = b;
	const y = trunkY(b);
	const p = part("intake", [0, 3.4, 0]);
	const front = span(places) + 0.5;
	const back = backAt(b) - 0.45;
	const cast: Array<BufferGeometry> = [
		bake(new RoundedBoxGeometry(front - back, 0.56, 0.9, 5, 0.2), [(front + back) / 2, y, 0]),
	];
	for (const c of places) {
		const port = inletAt(b, c, 0.2, 2.22);
		const out = inletAt(b, c, 0.42, 2.24);
		cast.push(
			tube([port, out, [xOf(c), y, out[2] * 0.35]], 0.16, 16),
			bake(new TorusGeometry(0.17, 0.03, 8, 24), port, [
				tiltOf(places, c.bank) + Math.PI / 2,
				0,
				0,
			]),
		);
	}
	merged(cast, surface.cast, p.group);
	return { parts: [p], turn: still };
};

export const ejectorStubs = (b: Build): Built => {
	const { places, surface } = b;
	const at = deckShift(b);
	const k = outgrown(b.boreMm);
	const port = 0.47 * k + 0.2;
	const parts = banksOf(places).map((s) => {
		const p = part("exhaust", [0, 1.1, s * 4.1], s);
		const z = s * at(2.22);
		const mine = places.filter((c) => c.bank === s);
		merged(
			mine.map((c) =>
				bake(
					new CylinderGeometry(0.135, 0.135, 0.02, 18),
					[xOf(c) - 0.8, port + 0.555, z],
					[0, 0, 1.4],
				),
			),
			surface.rubber,
			p.group,
		);
		merged(
			mine.flatMap((c) => {
				const x = xOf(c);
				return [
					tube(
						[
							[x, port - 0.06, z],
							[x - 0.02, port + 0.18, z],
							[x - 0.26, port + 0.42, z],
							[x - 0.82, port + 0.56, z],
						],
						0.15,
					),
					bake(new RoundedBoxGeometry(0.5, 0.07, 0.4, 2, 0.03), [x, port + 0.03, z]),
				];
			}),
			surface.pipe,
			p.group,
		);
		return p;
	});
	return { parts, turn: still };
};

const BLOWER_Y = 0.6;

const scroll = (x: number, r: number, width: number) =>
	turned(
		[
			[0.4, x - width],
			[r - 0.14, x - width],
			[r, x - width + 0.14],
			[r, x - 0.14],
			[r - 0.14, x],
			[0.4, x],
		],
		BLOWER_Y,
	);

export const blower = (b: Build): Built => {
	const { surface } = b;
	const x = backAt(b);
	const p = part("supercharger", [-3.2, 0, 0]);
	const boxY = trunkY(b) - 0.5;
	const wheelcase = x - 0.62;
	const second = wheelcase - 0.62;
	const first = second - 0.2 - 0.72;
	const boxX = second + 0.31;
	const bolts = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
		const a = (i * Math.PI) / 5;
		return bake(
			hex(0.05, 0.06),
			[first - 0.02, BLOWER_Y + Math.cos(a) * 1.2, Math.sin(a) * 1.2],
			ALONG_X,
		);
	});
	merged(
		[
			bake(new RoundedBoxGeometry(0.6, 2.5, 1.9, 4, 0.16), [x - 0.32, 0.2, 0]),
			scroll(wheelcase, 1.3, 0.62),
			turned(
				[
					[0.9, second - 0.25],
					[0.9, second + 0.05],
				],
				BLOWER_Y,
			),
			scroll(second - 0.2, 1.52, 0.72),
			turned(
				[
					[0.3, first - 0.24],
					[0.55, first - 0.22],
					[0.75, first + 0.02],
				],
				BLOWER_Y,
			),
			bake(new RoundedBoxGeometry(0.5, boxY - BLOWER_Y, 0.8, 3, 0.1), [
				boxX,
				(boxY + BLOWER_Y) / 2,
				0,
			]),
		],
		surface.cast,
		p.group,
	);
	merged(bolts, surface.steel, p.group);
	shapedMesh(
		"intercooler",
		intercoolerCore({ centre: [boxX, boxY, 0], size: [0.92, 1.36, 1.7] }),
		surface.paint,
		p.group,
	);
	const eye = first - 0.2;
	shapedMesh(
		"carburettor",
		[
			tube(
				[
					[eye, BLOWER_Y, 0],
					[eye - 0.45, BLOWER_Y - 0.06, 0],
					[eye - 0.62, BLOWER_Y - 0.6, 0],
					[eye - 0.62, BLOWER_Y - 1.5, 0],
				],
				0.42,
			),
			bake(new CylinderGeometry(0.52, 0.52, 0.08, 40), [eye - 0.02, BLOWER_Y, 0], ALONG_X),
			bake(new RoundedBoxGeometry(1.0, 0.12, 1.2, 2, 0.04), [eye - 0.62, BLOWER_Y - 1.5, 0]),
			bake(new RoundedBoxGeometry(0.86, 0.7, 1.06, 3, 0.1), [eye - 0.62, BLOWER_Y - 1.9, 0]),
			bake(
				new CylinderGeometry(0.16, 0.16, 1.3, 24),
				[eye - 0.62, BLOWER_Y - 1.95, 0],
				[Math.PI / 2, 0, 0],
			),
		],
		surface.paint,
		p.group,
	);
	return { parts: [p], turn: still };
};
