import { CylinderGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ALONG_X, ALONG_Z, bake, hex, inward, lathe, merged, mesh, ring } from "../kit";
import { BIG_END_REACH } from "./cylinders";
import { BANKS, MM, deckShift, onBank, outgrown, part, span, still, xOf } from "../rig";
import type { Build, Built, Use } from "../rig";

const WALL = 0.08;
const DEPTH = 0.92;
const ROUND = 0.16;
const FACE = 0.06;

export const caseBox = (b: Pick<Build, "places" | "crank">) => {
	const reach = b.crank.strokeMm / 2 / MM + BIG_END_REACH + WALL;
	return {
		half: span(b.places) + 0.93,
		top: Math.max(0.67, reach),
		bottom: Math.min(-0.83, -reach),
		depth: DEPTH,
		round: ROUND,
		face: FACE,
	};
};

export const crankcase = (b: Build, use: Use = "car"): Built => {
	const { places, boreMm, surface } = b;
	const k = outgrown(boreMm);
	const { half, top, bottom, depth, round, face: lip } = caseBox(b);
	const high = top - bottom;
	const mid = (top + bottom) / 2;
	const deck = deckShift(b)(2.06);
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
			bake(new RoundedBoxGeometry(half * 2, high, depth, 5, round), [0, mid, (s * depth) / 2]),
			bake(inward(new RoundedBoxGeometry(half * 2 - 0.16, high - 0.16, 0.8, 3, 0.1)), [
				0,
				mid,
				s * 0.45,
			]),
		];
		for (const x of use === "car" ? bores : []) {
			cast.push(bake(new CylinderGeometry(0.62, 0.69, 0.12, 56), [x, 0, s * 0.96], ALONG_Z));
		}
		const webs = [
			first - 0.68,
			...mine.slice(1).map((x, i) => (x + (mine[i] ?? x)) / 2),
			last + 0.68,
		];
		for (const x of webs) {
			cast.push(
				bake(new RoundedBoxGeometry(0.09, high - 0.2, 0.12, 2, 0.03), [x, mid + 0.02, s * 0.94]),
			);
		}
		const ribs = 9;
		for (let i = 0; i < ribs; i++) {
			const x = -half + 0.45 + (i * (half * 2 - 0.9)) / (ribs - 1);
			cast.push(
				bake(new RoundedBoxGeometry(0.04, 0.2, 0.72, 2, 0.015), [x, bottom - 0.07, s * 0.44]),
			);
		}
		if (s > 0) {
			cast.push(bake(new CylinderGeometry(0.4, 0.46, 0.34, 48), [half + 0.1, 0, 0.18], ALONG_X));
			for (const dz of use === "car" ? [0.45, 0.95] : []) {
				cast.push(bake(new CylinderGeometry(0.14, 0.17, 0.5, 24), [half - 0.55, top + 0.25, dz]));
			}
		} else {
			cast.push(
				bake(new RoundedBoxGeometry(half - 0.25, 0.08, 1.5, 2, 0.03), [0, bottom - 0.03, -0.1]),
			);
		}
		if (bores.length === 0) {
			cast.push(bake(new RoundedBoxGeometry(half * 2 - 0.4, 1.3, 1.2, 4, 0.12), [0, 0, s * 1.4]));
		}
		if (b.cooling === "water" && bores.length > 0) {
			const depth = deck - 0.9;
			cast.push(
				bake(new RoundedBoxGeometry(half * 2 - 0.3, 1.36 * k, depth, 4, 0.08), [
					0,
					0,
					s * (0.9 + depth / 2),
				]),
			);
			for (const x of mine) {
				cast.push(
					bake(new CylinderGeometry(0.11, 0.13, 0.22, 24), [x, -0.72 * k, s * (0.9 + depth * 0.6)]),
				);
			}
		}
		merged(cast, surface.cast, p.group);
		if (use === "car") {
			const face = [
				bake(new RoundedBoxGeometry((half + lip) * 2, high + lip * 2, lip, 2, 0.02), [
					0,
					mid,
					(s * lip) / 2,
				]),
			];
			for (const x of bores) {
				face.push(bake(ring(0.62, bore + 0.05, 0.02), [x, 0, s * 1.025]));
			}
			merged(face, surface.machined, p.group);
		}
		const bolts = [];
		for (const bx of webs) {
			for (const by of [top - 0.07, bottom + 0.21]) {
				bolts.push(bake(hex(0.065, 0.08), [bx, by, s * 0.95], ALONG_Z));
			}
		}
		if (s > 0) {
			const n = 11;
			for (let i = 0; i < n; i++) {
				bolts.push(
					bake(hex(0.055, 0.1), [-half + 0.2 + (i * (half * 2 - 0.4)) / (n - 1), top + 0.05, 0.12]),
				);
			}
			for (const dz of use === "car" ? [0.45, 0.95] : []) {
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
					[half - 0.55, top + 0.53, dz],
				);
			}
		}
		merged(bolts, surface.steel, p.group);
		return p;
	});
	return { parts, turn: still };
};

export const flatSump = (b: Build): Built => {
	const { half, bottom } = caseBox(b);
	const p = part("sump", [0, -3.4, 0]);
	merged(
		[bake(new RoundedBoxGeometry(half * 2 - 0.3, 0.24, 1.2, 4, 0.08), [0, bottom - 0.1, 0])],
		b.surface.cast,
		p.group,
	);
	return { parts: [p], turn: still };
};
