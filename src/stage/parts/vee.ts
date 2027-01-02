import { CylinderGeometry, TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Bank, CylinderPlace } from "../../lib/cylinders";
import { ALONG_X, bake, merged, tube } from "../kit";
import type { Triple } from "../kit";
import { banksOf, deckShift, outgrown, part, span, still, xOf } from "../rig";
import type { Build, Built } from "../rig";
import { injector, shapedMesh, throttleBody } from "./fittings";

export const tiltOf = (places: ReadonlyArray<CylinderPlace>, bank: Bank) =>
	((places.find((p) => p.bank === bank)?.tiltDeg ?? 0) * Math.PI) / 180;

export const onTilt = (rho: number, [x, y, z]: Triple): Triple => [
	x,
	y * Math.cos(rho) - z * Math.sin(rho),
	y * Math.sin(rho) + z * Math.cos(rho),
];

export const valleyIntake = (b: Build): Built => {
	const { places, surface } = b;
	const at = deckShift(b);
	const p = part("intake", [0, 2.6, 0]);
	const half = span(places) + 0.5;
	const top = at(3.05);
	const runners = [];
	const injectors = [];
	for (const c of places) {
		const rho = tiltOf(places, c.bank);
		const x = xOf(c);
		const port = onTilt(rho, [x, 0.62, c.bank * at(2.22)]);
		const out = onTilt(rho, [x, 0.95, c.bank * at(2.3)]);
		runners.push(
			tube([port, out, [x, top - 0.35, out[2] * 0.55], [x, top - 0.1, out[2] * 0.4]], 0.1, 20),
			bake(new TorusGeometry(0.105, 0.02, 8, 24), port, [rho + Math.PI / 2, 0, 0]),
		);
		injectors.push(injector(onTilt(rho, [x + 0.14, 1.0, c.bank * at(2.36)]), [rho, 0, 0]));
	}
	runners.push(bake(new RoundedBoxGeometry(half * 2, 0.36, 1.3, 5, 0.16), [0, top + 0.05, 0]));
	merged(runners, surface.cast, p.group);
	shapedMesh("throttle", throttleBody([half + 0.1, top + 0.05, 0], 0.26), surface.cast, p.group);
	if (b.shows.get("injector")?.stage === "intake") {
		shapedMesh("injector", injectors, surface.steel, p.group);
	}
	return { parts: [p], turn: still };
};

export const vHeaders = (b: Build): Built => {
	const { places, surface } = b;
	const at = deckShift(b);
	const end = span(places) + 1.6;
	const p = part("exhaust", [0, -1.2, 0]);
	const pipes = [];
	for (const s of banksOf(places)) {
		const rho = tiltOf(places, s);
		const mine = places.filter((c) => c.bank === s);
		const outer = onTilt(rho, [0, -1.1, s * at(1.6)]);
		const mid = (Math.min(...mine.map(xOf)) + Math.max(...mine.map(xOf))) / 2;
		const collector: Triple = [mid, outer[1] - 0.5, outer[2] * 1.05];
		for (const c of mine) {
			const x = xOf(c);
			const port = onTilt(rho, [x, -0.62, s * at(2.22)]);
			const out = onTilt(rho, [x, -1.0, s * at(2.12)]);
			pipes.push(
				tube([port, out, [x + (mid - x) * 0.5, out[1] - 0.45, out[2] * 1.05], collector], 0.08, 28),
				bake(new TorusGeometry(0.09, 0.02, 8, 24), port, [rho + Math.PI / 2, 0, 0]),
			);
		}
		pipes.push(
			tube(
				[
					collector,
					[mid - 0.6, collector[1] - 0.15, collector[2]],
					[-end, collector[1] - 0.2, collector[2] * 0.8],
				],
				0.13,
			),
			bake(new RoundedBoxGeometry(0.8, 0.36, 0.44, 4, 0.14), [
				-end + 0.6,
				collector[1] - 0.2,
				collector[2] * 0.82,
			]),
		);
	}
	merged(pipes, surface.pipe, p.group);
	return { parts: [p], turn: still };
};

const skirtUnderCrank = (half: number, k: number) =>
	bake(new RoundedBoxGeometry(half * 2, 0.8 * k, 1.6 * k, 4, 0.12), [0, -0.4 * k, 0]);

const pan = (b: Build, prototypeDepth: number) => {
	const k = outgrown(b.crank.strokeMm);
	const depth = prototypeDepth * k;
	const half = span(b.places) + 0.93;
	const top = -0.7 * k - depth / 2;
	return {
		half,
		cast: [
			bake(new RoundedBoxGeometry(half * 2, depth, 1.6 * k, 5, 0.14), [0, top, 0]),
			skirtUnderCrank(half, k),
			bake(new RoundedBoxGeometry(half * 2 - 0.3, 0.16, 1.2 * k, 3, 0.06), [
				0,
				top - depth / 2 - 0.05,
				0,
			]),
		],
	};
};

export const wetSump = (b: Build): Built => {
	const p = part("sump", [0, -3.4, 0]);
	merged(pan(b, 0.9).cast, b.surface.cast, p.group);
	return { parts: [p], turn: still };
};

export const drySump = (b: Build): Built => {
	const { surface } = b;
	const p = part("sump", [0, -3.4, 0]);
	const k = outgrown(b.crank.strokeMm);
	const { half, cast } = pan(b, 0.5);
	for (let i = 0; i < 4; i++) {
		cast.push(
			bake(
				new CylinderGeometry(0.16, 0.16, 0.5, 32),
				[half - 0.3 - i * 0.42, -1.05 * k, 0.8 - 0.95 - 0.8 * k],
				ALONG_X,
			),
		);
	}
	merged(cast, surface.cast, p.group);
	return { parts: [p], turn: still };
};
