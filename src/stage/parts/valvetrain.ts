import {
	CatmullRomCurve3,
	CylinderGeometry,
	Group,
	TorusGeometry,
	TubeGeometry,
	Vector3,
} from "three";
import type { BufferGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EXHAUST_PEAK_DEG, INTAKE_PEAK_DEG, camAngle, lobeAngle } from "../../lib/valves";
import { ALONG_X, ALONG_Z, ORIGIN, bake, merged } from "../kit";
import { MM, banksOf, deckShift, onBank, part, span, xOf } from "../rig";
import type { Build, Built, Part } from "../rig";
import { shapedMesh } from "./fittings";
import { GAP_CENTRE, TOOTH_CENTRE, bevelGear } from "./gears";

const CAM_Z = 2.56;
const SEAT_Z = 2.09;
const TIP_Z = 2.46;
const SPRING_COILS = 5;
const LOBE_LIFT = 0.022;
const SPROCKET_R = 0.18;
const CRANK_SPROCKET_R = 0.3;
const CHAIN_GAP = 0.1;
const LAYSHAFT_DROP = 0.45;
const LOBE_GAP = 0.06;
const SHAFT_BACK = 1.28;
const SHAFT_FOOT = 0.55;
const WHEEL = { teeth: 32, r: 0.24, width: 0.07 } as const;
const PINION = { teeth: 20, r: 0.15, width: 0.07 } as const;

export const driveX = (b: Build, bank: number) =>
	b.camDrive === "shaft"
		? -(span(b.places) + SHAFT_BACK)
		: span(b.places) + 0.7 + (bank === 1 ? 0 : CHAIN_GAP);

type Lifted = { dx: number; y: number; peak: number; camY: number };

const liftedBy = (b: Build): ReadonlyArray<Lifted> => {
	const bore = b.boreMm / MM;
	const pitch = 0.22 * bore;
	const stagger = 0.12 * bore;
	if (b.valvesPerCylinder < 4) {
		return [
			{ dx: -stagger, y: pitch, peak: INTAKE_PEAK_DEG, camY: 0 },
			{ dx: stagger, y: -pitch, peak: EXHAUST_PEAK_DEG, camY: 0 },
		];
	}
	const lanes = [
		{ y: pitch, peak: b.inletSide === 1 ? INTAKE_PEAK_DEG : EXHAUST_PEAK_DEG },
		{ y: -pitch, peak: b.inletSide === 1 ? EXHAUST_PEAK_DEG : INTAKE_PEAK_DEG },
	];
	return lanes.flatMap(({ y, peak }) =>
		[-1, 1].map((side) => {
			const gap = b.camsPerHead === 1 ? (peak === INTAKE_PEAK_DEG ? LOBE_GAP : -LOBE_GAP) : 0;
			return { dx: side * (pitch + gap), y, peak, camY: b.camsPerHead === 1 ? 0 : y };
		}),
	);
};

const chain = (b: Build, s: number, front: number, top: number, camZ: number) => {
	const hub = b.camDrive === "crank" ? 0 : -LAYSHAFT_DROP;
	const loop = new CatmullRomCurve3(
		[
			new Vector3(front, hub + CRANK_SPROCKET_R, 0),
			new Vector3(front, top, camZ),
			new Vector3(front, 0, camZ + s * (SPROCKET_R + 0.02)),
			new Vector3(front, -top, camZ),
			new Vector3(front, hub - CRANK_SPROCKET_R, 0),
			new Vector3(front, hub, -s * (CRANK_SPROCKET_R + 0.02)),
		],
		true,
	);
	return [
		bake(new TubeGeometry(loop, 120, 0.022, 8, true)),
		bake(
			new CylinderGeometry(CRANK_SPROCKET_R, CRANK_SPROCKET_R, 0.05, 40),
			[front, hub, 0],
			ALONG_X,
		),
	];
};

const inclinedShaft = (s: number, camZ: number) => {
	const bevel = (from: number) => bevelGear({ ...PINION, apex: WHEEL.r, from });
	const foot = s * SHAFT_FOOT - camZ;
	return [
		bake(bevel(GAP_CENTRE), ORIGIN, [0, (s * Math.PI) / 2, 0]),
		bake(bevel(TOOTH_CENTRE), [0, 0, foot], [0, (-s * Math.PI) / 2, 0]),
		bake(
			new CylinderGeometry(0.06, 0.06, Math.abs(foot) - 2 * WHEEL.r, 20),
			[0, 0, foot / 2],
			ALONG_Z,
		),
	];
};

export const valvetrain = (b: Build): Built => {
	const { surface } = b;
	const at = deckShift(b);
	const bore = b.boreMm / MM;
	const lifted = liftedBy(b);
	const camYs = [...new Set(lifted.map((v) => v.camY))];
	const geared = b.camDrive === "shaft";
	const spins: Array<Group> = [];
	const lays: Array<{ lay: Group; s: number }> = [];
	const parts = banksOf(b.places).flatMap((s): Array<Part> => {
		const xs = onBank(b.places, s);
		const camZ = s * at(CAM_Z);
		const drivenAt = driveX(b, s);
		const driven = geared ? drivenAt + PINION.r : drivenAt;
		const free = geared ? Math.max(...xs) + bore * 0.6 : Math.min(...xs) - bore * 0.6;

		const shafts = part("camshaft", [0, 0.35, s * 5.2], s);
		for (const y of camYs) {
			const spin = new Group();
			spin.position.set(0, y, camZ);
			shafts.group.add(spin);
			spins.push(spin);
			const pieces = [
				bake(
					new CylinderGeometry(0.035, 0.035, Math.abs(driven - free), 16),
					[(free + driven) / 2, 0, 0],
					ALONG_X,
				),
				geared
					? bake(bevelGear({ ...WHEEL, apex: PINION.r, from: TOOTH_CENTRE }), [drivenAt, 0, 0])
					: bake(new CylinderGeometry(SPROCKET_R, SPROCKET_R, 0.05, 40), [driven, 0, 0], ALONG_X),
			];
			for (const c of bankPlaces(b, s)) {
				for (const v of lifted.filter((l) => l.camY === y)) {
					const phase = lobeAngle(c.fireAtDeg, s, v.peak, b.camDrive);
					pieces.push(
						bake(
							new CylinderGeometry(0.06, 0.06, 0.07, 28),
							[xOf(c) + v.dx, Math.cos(phase) * LOBE_LIFT, Math.sin(phase) * LOBE_LIFT],
							[phase, 0, Math.PI / 2],
							[1.35, 1, 1],
						),
					);
				}
			}
			merged(pieces, surface.machined, spin);
		}

		const drive = part("camdrive", [geared ? -1.8 : 1.8, 0, s * 3.2], s);
		if (geared) {
			const lay = new Group();
			lay.position.set(drivenAt, 0, camZ);
			drive.group.add(lay);
			lays.push({ lay, s });
			merged(inclinedShaft(s, camZ), surface.machined, lay);
		} else {
			const top = Math.max(...camYs) + SPROCKET_R;
			merged(chain(b, s, drivenAt, top, camZ), surface.rubber, drive.group);
		}

		const valves = part("valves", [0, -0.5, s * 4.75], s);
		const stems: Array<BufferGeometry> = [];
		const springs: Array<BufferGeometry> = [];
		const followers: Array<BufferGeometry> = [];
		const headR = (b.valvesPerCylinder >= 4 ? 0.13 : 0.18) * bore;
		const stemZ = s * ((at(TIP_Z) + at(SEAT_Z)) / 2);
		for (const x of xs) {
			for (const v of lifted) {
				const [vx, vy] = [x + v.dx, v.y];
				stems.push(
					bake(
						new CylinderGeometry(headR, headR * 0.3, 0.05, 28),
						[vx, vy, s * at(SEAT_Z)],
						[(-s * Math.PI) / 2, 0, 0],
					),
					bake(new CylinderGeometry(0.018, 0.018, TIP_Z - SEAT_Z, 10), [vx, vy, stemZ], ALONG_Z),
				);
				for (let i = 0; i < SPRING_COILS; i++) {
					springs.push(
						bake(new TorusGeometry(0.055, 0.009, 6, 20), [vx, vy, s * at(2.2 + i * 0.04)]),
					);
				}
				followers.push(followerOf(b.follower, v.camY !== 0, vx, vy, s * at(2.48)));
			}
		}
		merged(stems, surface.steel, valves.group);
		merged(springs, surface.steel, valves.group);
		shapedMesh("follower", followers, surface.machined, valves.group);

		return [valves, shafts, drive];
	});
	return {
		parts,
		turn: (deg) => {
			const cam = camAngle(deg, b.camDrive);
			for (const spin of spins) {
				spin.rotation.x = cam;
			}
			for (const { lay, s } of lays) {
				lay.rotation.z = (s * cam * WHEEL.teeth) / PINION.teeth;
			}
		},
	};
};

const ARM_REACH = 0.16;

const bankPlaces = (b: Build, s: number) => b.places.filter((c) => c.bank === s);

const followerOf = (
	kind: Build["follower"],
	ownCam: boolean,
	vx: number,
	vy: number,
	z: number,
): BufferGeometry => {
	if (kind === "bucket") {
		return bake(new CylinderGeometry(0.06, 0.06, 0.06, 20), [vx, vy, z], ALONG_Z);
	}
	const from = ownCam ? vy + Math.sign(vy) * ARM_REACH : 0;
	const lo = Math.min(from, vy) - 0.04;
	const hi = Math.max(from, vy) + 0.04;
	return bake(new RoundedBoxGeometry(0.09, hi - lo, 0.05, 2, 0.02), [vx, (lo + hi) / 2, z]);
};
