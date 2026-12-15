import { CylinderGeometry, Group, MathUtils, Shape } from "three";
import { ALONG_X, bake, extrude, hex, hole, lathe, merged, toYZ } from "../kit";
import { PITCH_PER_BORE, crankTurn, pinDeg } from "../../lib/cylinders";
import type { CylinderPlace } from "../../lib/cylinders";
import { MM, part, span, xOf } from "../rig";
import type { Build, Built } from "../rig";
import { shapedMesh } from "./fittings";

const TEETH = 84;

const ringGear = () => {
	const gear = new Shape();
	const step = (Math.PI * 2) / TEETH;
	const tooth = [
		[0.93, 0],
		[1.0, 0.22],
		[1.0, 0.5],
		[0.93, 0.72],
	] as const;
	for (let i = 0; i < TEETH; i++) {
		const a = i * step;
		for (const [j, [r, f]] of tooth.entries()) {
			const x = Math.cos(a + f * step) * r;
			const y = Math.sin(a + f * step) * r;
			if (i + j === 0) {
				gear.moveTo(x, y);
			} else {
				gear.lineTo(x, y);
			}
		}
	}
	gear.holes.push(hole(0.82));
	return gear;
};

const PULLEY_REACH = 0.51;

type Throw = { from: number; to: number; pinDeg: number };

const throwsOf = (places: ReadonlyArray<CylinderPlace>, pitch: number) =>
	places
		.map((c) => ({ x: xOf(c), pin: pinDeg(c) }))
		.toSorted((a, b) => a.x - b.x)
		.reduce<Array<Throw>>((out, c) => {
			const last = out.at(-1);
			if (last && Math.abs(last.pinDeg - c.pin) < 1e-6 && c.x - last.to < pitch / 2) {
				last.to = c.x;
			} else {
				out.push({ from: c.x, to: c.x, pinDeg: c.pin });
			}
			return out;
		}, []);

export const crankshaft = ({ places, crank: dims, boreMm, surface }: Build): Built => {
	const r = dims.strokeMm / 2 / MM;
	const end = span(places) + 0.93;
	const p = part("crank", [0, -2.3, 0]);
	const shaft = new Group();
	p.group.add(shaft);
	const web = new Shape();
	web.absarc(0, r, 0.3, 0, Math.PI, false);
	web.lineTo(-0.6, -0.05);
	web.absarc(0, 0, 0.6, Math.PI, Math.PI * 2, false);
	web.lineTo(0.3, r);
	const webGeo = toYZ(extrude(web, 0.09, 0.014));
	const body = [bake(new CylinderGeometry(0.24, 0.24, end * 2 + 0.3, 48), [0.17, 0, 0], ALONG_X)];
	const pins = [];
	const throws = throwsOf(places, (boreMm * PITCH_PER_BORE) / MM);
	for (const t of throws) {
		const a = MathUtils.degToRad(t.pinDeg);
		pins.push(
			bake(
				new CylinderGeometry(0.21, 0.21, t.to - t.from + 0.32, 32),
				[(t.from + t.to) / 2, r * Math.sin(a), r * Math.cos(a)],
				ALONG_X,
			),
		);
		for (const x of [t.from - 0.205, t.to + 0.205]) {
			body.push(bake(webGeo, [x, 0, 0], [Math.PI / 2 - a, 0, 0]));
		}
	}
	webGeo.dispose();
	const xs = places.map(xOf).toSorted((a, b) => a - b);
	const mains = throws.slice(1).flatMap((t, i) => {
		const before = throws[i] ?? t;
		return t.from - before.to > (boreMm * PITCH_PER_BORE) / MM / 2
			? [(t.from + before.to) / 2]
			: [];
	});
	for (const x of [xs[0] ?? 0, xs.at(-1) ?? 0].map((x) => x + Math.sign(x) * 0.41).concat(mains)) {
		pins.push(bake(new CylinderGeometry(0.27, 0.27, 0.16, 40), [x, 0, 0], ALONG_X));
	}
	merged(body, surface.machined, shaft);
	merged(pins, surface.steel, shaft);
	const fly = -end - 0.27;
	shapedMesh(
		"flywheel",
		[
			bake(toYZ(extrude(ringGear(), 0.12, 0.006)), [fly, 0, 0]),
			bake(
				lathe(
					[
						[0.25, -0.07],
						[0.84, -0.07],
						[0.84, 0.07],
						[0.6, 0.07],
						[0.56, 0.03],
						[0.32, 0.03],
						[0.25, 0.09],
					],
					72,
				),
				[fly, 0, 0],
				ALONG_X,
			),
		],
		surface.machined,
		shaft,
	);
	const pulleyX = end + PULLEY_REACH;
	merged(
		[
			bake(
				lathe(
					[
						[0, -0.1],
						[0.4, -0.1],
						[0.41, -0.08],
						[0.34, -0.02],
						[0.34, 0.02],
						[0.41, 0.08],
						[0.4, 0.1],
						[0.22, 0.1],
						[0.19, 0.13],
						[0, 0.13],
					],
					64,
				),
				[pulleyX, 0, 0],
				ALONG_X,
			),
		],
		surface.paint,
		shaft,
	);
	const bolts = [];
	for (let i = 0; i < 6; i++) {
		const a = (i / 6) * Math.PI * 2;
		bolts.push(bake(hex(0.05, 0.08), [fly - 0.08, Math.sin(a) * 0.4, Math.cos(a) * 0.4], ALONG_X));
	}
	for (let i = 0; i < 3; i++) {
		const a = (i / 3) * Math.PI * 2;
		bolts.push(
			bake(hex(0.045, 0.06), [pulleyX + 0.13, Math.sin(a) * 0.27, Math.cos(a) * 0.27], ALONG_X),
		);
	}
	bolts.push(bake(hex(0.09, 0.08), [pulleyX + 0.16, 0, 0], ALONG_X));
	merged(bolts, surface.steel, shaft);
	return {
		parts: [p],
		turn: (deg) => {
			shaft.rotation.x = crankTurn(deg);
		},
	};
};

export const pulleyAt = (b: Build) => span(b.places) + 0.93 + PULLEY_REACH;
