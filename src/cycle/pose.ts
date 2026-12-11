import {
	EXHAUST_PEAK,
	INTAKE_PEAK,
	PISTON_CYCLE_DEG,
	ROTOR_CYCLE_DEG,
	rotorShaftDeg,
	strokeAt,
	valveLift,
} from "../lib/cycle";
import { housingPoint, rotorPose } from "../lib/rotary";
import type { Point } from "../lib/rotary";
import { sectionLayout } from "../lib/section";
import type { SectionLayout } from "../lib/section";
import { flankControl } from "../ui/drawing/flank";

export type CycleShape =
	| { kind: "piston"; boreMm: number; strokeMm: number; rodMm: number; cooling: "air" | "water" }
	| { kind: "rotary"; radiusMm: number; eccentricityMm: number };

export type View = { x: number; y: number; width: number; height: number };

export type ValveFrame = {
	key: "in" | "ex";
	side: 1 | -1;
	peak: number;
	seat: Point;
	tip: Point;
	along: Point;
	cam: Point;
};

export type PistonFrame = {
	bore: number;
	stroke: number;
	rod: number;
	s: SectionLayout;
	valves: readonly [ValveFrame, ValveFrame];
	camRadius: number;
	maxLift: number;
	spark: Point;
	view: View;
};

const STEM = 0.62;
const SEAT_Y = 0.25;

export const pistonFrame = (boreMm: number, strokeMm: number, rodMm: number): PistonFrame => {
	const s = sectionLayout(boreMm, strokeMm, rodMm, 0);
	const camRadius = boreMm * 0.11;
	const valve = (key: "in" | "ex", side: 1 | -1, peak: number): ValveFrame => {
		const seat: Point = [s.head.from, side * boreMm * SEAT_Y];
		const tip: Point = [s.head.from + boreMm * STEM, side * boreMm * SEAT_Y];
		const length = Math.hypot(tip[0] - seat[0], tip[1] - seat[1]);
		const along: Point = [(seat[0] - tip[0]) / length, (seat[1] - tip[1]) / length];
		const cam: Point = [tip[0] - along[0] * camRadius, tip[1] - along[1] * camRadius];
		return { key, side, peak, seat, tip, along, cam };
	};
	const right = Math.max(s.head.to, s.head.from + boreMm * STEM + camRadius * 2) + boreMm * 0.2;
	const left = -s.caseHalf - boreMm * 0.12;
	const top = boreMm * 0.95;
	return {
		bore: boreMm,
		stroke: strokeMm,
		rod: rodMm,
		s,
		valves: [valve("in", -1, INTAKE_PEAK), valve("ex", 1, EXHAUST_PEAK)],
		camRadius,
		maxLift: boreMm * 0.1,
		spark: [s.head.from + boreMm * 0.03, 0],
		view: { x: left, y: -top, width: right - left, height: top * 2 },
	};
};

export type PistonPose = {
	stroke: number;
	crankDeg: number;
	pinX: number;
	crownX: number;
	crankPin: Point;
	lift: { in: number; ex: number };
	camDeg: { in: number; ex: number };
};

export const pistonPose = (f: PistonFrame, deg: number): PistonPose => {
	const s = sectionLayout(f.bore, f.stroke, f.rod, (deg * Math.PI) / 180);
	const [inlet, exhaust] = f.valves;
	return {
		stroke: strokeAt(deg, PISTON_CYCLE_DEG),
		crankDeg: ((deg % 360) + 360) % 360,
		pinX: s.pinX,
		crownX: s.crownX,
		crankPin: [s.crankPin.x, s.crankPin.y],
		lift: {
			in: valveLift(deg, inlet.peak) * f.maxLift,
			ex: valveLift(deg, exhaust.peak) * f.maxLift,
		},
		camDeg: { in: (deg - inlet.peak) / 2, ex: (deg - exhaust.peak) / 2 },
	};
};

const camNoseDeg = (v: ValveFrame): number => (Math.atan2(v.along[1], v.along[0]) * 180) / Math.PI;

export type RotorFrame = {
	radius: number;
	eccentricity: number;
	ports: { in: Point; ex: Point };
	plugs: readonly [Point, Point];
	spark: Point;
	view: View;
};

const WALL = 1.28;

const flip = ([x, y]: Point): Point => [x, -y];

const onHousing = (radiusMm: number, eccentricityMm: number, deg: number, out: number): Point =>
	flip(housingPoint({ radiusMm: radiusMm * out, eccentricityMm }, (deg * Math.PI) / 180));

export const rotorFrame = (radiusMm: number, eccentricityMm: number): RotorFrame => {
	const reach = (radiusMm * WALL + eccentricityMm) * 1.08;
	return {
		radius: radiusMm,
		eccentricity: eccentricityMm,
		ports: {
			in: onHousing(radiusMm, eccentricityMm, 122, 0.8),
			ex: onHousing(radiusMm, eccentricityMm, 58, 0.8),
		},
		plugs: [
			onHousing(radiusMm, eccentricityMm, 255, 1),
			onHousing(radiusMm, eccentricityMm, 285, 1),
		],
		spark: onHousing(radiusMm, eccentricityMm, 270, 0.97),
		view: { x: -reach, y: -reach, width: reach * 2, height: reach * 2 },
	};
};

export type RotorPoseView = {
	stroke: number;
	shaftDeg: number;
	centre: Point;
	turnDeg: number;
	chamber: string;
};

export const rotorPoseAt = (f: RotorFrame, deg: number): RotorPoseView => {
	const shaftDeg = rotorShaftDeg(deg);
	const rotor = { radiusMm: f.radius, eccentricityMm: f.eccentricity };
	const pose = rotorPose(rotor, shaftDeg);
	const centre = flip(pose.centre);
	const [a, b] = [flip(pose.apexes[0]), flip(pose.apexes[1])];
	const from = (shaftDeg * Math.PI) / 540;
	const steps = 36;
	const arc = Array.from({ length: steps + 1 }, (_, k) =>
		flip(housingPoint(rotor, from + ((2 * Math.PI) / 3) * (k / steps))),
	);
	const [qx, qy] = flankControl(a, b, centre, f.radius);
	const chamber = `${arc.map(([x, y], k) => `${k === 0 ? "M" : "L"}${x} ${y}`).join("")}Q${qx} ${qy} ${a[0]} ${a[1]}Z`;
	return {
		stroke: strokeAt(deg, ROTOR_CYCLE_DEG),
		shaftDeg: ((shaftDeg % 360) + 360) % 360,
		centre,
		turnDeg: pose.turnDeg,
		chamber,
	};
};

const FIGURE_SPACE = "\u2007";

export const readoutAt = (kind: CycleShape["kind"], deg: number): string => {
	const cycle = kind === "piston" ? PISTON_CYCLE_DEG : ROTOR_CYCLE_DEG;
	const turned = String(Math.round(deg) % cycle).padStart(String(cycle).length, FIGURE_SPACE);
	return `${kind === "piston" ? "Crank" : "Shaft"} ${turned}° / ${cycle}°`;
};

export const valveTransform = (v: ValveFrame, lift: number) =>
	`translate(${v.along[0] * lift} ${v.along[1] * lift})`;

export const camTransform = (v: ValveFrame, camDeg: number) =>
	`translate(${v.cam[0]} ${v.cam[1]}) rotate(${camNoseDeg(v) + camDeg})`;

export const rodPath = (bore: number, [px, py]: Point, pinX: number) =>
	`M${px} ${py - bore * 0.12}L${pinX} ${-bore * 0.07}V${bore * 0.07}L${px} ${py + bore * 0.12}Z`;
