import { CatmullRomCurve3, CylinderGeometry, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ALONG_X, ALONG_Z, bake, faint, hex, lathe, merged, mesh } from "../kit";
import {
	BANKS,
	MM,
	alongShift,
	banksOf,
	deckShift,
	outgrown,
	part,
	span,
	still,
	xOf,
} from "../rig";
import type { Build, Built } from "../rig";
import type { Bank } from "../../lib/cylinders";
import { PITCH_PER_BORE } from "../../lib/cylinders";
import { injector, intercoolerCore, shapedMesh } from "./fittings";
import { driveX } from "./valvetrain";

const COVER_RIBS = 12;

const centreCover = (b: Build, s: Bank) => {
	const { surface } = b;
	const at = deckShift(b);
	const k = outgrown(b.boreMm);
	const pitch = (b.boreMm * PITCH_PER_BORE) / MM;
	const length = 2 * span(b.places) + pitch;
	const p = part("cam", [0, 0.9, s * 6.4], s);
	mesh(new RoundedBoxGeometry(length, 0.98 * k, 0.1, 3, 0.03), surface.cast, p.group, [
		0,
		0,
		s * at(2.5),
	]);
	const cover = [
		bake(new RoundedBoxGeometry(length - 0.1, 0.84 * k, 0.46, 5, 0.16), [0, 0, s * at(2.64)]),
		bake(new RoundedBoxGeometry(0.56, 0.62, 0.86, 4, 0.1), [driveX(b, s) + 0.06, 0, s * at(2.46)]),
	];
	const bolts = [];
	for (const c of b.places.filter((x) => x.bank === s)) {
		cover.push(
			bake(new RoundedBoxGeometry(0.06, 0.76 * k, 0.1, 2, 0.02), [xOf(c), 0, s * at(2.86)]),
		);
		for (const side of [-1, 1]) {
			for (const dx of [-pitch / 4, pitch / 4]) {
				bolts.push(bake(hex(0.045, 0.06), [xOf(c) + dx, side * 0.455 * k, s * at(2.57)], ALONG_Z));
			}
		}
	}
	faint(merged(cover, surface.paint, p.group));
	merged(bolts, surface.steel, p.group);
	return p;
};

export const camHousings = (b: Build): Built => {
	const { surface } = b;
	const at = deckShift(b);
	const ax = alongShift(b);
	const parts = banksOf(b.places).map((s) => {
		if (b.cooling === "water" && b.camsPerHead === 1) {
			return centreCover(b, s);
		}
		const p = part("cam", [0, 0.9, s * 6.4], s);
		mesh(new RoundedBoxGeometry(ax(4.0), 0.6, 0.24, 4, 0.08), surface.cast, p.group, [
			0,
			0,
			s * at(2.62),
		]);
		const cover = [];
		for (const y of [0.4, -0.4]) {
			cover.push(bake(new RoundedBoxGeometry(ax(3.9), 0.22, 0.52, 4, 0.09), [0, y, s * at(2.5)]));
			for (let i = 0; i < COVER_RIBS; i++) {
				cover.push(
					bake(new RoundedBoxGeometry(0.035, 0.07, 0.46, 1, 0.012), [
						ax(-1.7 + i * 0.31),
						y + Math.sign(y) * 0.12,
						s * at(2.5),
					]),
				);
			}
		}
		cover.push(
			bake(new RoundedBoxGeometry(0.16, 1.5, 1.0, 4, 0.06), [driveX(b, s), -0.05, s * at(2.35)]),
		);
		faint(merged(cover, surface.paint, p.group));
		const bolts = [];
		for (const y of [0.4, -0.4]) {
			for (let i = 0; i < 5; i++) {
				bolts.push(
					bake(
						hex(0.04, 0.05),
						[ax(-1.6 + i * 0.8), y + Math.sign(y) * 0.12, s * at(2.77)],
						ALONG_Z,
					),
				);
			}
		}
		merged(bolts, surface.steel, p.group);
		return p;
	});
	return { parts, turn: still };
};

export const intake = (b: Build): Built => {
	const { places, surface } = b;
	const at = deckShift(b);
	const ax = alongShift(b);
	const p = part("intake", [0, 2.4, 0]);
	const air = b.cooling === "air";
	const runners = [];
	const rails = [];
	const injectors = [];
	const box = [];
	for (const c of places) {
		const s = c.bank;
		const x = xOf(c);
		const path = new CatmullRomCurve3([
			new Vector3(x, 0.62, s * at(2.22)),
			new Vector3(x, 1.25, s * at(2.12)),
			new Vector3(x, 1.72, s * 1.55),
			air ? new Vector3(x, 1.86, s * 0.95) : new Vector3(x, 1.98, s * 0.45),
		]);
		runners.push(
			bake(new TubeGeometry(path, 32, 0.13, 20)),
			bake(new TorusGeometry(0.135, 0.02, 8, 28), [x, 0.8, s * at(2.21)], ALONG_Z),
		);
		injectors.push(injector([x + 0.16, 1.22, s * at(2.2)], [s * 0.35, 0, 0]));
	}
	const log = ax(1.75);
	for (const s of air ? BANKS : []) {
		runners.push(
			bake(
				lathe(
					[
						[0, -log],
						[0.2, -log],
						[0.27, -log + 0.07],
						[0.27, log - 0.07],
						[0.2, log],
						[0, log],
					],
					40,
				),
				[0, 1.9, s * 0.88],
				[0, 0, Math.PI / 2],
			),
		);
		for (let i = 0; i < 3; i++) {
			runners.push(
				bake(
					lathe(
						[
							[0.29, -0.16],
							[0.31, -0.14],
							[0.31, 0.14],
							[0.29, 0.16],
						],
						40,
					),
					[ax(-1.1 + i * 1.1), 1.9, s * 0.88],
					ALONG_X,
				),
			);
		}
		rails.push(
			bake(new CylinderGeometry(0.03, 0.03, ax(3.2), 10), [0, 1.3, s * at(2.32)], ALONG_X),
		);
	}
	runners.push(bake(new RoundedBoxGeometry(ax(3.2), 0.36, 1.25, 5, 0.14), [0, 2.06, 0]));
	for (let i = 0; i < 7; i++) {
		runners.push(
			bake(new RoundedBoxGeometry(0.05, 0.05, 1.05, 1, 0.02), [ax(-1.35 + i * 0.45), 2.26, 0]),
		);
	}
	const throttle = [
		bake(
			lathe(
				[
					[0, 0],
					[0.26, 0],
					[0.3, 0.05],
					[0.3, 0.32],
					[0.34, 0.36],
					[0.34, 0.42],
					[0, 0.42],
				],
				40,
			),
			[ax(-1.95), 2.06, 0],
			[0, 0, Math.PI / 2],
		),
	];
	const duct = new CatmullRomCurve3([
		new Vector3(ax(-2.3), 2.06, 0),
		new Vector3(ax(-2.55), 2.1, -0.4),
		new Vector3(ax(-2.3), 2.2, -1.15),
		new Vector3(ax(-1.6), 2.25, -1.5),
	]);
	box.push(
		bake(new TubeGeometry(duct, 32, 0.22, 24)),
		bake(new RoundedBoxGeometry(1.5, 0.5, 0.95, 5, 0.12), [ax(-0.9), 2.25, -1.62]),
	);
	for (let i = 0; i < 6; i++) {
		box.push(
			bake(new RoundedBoxGeometry(0.05, 0.04, 0.8, 1, 0.015), [
				ax(-0.9) - 0.6 + i * 0.24,
				2.51,
				-1.62,
			]),
		);
	}
	merged(runners, surface.cast, p.group);
	shapedMesh("throttle", throttle, surface.cast, p.group);
	if (rails.length > 0) {
		merged(rails, surface.steel, p.group);
	}
	if (b.shows.get("injector")?.stage === "intake") {
		shapedMesh("injector", injectors, surface.steel, p.group);
	}
	merged(box, surface.paint, p.group);
	if (b.shows.get("intercooler")?.stage === "intake") {
		shapedMesh(
			"intercooler",
			intercoolerCore({ centre: [ax(0.5), 2.56, 0], size: [ax(1.5), 0.2, 1.0] }),
			surface.paint,
			p.group,
		);
	}
	return { parts: [p], turn: still };
};
