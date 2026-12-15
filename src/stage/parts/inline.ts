import { CylinderGeometry, TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ALONG_X, ALONG_Z, bake, lathe, merged, tube } from "../kit";
import { injector, intercoolerCore, pipe, shapedMesh, throttleBody } from "./fittings";
import { deckShift, part, still, xOf } from "../rig";
import type { Build, Built } from "../rig";

const along = (from: number, to: number, r: number, y: number, z: number) =>
	bake(
		lathe(
			[
				[0, -0.5],
				[r * 0.8, -0.5],
				[r, -0.42],
				[r, 0.42],
				[r * 0.8, 0.5],
				[0, 0.5],
			],
			40,
		).scale(1, to - from, 1),
		[(from + to) / 2, y, z],
		[0, 0, Math.PI / 2],
	);

export const sideIntake = (b: Build): Built => {
	const { places, surface } = b;
	const at = deckShift(b);
	const p = part("intake", [0, 2.2, 0]);
	const xs = places.map(xOf);
	const lo = Math.min(...xs) - 0.55;
	const hi = Math.max(...xs) + 0.55;
	const runners = [];
	for (const x of xs) {
		runners.push(
			tube(
				[
					[x, 0.62, at(2.22)],
					[x, 1.1, at(2.32)],
					[x, 1.6, at(2.0)],
					[x, 1.78, at(1.6)],
				],
				0.12,
			),
			bake(new TorusGeometry(0.125, 0.02, 8, 28), [x, 0.8, at(2.21)], ALONG_Z),
		);
	}
	runners.push(along(lo, hi, 0.34, 1.85, at(1.45)));
	merged(runners, surface.cast, p.group);
	shapedMesh(
		"throttle",
		[
			...throttleBody([lo - 0.1, 1.85, at(1.45)], 0.24),
			bake(new TorusGeometry(0.24, 0.03, 8, 40), [lo - 0.25, 1.85, at(1.45)], [0, Math.PI / 2, 0]),
		],
		surface.cast,
		p.group,
	);
	if (b.shows.get("injector")?.stage === "intake") {
		shapedMesh(
			"injector",
			xs.map((x) => injector([x + 0.16, 1.0, at(2.3)], [Math.PI / 2 - 0.35, 0, 0])),
			surface.steel,
			p.group,
		);
	}
	if (b.shows.get("intercooler")?.stage === "intake") {
		const core = lo - 1.05;
		shapedMesh(
			"intercooler",
			intercoolerCore({ centre: [core, 1.85, at(1.25)], size: [0.26, 1.3, 1.6] }),
			surface.paint,
			p.group,
		);
		merged(
			[pipe([core + 0.1, 1.85, at(1.45)], [lo - 0.3, 1.85, at(1.45)], 0.2)],
			surface.pipe,
			p.group,
		);
	}
	merged(
		[
			bake(
				new CylinderGeometry(0.035, 0.035, hi - lo, 12),
				[(lo + hi) / 2, 0.98, at(2.36)],
				ALONG_X,
			),
		],
		surface.steel,
		p.group,
	);
	return { parts: [p], turn: still };
};

export const turbo = (x: number, y: number, z: number) => [
	bake(new TorusGeometry(0.24, 0.13, 16, 40), [x, y, z], [0, Math.PI / 2, 0]),
	bake(new CylinderGeometry(0.15, 0.15, 0.3, 32), [x, y, z], ALONG_X),
	bake(new CylinderGeometry(0.1, 0.12, 0.24, 24), [x + 0.27, y, z], ALONG_X),
	bake(new TorusGeometry(0.3, 0.15, 16, 40), [x + 0.52, y, z], [0, Math.PI / 2, 0]),
	bake(new CylinderGeometry(0.18, 0.18, 0.34, 32), [x + 0.52, y, z], ALONG_X),
	bake(new CylinderGeometry(0.13, 0.15, 0.3, 32), [x + 0.84, y, z], ALONG_X),
];

const manifold = (b: Build) => {
	const at = deckShift(b);
	const xs = b.places.map(xOf);
	const lo = Math.min(...xs);
	const hi = Math.max(...xs);
	const pipes = [];
	for (const x of xs) {
		pipes.push(
			tube(
				[
					[x, -0.7, at(2.22)],
					[x, -1.05, at(2.18)],
					[x * 0.92, -1.32, at(1.98)],
				],
				0.09,
			),
			bake(new TorusGeometry(0.1, 0.02, 8, 24), [x, -0.72, at(2.22)], ALONG_Z),
		);
	}
	pipes.push(along(lo - 0.15, hi + 0.15, 0.17, -1.36, at(1.98)));
	return { at, lo, hi, pipes };
};

export const turboExhaust =
	(turbos: 1 | 2) =>
	(b: Build): Built => {
		const { surface } = b;
		const p = part("exhaust", [0, -2.8, 0]);
		const { at, lo, hi, pipes } = manifold(b);
		const units = (turbos === 1 ? [(lo + hi) / 2] : [lo, hi]).map((x) => x * 0.45 - 0.4);
		const housings = units.flatMap((tx) => turbo(tx, -1.85, at(1.7)));
		for (const tx of units) {
			pipes.push(
				tube(
					[
						[tx, -1.45, at(1.95)],
						[tx, -1.62, at(1.82)],
					],
					0.11,
					8,
				),
				tube(
					[
						[tx - 0.05, -1.95, at(1.5)],
						[tx - 0.1, -2.0, at(1.0)],
						[tx - 0.2, -1.9, at(0.2)],
					],
					0.13,
				),
			);
		}
		pipes.push(
			bake(new RoundedBoxGeometry(0.9, 0.4, 0.5, 4, 0.16), [
				(units[0] ?? 0) + 0.2,
				-1.95,
				at(0.05),
			]),
		);
		merged(pipes, surface.pipe, p.group);
		shapedMesh("turbo", housings, surface.cast, p.group);
		return { parts: [p], turn: still };
	};

export const plainExhaust = (b: Build): Built => {
	const { surface } = b;
	const p = part("exhaust", [0, -2.8, 0]);
	const { at, lo, pipes } = manifold(b);
	const out = lo * 0.2;
	pipes.push(
		tube(
			[
				[out, -1.48, at(1.94)],
				[out, -1.72, at(1.6)],
				[out - 0.05, -1.8, at(0.9)],
				[out - 0.1, -1.7, at(0.2)],
			],
			0.15,
		),
		bake(new TorusGeometry(0.16, 0.03, 8, 28), [out, -1.5, at(1.92)], [Math.PI / 2, 0, 0]),
		bake(new RoundedBoxGeometry(0.6, 0.46, 0.8, 4, 0.2), [out - 0.1, -1.72, at(0.05)]),
	);
	merged(pipes, surface.pipe, p.group);
	return { parts: [p], turn: still };
};
