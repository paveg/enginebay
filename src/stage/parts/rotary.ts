import { CylinderGeometry, Group, Path, Shape } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { crankTurn } from "../../lib/cylinders";
import { housing, rotorPhases } from "../../lib/rotary";
import type { Point } from "../../lib/rotary";
import { ALONG_X, bake, extrude, hole, lathe, merged, mesh, shaped, toYZ, tube } from "../kit";
import { MM, part, showsOf } from "../rig";
import type { Built, Part, ShapedPart } from "../rig";
import { injector, intercoolerCore, shapedMesh, throttleBody } from "./fittings";
import type { Role } from "../theme";
import type { Material } from "three";
import { turbo } from "./inline";

export type RotarySpec = {
	layout: "rotary";
	rotors: number;
	radiusMm: number;
	eccentricityMm: number;
	rotorWidthMm: number;
	induction: "natural" | "turbo";
	parts?: ReadonlyArray<ShapedPart> | undefined;
};

const WALL = 1.3;
const PLATE = 0.42;
const SPREAD = 0.75;
const BULGE = 0.1;
const POINTS = 160;

const toShape = ([u, v]: Point): readonly [number, number] => [-v, u];

const curve = <T extends Path>(pts: ReadonlyArray<Point>, into: T): T => {
	for (const [i, p] of pts.entries()) {
		const [x, y] = toShape(p);
		if (i === 0) {
			into.moveTo(x, y);
		} else {
			into.lineTo(x, y);
		}
	}
	into.closePath();
	return into;
};

const outerOf = (r: number, e: number) =>
	housing({ radiusMm: r * WALL, eccentricityMm: e }, POINTS);

const rotorShape = (r: number) => {
	const s = new Shape();
	const tips = [0, 1, 2].map((i): Point => {
		const a = (i * Math.PI * 2) / 3;
		return [r * Math.cos(a), r * Math.sin(a)];
	});
	const [sx, sy] = toShape(tips[0] ?? [r, 0]);
	s.moveTo(sx, sy);
	for (const [i, tip] of tips.entries()) {
		const next = tips[(i + 1) % 3] ?? tip;
		const mid: Point = [(tip[0] + next[0]) / 2, (tip[1] + next[1]) / 2];
		const k = 1 + (2 * BULGE * r) / Math.hypot(mid[0], mid[1]);
		const [cx, cy] = toShape([mid[0] * k, mid[1] * k]);
		const [nx, ny] = toShape(next);
		s.quadraticCurveTo(cx, cy, nx, ny);
	}
	s.holes.push(hole(r * 0.42));
	return s;
};

export const buildRotary = (spec: RotarySpec, surface: Readonly<Record<Role, Material>>) => {
	const r = spec.radiusMm / MM;
	const e = spec.eccentricityMm / MM;
	const w = spec.rotorWidthMm / MM;
	const n = spec.rotors;
	const length = n * w + (n + 1) * PLATE;
	const start = -length / 2;
	const plateX = (i: number) => start + PLATE / 2 + i * (w + PLATE);
	const rotorX = (i: number) => plateX(i) + PLATE / 2 + w / 2;
	const outer = outerOf(r, e);
	const shows = showsOf(spec.parts);
	const parts: Array<Part> = [];

	const plateShape = () => {
		const s = curve(outer, new Shape());
		s.holes.push(hole(r * 0.24));
		return s;
	};
	for (let i = 0; i <= n; i++) {
		const p = part("case", [(2 * i - n) * SPREAD, 0, 0]);
		merged(
			[bake(toYZ(extrude(plateShape(), PLATE, 0.02)), [plateX(i), 0, 0])],
			surface.cast,
			p.group,
		);
		const bolts = outer
			.filter((_, k) => k % 20 === 10)
			.map(([u, v]) =>
				bake(
					new CylinderGeometry(0.04, 0.04, PLATE + 0.06, 10),
					[plateX(i), u * 0.96, v * 0.96],
					ALONG_X,
				),
			);
		merged(bolts, surface.steel, p.group);
		parts.push(p);
	}

	const turns: Array<(deg: number) => void> = [];
	for (const [i, phase] of rotorPhases(n).entries()) {
		const shell = part("barrel", [(2 * i + 1 - n) * SPREAD, 0, 0]);
		const s = curve(outer, new Shape());
		s.holes.push(
			curve(housing({ radiusMm: r, eccentricityMm: e }, POINTS).toReversed(), new Path()),
		);
		merged([bake(toYZ(extrude(s, w, 0.015)), [rotorX(i), 0, 0])], surface.cast, shell.group);
		shapedMesh(
			"plug",
			[0.32, -0.32].map((dx) =>
				bake(
					new CylinderGeometry(0.06, 0.08, 0.2, 20),
					[rotorX(i) + dx * w, r * 0.15, -(r - e) * WALL - 0.05],
					[Math.PI / 2, 0, 0],
				),
			),
			surface.ceramic,
			shell.group,
		);
		parts.push(shell);

		const rotorPart = part("piston", [(2 * i + 1 - n) * SPREAD, 3.4, 0]);
		const rotor = new Group();
		rotor.position.x = rotorX(i);
		mesh(toYZ(extrude(rotorShape(r), w * 0.94, 0.012)), surface.machined, rotor);
		shaped(
			"gear",
			mesh(
				toYZ(
					extrude(
						curve(housing({ radiusMm: r * 0.4, eccentricityMm: 0 }, 60), new Shape()),
						w * 0.5,
					),
				),
				surface.steel,
				rotor,
			),
		);
		rotorPart.group.add(rotor);
		parts.push(rotorPart);
		turns.push((deg) => {
			const sh = (phase * Math.PI) / 180 + crankTurn(deg);
			rotor.position.y = e * Math.cos(sh);
			rotor.position.z = e * Math.sin(sh);
			rotor.rotation.x = sh / 3;
		});
	}

	const shaftPart = part("crank", [0, -2.6, 0]);
	const shaft = new Group();
	shaftPart.group.add(shaft);
	const shaftGeo = [
		bake(new CylinderGeometry(0.17, 0.17, length + 1.0, 40), [0.1, 0, 0], ALONG_X),
		...rotorPhases(n).map((phase, i) => {
			const a = (phase * Math.PI) / 180;
			return bake(
				new CylinderGeometry(r * 0.32, r * 0.32, w * 0.9, 48),
				[rotorX(i), e * Math.cos(a), e * Math.sin(a)],
				ALONG_X,
			);
		}),
	];
	merged(shaftGeo, surface.machined, shaft);
	const front = length / 2 + 0.35;
	merged(
		[
			bake(
				lathe(
					[
						[0, -0.1],
						[0.42, -0.1],
						[0.43, -0.08],
						[0.36, -0.02],
						[0.36, 0.02],
						[0.43, 0.08],
						[0.42, 0.1],
						[0, 0.1],
					],
					64,
				),
				[front, 0, 0],
				ALONG_X,
			),
		],
		surface.paint,
		shaft,
	);
	shapedMesh(
		"flywheel",
		[bake(new CylinderGeometry(0.8, 0.8, 0.1, 72), [-length / 2 - 0.25, 0, 0], ALONG_X)],
		surface.paint,
		shaft,
	);
	parts.push(shaftPart);
	turns.push((deg) => {
		shaft.rotation.x = crankTurn(deg);
	});

	const top = r * WALL + e + 0.2;
	const intake = part("intake", [0, 2.2, 3.0]);
	const runners = [];
	for (let i = 0; i < n; i++) {
		runners.push(
			tube(
				[
					[rotorX(i), r * 0.55, (r - e) * WALL + 0.05],
					[rotorX(i), top - 0.2, (r - e) * WALL + 0.15],
					[rotorX(i) * 0.6, top + 0.25, 0.3],
				],
				0.12,
			),
		);
	}
	runners.push(
		bake(new RoundedBoxGeometry(length + 0.4, 0.42, 0.9, 5, 0.16), [0, top + 0.35, 0.25]),
	);
	merged(runners, surface.cast, intake.group);
	const plenumEnd = length / 2 + 0.2;
	shapedMesh(
		"throttle",
		throttleBody([plenumEnd + 0.15, top + 0.35, 0.25], 0.2),
		surface.cast,
		intake.group,
	);
	const fed = shows.get("injector");
	if (fed?.stage === "intake") {
		const each = Math.max(1, Math.round(fed.qty / n));
		shapedMesh(
			"injector",
			Array.from({ length: n * each }, (_, k) => {
				const i = Math.floor(k / each);
				const up = (k % each) * 0.32;
				return injector(
					[rotorX(i) + 0.15, (r - e) * 0.3 + up + r * 0.55, (r - e) * WALL + 0.2],
					[Math.PI / 2 - 0.4, 0, 0],
				);
			}),
			surface.steel,
			intake.group,
		);
	}
	if (shows.get("intercooler")?.stage === "intake") {
		shapedMesh(
			"intercooler",
			intercoolerCore({ centre: [0, top + 0.78, 0.25], size: [length * 0.8, 0.2, 0.85] }),
			surface.paint,
			intake.group,
		);
	}
	parts.push(intake);

	const exhaust = part("exhaust", [0, -0.4, -2.2]);
	const side = -(r - e) * WALL - 0.15;
	const pipes = [];
	for (let i = 0; i < n; i++) {
		pipes.push(
			tube(
				[
					[rotorX(i), -r * 0.45, side + 0.1],
					[rotorX(i), -r * 0.6, side - 0.35],
					[rotorX(i) * 0.4, -r * 0.4, side - 0.75],
				],
				0.11,
			),
		);
	}
	const housings =
		spec.induction === "turbo" ? [-0.6, 0.35].flatMap((tx) => turbo(tx, -0.1, side - 0.95)) : [];
	pipes.push(
		tube(
			[
				[-0.2, -r * 0.4, side - 0.85],
				[-length / 2 - 0.3, -r * 0.6, side - 0.9],
				[-length / 2 - 1.1, -r * 0.8, side - 0.8],
			],
			0.13,
		),
	);
	merged(pipes, surface.pipe, exhaust.group);
	shapedMesh("turbo", housings, surface.cast, exhaust.group);
	parts.push(exhaust);

	const sump = part("sump", [0, -3.4, 0]);
	merged(
		[
			bake(new RoundedBoxGeometry(length + 0.2, 0.36, r * 1.5, 4, 0.12), [
				0,
				-r * WALL - e - 0.1,
				0,
			]),
		],
		surface.cast,
		sump.group,
	);
	parts.push(sump);

	const built: Built = {
		parts,
		turn: (deg) => {
			for (const t of turns) {
				t(deg);
			}
		},
	};
	return built;
};
