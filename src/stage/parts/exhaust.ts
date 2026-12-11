import { CatmullRomCurve3, CylinderGeometry, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ALONG_Z, bake, lathe, merged, mesh } from "../kit";
import { BANKS, alongShift, deckShift, part, still, xOf } from "../rig";
import type { Build, Built } from "../rig";

const tube = (pts: ReadonlyArray<readonly [number, number, number]>, r: number, segments = 24) =>
	bake(
		new TubeGeometry(
			new CatmullRomCurve3(pts.map(([x, y, z]) => new Vector3(x, y, z))),
			segments,
			r,
			18,
		),
	);

export const exhaust = (b: Build): Built => {
	const { places, surface } = b;
	const at = deckShift(b);
	const ax = alongShift(b);
	const p = part("exhaust", [0, -3.3, 0]);
	const pipes = [];
	for (const c of places) {
		const s = c.bank;
		const x = xOf(c);
		pipes.push(
			tube(
				[
					[x, -0.7, s * at(2.22)],
					[x, -1.0, s * at(2.18)],
					[x + 0.2, -1.32, s * 1.92],
				],
				0.1,
			),
			bake(new TorusGeometry(0.11, 0.022, 8, 24), [x, -0.72, s * at(2.22)], ALONG_Z),
		);
	}
	const len = ax(3.8);
	const tail = len / 2 + 0.2;
	for (const s of BANKS) {
		pipes.push(
			bake(
				new CylinderGeometry(0.27, 0.27, len, 48, 8),
				[0.2, -1.36, s * 1.92],
				[0, 0, Math.PI / 2],
			),
		);
		for (let i = 0; i < 12; i++) {
			pipes.push(
				bake(
					new TorusGeometry(0.29, 0.022, 8, 40),
					[ax(-1.5 + i * 0.3), -1.36, s * 1.92],
					[0, Math.PI / 2, 0],
				),
			);
		}
		pipes.push(
			tube(
				[
					[tail - 0.05, -1.36, s * 1.92],
					[tail + 0.3, -1.4, s * 1.4],
					[tail + 0.4, -1.42, s * 0.75],
				],
				0.15,
			),
			tube(
				[
					[tail + 0.65, -1.42, s * 0.6],
					[tail + 0.85, -1.4, s * 0.95],
				],
				0.13,
				12,
			),
			bake(new RoundedBoxGeometry(0.72, 0.6, 1.15, 5, 0.2), [tail + 0.95, -1.36, s * 1.55]),
		);
	}
	pipes.push(bake(new RoundedBoxGeometry(0.62, 0.5, 1.5, 5, 0.2), [tail + 0.45, -1.42, 0]));
	merged(pipes, surface.pipe, p.group);
	for (const s of BANKS) {
		mesh(
			lathe(
				[
					[0.1, -0.3],
					[0.1, 0.3],
					[0.11, 0.31],
					[0.11, 0.33],
					[0.085, 0.33],
					[0.085, -0.3],
				],
				32,
			),
			surface.steel,
			p.group,
			[tail + 1.45, -1.48, s * 1.55],
			[0, 0, -Math.PI / 2],
		);
	}
	return { parts: [p], turn: still };
};

export const headers = (b: Build): Built => {
	const { places, surface } = b;
	const at = deckShift(b);
	const p = part("exhaust", [0, -3.0, 0]);
	const pipes = [];
	const xs = places.map(xOf);
	const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
	const back = -Math.max(...xs.map(Math.abs)) - 1.6;
	for (const c of places) {
		const s = c.bank;
		const x = xOf(c);
		pipes.push(
			tube(
				[
					[x, -0.7, s * at(2.22)],
					[x, -1.05, s * at(2.1)],
					[x + (mid - x) * 0.4, -1.35, s * 1.1],
					[mid + 0.2, -1.45, s * 0.25],
				],
				0.085,
				32,
			),
			bake(new TorusGeometry(0.095, 0.02, 8, 24), [x, -0.72, s * at(2.22)], ALONG_Z),
		);
	}
	pipes.push(
		bake(new RoundedBoxGeometry(0.6, 0.36, 0.7, 4, 0.14), [mid, -1.48, 0]),
		tube(
			[
				[mid - 0.2, -1.5, 0],
				[mid - 1.0, -1.55, 0.05],
				[back, -1.55, 0.1],
			],
			0.13,
			24,
		),
		bake(new RoundedBoxGeometry(0.9, 0.42, 0.5, 4, 0.16), [back + 0.9, -1.55, 0.1]),
	);
	merged(pipes, surface.pipe, p.group);
	return { parts: [p], turn: still };
};
