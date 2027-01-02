import { CylinderGeometry, Group, Shape } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { PITCH_PER_BORE, pistonPose } from "../../lib/cylinders";
import {
	ALONG_X,
	ALONG_Z,
	bake,
	faint,
	extrude,
	hex,
	hole,
	lathe,
	merged,
	mesh,
	ring,
	shaped,
	toYZ,
} from "../kit";
import { MM, deckShift, outgrown, part, xOf } from "../rig";
import type { Build, Built, Part } from "../rig";
import { forkedRod } from "./fork";
import { coil, distributor, everyNth, injector, shapedMesh } from "./fittings";

const FINS = 20;

export const BIG_END_REACH = 0.4;
const HEAD_FINS = 12;

type PlugSeat = { dx: number; y: number; z: number; lean: number };

const SIDE_LEAN = 0.35;

const plugSeats = (b: Build): ReadonlyArray<PlugSeat> => {
	const dx = b.cooling === "air" ? 0.28 : 0;
	if (b.plugsPerCylinder === 1) {
		return [{ dx, y: 0, z: 2.46, lean: Math.PI / 2 }];
	}
	if (b.cooling === "air") {
		return [-1, 1].map((up) => ({ dx, y: up * 0.28, z: 2.46, lean: Math.PI / 2 - up * 0.45 }));
	}
	const face = 0.52 * outgrown(b.boreMm);
	return [
		{ dx: 0.45, y: -face, z: 2.3, lean: Math.PI - SIDE_LEAN },
		{ dx: 0.45, y: face, z: 2.3, lean: SIDE_LEAN },
	];
};

export const cylinders = (b: Build): Built => {
	const { places, crank, boreMm, surface } = b;
	const air = b.cooling === "air";
	const k = outgrown(boreMm);
	const liner = 1.12 * outgrown(crank.strokeMm);
	const plugs = plugSeats(b);
	const at = deckShift(b);
	const bore = boreMm / 2 / MM;
	const l = crank.rodMm / MM;
	const rod = new Shape();
	rod.absarc(0, 0, 0.34, Math.PI * 0.82, Math.PI * 2.18, false);
	rod.lineTo(0.12, l - 0.12);
	rod.absarc(0, l, 0.17, -0.25, Math.PI + 0.25, false);
	rod.lineTo(-0.28, 0.19);
	rod.holes.push(hole(0.215), hole(0.095, 0, l));
	const rodGeo = toYZ(extrude(rod, 0.13, 0.018));
	const rodBolts = [
		bake(new CylinderGeometry(0.035, 0.035, 0.5, 12), [0, 0, -0.25]),
		bake(new CylinderGeometry(0.035, 0.035, 0.5, 12), [0, 0, 0.25]),
		bake(hex(0.06, 0.06), [0, -0.27, -0.25]),
		bake(hex(0.06, 0.06), [0, -0.27, 0.25]),
	];
	const pistonGeo = lathe(
		[
			[0, 0.4],
			[0.22, 0.395],
			[0.38, 0.375],
			[0.465, 0.35],
			[0.465, 0.3],
			[0.448, 0.3],
			[0.448, 0.27],
			[0.465, 0.27],
			[0.465, 0.23],
			[0.448, 0.23],
			[0.448, 0.2],
			[0.465, 0.2],
			[0.465, 0.16],
			[0.445, 0.16],
			[0.445, 0.12],
			[0.465, 0.12],
			[0.465, -0.24],
			[0.425, -0.24],
			[0.425, 0.26],
			[0, 0.28],
		],
		64,
	).scale(bore / 0.475, 1, bore / 0.475);
	const wristGeo = new CylinderGeometry(0.095, 0.095, 0.82, 20);
	const finGeos = Array.from({ length: FINS }, (_, i) =>
		ring(bore + 0.085 + i * 0.0012, bore + 0.04, 0.02, 0.003),
	);
	const linerGeo = ring(bore + 0.05, bore + 0.004, liner);
	const spigotGeo = ring(bore + 0.1, bore + 0.04, 0.1, 0.008);
	const headCore = new RoundedBoxGeometry(bore * 2, 0.94, 0.36, 4, 0.07);
	const blockHead = new RoundedBoxGeometry(bore * 2 * PITCH_PER_BORE, 1.04 * k, 0.4, 3, 0.04);
	const headFin = new RoundedBoxGeometry(0.02, 1, 0.44, 1, 0.008);
	const portGeo = lathe(
		[
			[0.17, 0],
			[0.17, 0.04],
			[0.13, 0.06],
			[0.13, 0.2],
			[0.15, 0.2],
			[0.15, 0.24],
			[0.1, 0.24],
		],
		32,
	);
	const plugHex = hex(0.075, 0.1);
	const plugBody = lathe(
		[
			[0.045, 0],
			[0.06, 0.02],
			[0.058, 0.12],
			[0.05, 0.14],
			[0.054, 0.17],
			[0.05, 0.19],
			[0.054, 0.22],
			[0.045, 0.26],
			[0.03, 0.27],
		],
		24,
	);
	const plugTip = new CylinderGeometry(0.022, 0.022, 0.08, 10);

	const parts: Array<Part> = [];
	const moves: Array<(deg: number) => void> = [];
	const coils = b.shows.get("coil");
	const coiled = everyNth(places.length, coils?.qty ?? 1);
	for (const [i, c] of places.entries()) {
		const s = c.bank;
		const x = xOf(c);
		const barrel = part("barrel", [0, 0, s * 3.0], s);
		mesh(linerGeo, surface.bore, barrel.group, [x, 0, s * (at(1.51) - (liner - 1.12) / 2)]);
		if (air) {
			mesh(spigotGeo, surface.machined, barrel.group, [x, 0, s * at(1.0)]);
			faint(
				merged(
					finGeos.map((fg, i) => bake(fg, [x, 0, s * (at(1.08) + i * 0.048)])),
					surface.paint,
					barrel.group,
				),
			);
		}

		const head = part("head", [0, 0, s * 4.1], s);
		const hz = s * at(2.27);
		const hp = [bake(air ? headCore : blockHead, [x, 0, hz])];
		for (let i = 0; i < (air ? HEAD_FINS : 0); i++) {
			const t = (i / (HEAD_FINS - 1)) * 2 - 1;
			hp.push(
				bake(
					headFin,
					[x - bore + (i * bore * 2) / (HEAD_FINS - 1), 0, hz],
					[0, 0, 0],
					[1, 1.16 - 0.2 * t * t, 1],
				),
			);
		}
		hp.push(
			bake(portGeo, [x, 0.47 * k, s * at(2.22)]),
			bake(portGeo, [x, -0.47 * k, s * at(2.22)], [Math.PI, 0, 0]),
		);
		for (const { dx, y, z, lean } of plugs) {
			hp.push(
				bake(
					new CylinderGeometry(0.1, 0.13, 0.12, 24),
					[x + dx, y, s * at(z - 0.01)],
					[s * lean, 0, 0],
				),
			);
		}
		merged(hp, surface.cast, head.group);
		merged(
			[
				[-0.42, 0.4],
				[0.42, 0.4],
				[-0.42, -0.4],
				[0.42, -0.4],
			].map(([dx = 0, dy = 0]) =>
				bake(hex(0.05, 0.06), [x + dx * k, dy * k, s * at(2.06)], ALONG_Z),
			),
			surface.steel,
			head.group,
		);
		for (const { dx, y, z, lean } of plugs) {
			const plug = new Group();
			plug.position.set(x + dx, y, s * at(z));
			plug.rotation.x = s * lean;
			shaped("plug", mesh(plugHex, surface.steel, plug, [0, 0.05, 0]));
			shaped("plug", mesh(plugBody, surface.ceramic, plug, [0, 0.1, 0]));
			shaped("plug", mesh(plugTip, surface.steel, plug, [0, 0.4, 0]));
			head.group.add(plug);
		}
		if (coils?.stage === "head" && !air && coiled(i)) {
			shapedMesh(
				"coil",
				coil([x, 0, s * (at(2.46) + 0.45)], [(s * Math.PI) / 2, 0, 0]),
				surface.paint,
				head.group,
			);
		}
		if (b.shows.get("injector")?.stage === "head") {
			shapedMesh(
				"injector",
				[injector([x, 0.45, s * at(2.5)], [s * (Math.PI / 2 - 0.87), 0, 0])],
				surface.steel,
				head.group,
			);
		}
		if (b.shows.get("distributor")?.stage === "head" && i === 0) {
			shapedMesh(
				"distributor",
				[0, 0.4].flatMap((dz) => distributor([x - 0.75, 0.55, s * (at(2.2) - dz)])),
				surface.paint,
				head.group,
			);
		}

		const pistonPart = part("piston", [0, 0, s * 1.9], s);
		const piston = new Group();
		mesh(pistonGeo, surface.machined, piston, [0, 0, 0], [(s * Math.PI) / 2, 0, 0]);
		mesh(wristGeo, surface.steel, piston, [0, 0, 0], ALONG_X);
		pistonPart.group.add(piston);

		const rodPart = part("rod", [0, -2.3, s * 0.6], s);
		const link = new Group();
		if (b.rods === "fork-blade" && s === 1) {
			const fork = forkedRod(l);
			shapedMesh("forked", fork.cast, surface.cast, link);
			shapedMesh("forked", fork.bolts, surface.steel, link);
		} else {
			mesh(rodGeo, surface.cast, link);
			for (const g of rodBolts) {
				mesh(g, surface.steel, link);
			}
		}
		rodPart.group.add(link);

		moves.push((deg) => {
			const pose = pistonPose(c, crank, deg);
			const pinY = pose.pinLateralMm / MM;
			const pinZ = pose.pinRadialMm / MM;
			const z = (s * pose.reachMm) / MM;
			piston.position.set(x, 0, z);
			link.position.set(x, pinY, pinZ);
			link.rotation.x = Math.atan2(z - pinZ, -pinY);
		});
		parts.push(barrel, head, pistonPart, rodPart);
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
