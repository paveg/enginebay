import { CylinderGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ALONG_X, ALONG_Z, bake, hex, inward, lathe, merged, mesh, ring } from "../kit";
import { BANKS, deckShift, onBank, part, span, still, xOf } from "../rig";
import type { Build, Built } from "../rig";

export const crankcase = (b: Build): Built => {
	const { places, boreMm, surface } = b;
	const deck = deckShift(b)(2.06);
	const half = span(places) + 0.93;
	const bore = boreMm / 200;
	const parts = BANKS.map((s) => {
		const bores = onBank(places, s);
		const p = part(
			bores.length > 0 ? "case" : "sump",
			[0, 0, s * (bores.length > 0 ? 0.7 : 3.2)],
			s,
		);
		const mine = bores.length > 0 ? bores : places.map(xOf).toSorted((x, y) => x - y);
		const first = mine[0] ?? 0;
		const last = mine.at(-1) ?? 0;
		const cast = [
			bake(new RoundedBoxGeometry(half * 2, 1.5, 0.92, 5, 0.16), [0, -0.08, s * 0.46]),
			bake(inward(new RoundedBoxGeometry(half * 2 - 0.16, 1.34, 0.8, 3, 0.1)), [
				0,
				-0.08,
				s * 0.45,
			]),
		];
		for (const x of bores) {
			cast.push(bake(new CylinderGeometry(0.62, 0.69, 0.12, 56), [x, 0, s * 0.96], ALONG_Z));
		}
		const webs = [
			first - 0.68,
			...mine.slice(1).map((x, i) => (x + (mine[i] ?? x)) / 2),
			last + 0.68,
		];
		for (const x of webs) {
			cast.push(bake(new RoundedBoxGeometry(0.09, 1.3, 0.12, 2, 0.03), [x, -0.06, s * 0.94]));
		}
		const ribs = 9;
		for (let i = 0; i < ribs; i++) {
			const x = -half + 0.45 + (i * (half * 2 - 0.9)) / (ribs - 1);
			cast.push(bake(new RoundedBoxGeometry(0.04, 0.2, 0.72, 2, 0.015), [x, -0.9, s * 0.44]));
		}
		if (s > 0) {
			cast.push(bake(new CylinderGeometry(0.4, 0.46, 0.34, 48), [half + 0.1, 0, 0.18], ALONG_X));
			for (const dz of [0.45, 0.95]) {
				cast.push(bake(new CylinderGeometry(0.14, 0.17, 0.5, 24), [half - 0.55, 0.92, dz]));
			}
		} else {
			cast.push(bake(new RoundedBoxGeometry(half - 0.25, 0.08, 1.5, 2, 0.03), [0, -0.86, -0.1]));
		}
		if (bores.length === 0) {
			cast.push(bake(new RoundedBoxGeometry(half * 2 - 0.4, 1.3, 1.2, 4, 0.12), [0, 0, s * 1.4]));
		}
		if (b.cooling === "water" && bores.length > 0) {
			const depth = deck - 0.9;
			cast.push(
				bake(new RoundedBoxGeometry(half * 2 - 0.3, 1.36, depth, 4, 0.08), [
					0,
					0,
					s * (0.9 + depth / 2),
				]),
			);
			for (const x of mine) {
				cast.push(
					bake(new CylinderGeometry(0.11, 0.13, 0.22, 24), [x, -0.72, s * (0.9 + depth * 0.6)]),
				);
			}
		}
		merged(cast, surface.cast, p.group);
		const face = [
			bake(new RoundedBoxGeometry(half * 2 + 0.16, 1.62, 0.06, 2, 0.02), [0, -0.08, s * 0.03]),
		];
		for (const x of bores) {
			face.push(bake(ring(0.62, bore + 0.05, 0.02), [x, 0, s * 1.025]));
		}
		merged(face, surface.machined, p.group);
		const bolts = [];
		for (const bx of webs) {
			for (const by of [0.6, -0.62]) {
				bolts.push(bake(hex(0.065, 0.08), [bx, by, s * 0.95], ALONG_Z));
			}
		}
		if (s > 0) {
			const n = 11;
			for (let i = 0; i < n; i++) {
				bolts.push(
					bake(hex(0.055, 0.1), [-half + 0.2 + (i * (half * 2 - 0.4)) / (n - 1), 0.72, 0.12]),
				);
			}
			for (const dz of [0.45, 0.95]) {
				mesh(
					lathe(
						[
							[0, 0.12],
							[0.18, 0.1],
							[0.21, 0.05],
							[0.21, -0.06],
							[0.15, -0.06],
						],
						32,
					),
					surface.rubber,
					p.group,
					[half - 0.55, 1.2, dz],
				);
			}
		}
		merged(bolts, surface.steel, p.group);
		return p;
	});
	return { parts, turn: still };
};
