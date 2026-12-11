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
import { ALONG_X, ALONG_Z, bake, merged } from "../kit";
import { MM, alongShift, banksOf, deckShift, onBank, part, xOf } from "../rig";
import type { Build, Built, Part } from "../rig";

const CAM_Z = 2.56;
const SEAT_Z = 2.09;
const TIP_Z = 2.46;
const EXHAUST_LAG = (110 * Math.PI) / 180;
const SPRING_COILS = 5;
const LOBE_LIFT = 0.022;
const SPROCKET_R = 0.14;

export const valvetrain = (b: Build): Built => {
	const { surface } = b;
	const at = deckShift(b);
	const ax = alongShift(b);
	const bore = b.boreMm / MM;
	const twin = b.valvesPerCylinder >= 4;
	const pitch = 0.22 * bore;
	const stagger = 0.12 * bore;
	const lanes = [pitch, -pitch];
	const camYs = twin ? lanes : [0];
	const front = ax(-2.2) - 0.26;
	const spins: Array<Group> = [];
	const parts = banksOf(b.places).flatMap((s): Array<Part> => {
		const xs = onBank(b.places, s);
		const camZ = s * at(CAM_Z);
		const rear = Math.max(...xs) + bore * 0.6;

		const shafts = part("camshaft", [0, 0.35, s * 5.2], s);
		for (const y of camYs) {
			const spin = new Group();
			spin.position.set(0, y, camZ);
			shafts.group.add(spin);
			spins.push(spin);
			const pieces = [
				bake(
					new CylinderGeometry(0.035, 0.035, rear - front, 16),
					[(rear + front) / 2, 0, 0],
					ALONG_X,
				),
				bake(new CylinderGeometry(SPROCKET_R, SPROCKET_R, 0.05, 40), [front, 0, 0], ALONG_X),
			];
			const cams = twin ? [y > 0 ? 0 : EXHAUST_LAG] : [0, EXHAUST_LAG];
			for (const c of bankPlaces(b, s)) {
				const x = xOf(c);
				const lobes = cams.flatMap((lag, k) =>
					(twin ? [x - pitch, x + pitch] : [x + (k === 0 ? -1 : 1) * stagger]).map(
						(lx) => [lx, (c.fireAtDeg * Math.PI) / 360 + lag] as const,
					),
				);
				for (const [lx, phase] of lobes) {
					pieces.push(
						bake(
							new CylinderGeometry(0.06, 0.06, 0.07, 28),
							[lx, Math.cos(phase) * LOBE_LIFT, Math.sin(phase) * LOBE_LIFT],
							[phase, 0, Math.PI / 2],
							[1.35, 1, 1],
						),
					);
				}
			}
			merged(pieces, surface.machined, spin);
		}

		const drive = part("camdrive", [-1.8, 0, s * 3.2], s);
		const top = Math.max(...camYs) + SPROCKET_R;
		const loop = new CatmullRomCurve3(
			[
				new Vector3(front, 0.1, 0),
				new Vector3(front, top, camZ),
				new Vector3(front, 0, camZ + s * (SPROCKET_R + 0.02)),
				new Vector3(front, -top, camZ),
				new Vector3(front, -0.1, 0),
				new Vector3(front, 0, -s * 0.1),
			],
			true,
		);
		merged(
			[
				bake(new TubeGeometry(loop, 120, 0.022, 8, true)),
				bake(new CylinderGeometry(0.09, 0.09, 0.05, 32), [front, 0, 0], ALONG_X),
			],
			surface.rubber,
			drive.group,
		);

		const valves = part("valves", [0, -0.5, s * 4.75], s);
		const stems: Array<BufferGeometry> = [];
		const springs: Array<BufferGeometry> = [];
		const followers: Array<BufferGeometry> = [];
		const headR = (twin ? 0.13 : 0.18) * bore;
		const stemZ = s * ((at(TIP_Z) + at(SEAT_Z)) / 2);
		for (const x of xs) {
			const spots = twin
				? lanes.flatMap((y) => [
						[x - pitch, y],
						[x + pitch, y],
					])
				: [
						[x - stagger, pitch],
						[x + stagger, -pitch],
					];
			for (const [vx = 0, vy = 0] of spots) {
				stems.push(
					bake(
						new CylinderGeometry(headR, headR * 0.3, 0.05, 28),
						[vx, vy, s * at(SEAT_Z)],
						ALONG_Z,
					),
					bake(new CylinderGeometry(0.018, 0.018, TIP_Z - SEAT_Z, 10), [vx, vy, stemZ], ALONG_Z),
				);
				for (let i = 0; i < SPRING_COILS; i++) {
					springs.push(
						bake(new TorusGeometry(0.055, 0.009, 6, 20), [vx, vy, s * at(2.2 + i * 0.04)]),
					);
				}
				followers.push(followerOf(b.follower, twin, vx, vy, s * at(2.48)));
			}
		}
		merged(stems, surface.steel, valves.group);
		merged(springs, surface.steel, valves.group);
		merged(followers, surface.machined, valves.group);

		return [valves, shafts, drive];
	});
	return {
		parts,
		turn: (deg) => {
			for (const spin of spins) {
				spin.rotation.x = (deg * Math.PI) / 360;
			}
		},
	};
};

const ARM_REACH = 0.16;

const bankPlaces = (b: Build, s: number) => b.places.filter((c) => c.bank === s);

const followerOf = (
	kind: Build["follower"],
	twin: boolean,
	vx: number,
	vy: number,
	z: number,
): BufferGeometry => {
	if (kind === "bucket") {
		return bake(new CylinderGeometry(0.06, 0.06, 0.06, 20), [vx, vy, z], ALONG_Z);
	}
	const from = twin ? vy + Math.sign(vy) * ARM_REACH : 0;
	const lo = Math.min(from, vy) - 0.04;
	const hi = Math.max(from, vy) + 0.04;
	return bake(new RoundedBoxGeometry(0.09, hi - lo, 0.05, 2, 0.02), [vx, (lo + hi) / 2, z]);
};
