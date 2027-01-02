import type { PistonSpot, RotorSpot } from "../engines";
import type { SectionBank } from "../lib/cylinders";
import {
	EXHAUST_PEAK,
	INTAKE_PEAK,
	PISTON_CYCLE_DEG,
	ROTOR_CYCLE_DEG,
	STROKES,
	clearanceMm,
	rotorShaftDeg,
	strokeAt,
	valveLift,
} from "../lib/cycle";
import { FIRING_PRESSURE_RISE, GAMMA, idealPressure } from "../lib/indicator";
import { housingPoint, rotorPose } from "../lib/rotary";
import type { Point } from "../lib/rotary";
import { sectionLayout } from "../lib/section";
import { camSense } from "../lib/valves";
import type { CamDrive } from "../lib/valves";
import type { SectionLayout } from "../lib/section";
import { flankControl } from "../ui/drawing/flank";

export type PistonShape = {
	kind: "piston";
	boreMm: number;
	strokeMm: number;
	rodMm: number;
	compression: number;
	cooling: "air" | "water";
	follower: "bucket" | "rocker";
	valvetrain: "overhead-cam" | "pushrod";
	camsPerHead: 1 | 2;
	camDrive: CamDrive;
	firingOrder: ReadonlyArray<number>;
	banks: ReadonlyArray<SectionBank>;
	injection: "port" | "direct" | "dual" | "carburettor";
	plugs: 1 | 2;
	turbo?: TurboLayout | undefined;
	valveLift: "fixed" | "switched";
};

export type RotaryShape = {
	kind: "rotary";
	radiusMm: number;
	eccentricityMm: number;
	widthMm: number;
	rotors: number;
	compression: number;
	turbo?: TurboLayout | undefined;
};

export type CycleShape = PistonShape | RotaryShape;

export type View = { x: number; y: number; width: number; height: number };

export const cycleOf = (shape: CycleShape): number =>
	shape.kind === "piston" ? PISTON_CYCLE_DEG : ROTOR_CYCLE_DEG;

export type ValveFrame = {
	key: "in" | "ex";
	side: 1 | -1;
	peak: number;
	seatX: number;
	y: number;
	tipX: number;
	cam: Point;
	pivot: Point | null;
	pushrod: Point | null;
	lobe: number;
	reach: number;
};

export type Injector = { kind: "port" | "direct"; tip: Point; angleDeg: number };

export type PlugFrame = { tip: Point; turnDeg: number };

export type TurboLayout = "single" | "twin-scroll" | "parallel" | "sequential";

export type Turbo = { centre: Point; radius: number; layout: TurboLayout };

export type Circle = { cx: number; cy: number; r: number };

export type PistonFrame = {
	shape: PistonShape;
	bore: number;
	s: SectionLayout;
	clearance: number;
	valves: readonly [ValveFrame, ValveFrame];
	camRadius: number;
	maxLift: number;
	plugs: ReadonlyArray<PlugFrame>;
	injectors: ReadonlyArray<Injector>;
	turbo: Turbo | null;
	detail: Circle;
	boreDimX: number;
	view: View;
	own: View;
	across: ReadonlyArray<View>;
	acrossOutline: ReadonlyArray<ReadonlyArray<Point>>;
	still: Record<PistonSpot, Point>;
};

const STEM = 0.62;
const ROD_MARK = 0.85;
const SEAT_Y = 0.25;
const FINGER = 0.34;
const ROCKER_END = 0.03;
const ROCKER_T = 0.04;
const PUSHROD_CLEAR = 0.1;
const PUSHROD_W = 0.018;

const SIDE_PLUG_DEG = 70;

const plugsOf = (shape: PistonShape, headFrom: number): ReadonlyArray<PlugFrame> => {
	const b = shape.boreMm;
	if (shape.plugs === 1) {
		const aside = shape.injection === "direct" || shape.injection === "dual" ? b * 0.05 : 0;
		return [{ tip: [headFrom + b * 0.02, aside], turnDeg: 0 }];
	}
	return [-1, 1].map((side) =>
		shape.cooling === "air"
			? { tip: [headFrom + b * 0.02, side * b * 0.07], turnDeg: 0 }
			: { tip: [headFrom + b * 0.05, side * b * 0.47], turnDeg: -side * SIDE_PLUG_DEG },
	);
};

export const pistonFrame = (shape: PistonShape, lettering = 1): PistonFrame => {
	const b = shape.boreMm;
	const base = sectionLayout(b, shape.strokeMm, shape.rodMm, 0);
	const clearance = clearanceMm(shape.strokeMm, shape.compression);
	const headFrom = base.crownTravel.to + clearance;
	const s: SectionLayout = {
		...base,
		cylinder: { from: base.cylinder.from, to: headFrom },
		head: { from: headFrom, to: headFrom + b * 0.5 },
	};
	const camRadius = b * 0.1;
	const maxLift = b * 0.1;
	const rocker = shape.follower === "rocker";
	const single = shape.camsPerHead === 1;
	const tipX = headFrom + b * STEM;
	const valve = (key: "in" | "ex", side: 1 | -1, peak: number): ValveFrame => {
		const y = side * b * SEAT_Y;
		const seat = { key, side, peak, seatX: headFrom, y, tipX };
		if (shape.valvetrain === "pushrod") {
			const rodY = side * (b / 2 + s.finDepth + b * PUSHROD_CLEAR);
			const cam: Point = [s.caseHalf - camRadius, rodY];
			return {
				...seat,
				cam,
				pivot: [tipX, (y + rodY) / 2],
				pushrod: [cam[0] + camRadius, rodY],
				lobe: 1,
				reach: 1,
			};
		}
		const pivot: Point | null = rocker ? [tipX, y + side * b * FINGER] : null;
		if (single) {
			const reach = (SEAT_Y + FINGER - ROCKER_END) / FINGER;
			const cam: Point = [tipX + b * ROCKER_T + camRadius, 0];
			return { ...seat, cam, pivot, pushrod: null, lobe: reach, reach };
		}
		const cam: Point = rocker
			? [tipX + b * 0.05 + camRadius, y + (side * b * FINGER) / 2]
			: [tipX + b * 0.08 + camRadius, y];
		return { ...seat, cam, pivot, pushrod: null, lobe: rocker ? 0.5 : 1, reach: 1 };
	};
	const inlet = valve("in", -1, INTAKE_PEAK);
	const outlet = valve("ex", 1, EXHAUST_PEAK);
	const right = tipX + b * 0.13 + camRadius * 2 + maxLift;
	const boreDimX = right + b * 0.2;
	const grow = lettering - 1;
	const padY = b * 0.32 * grow;
	const rise = b / 2 + s.finDepth;
	const left = -s.caseHalf - b * 0.15;
	const camReach =
		inlet.pushrod === null
			? rocker
				? b * (SEAT_Y + FINGER) + b * 0.06
				: 0
			: Math.abs(inlet.pushrod[1]) + b * 0.06;
	const top = Math.max(rise + b * 0.2, camReach + b * 0.1) + padY;
	const bottom = Math.max(rise + b * 0.55, camReach + b * 0.1) + padY;
	const width = boreDimX + b * 0.8 + b * 0.65 * grow - left;
	const below = shape.turbo === undefined ? 0 : b * 0.3;
	const own: View = { x: left, y: -top, width, height: top + bottom + below };
	const direct = shape.injection === "direct" || shape.injection === "dual";
	const plugs = plugsOf(shape, headFrom);
	const injectors: Array<Injector> = [];
	if (shape.injection === "port" || shape.injection === "dual") {
		injectors.push({ kind: "port", tip: [headFrom + b * 0.24, -b * 0.47], angleDeg: 40 });
	}
	if (direct) {
		injectors.push({ kind: "direct", tip: [headFrom + b * 0.01, -b * 0.06], angleDeg: 0 });
	}
	const headH = b / 2 + s.finDepth * 0.7;
	const turbo: Turbo | null =
		shape.turbo === undefined
			? null
			: { centre: [headFrom + b * 0.62, headH + b * 0.3], radius: b * 0.17, layout: shape.turbo };
	const reach = tipX + b * 0.13 + camRadius * 2 + maxLift;
	const mirroredHeight = rise * 2 + b * (turbo === null ? 0.2 : 0.6);
	const acrossRect: View = {
		x: s.cylinder.from,
		y: rise + b * 0.1 - mirroredHeight,
		width: reach - s.cylinder.from,
		height: mirroredHeight,
	};
	const across = shape.banks.slice(1).map((bank) => turned(acrossRect, bank.axisDeg));
	const acrossOutline = shape.banks
		.slice(1)
		.map((bank) => [0, 1, 3, 2].map((k) => turn(corners(acrossRect)[k] ?? [0, 0], bank.axisDeg)));
	return {
		shape,
		bore: b,
		s,
		clearance,
		valves: [inlet, outlet],
		camRadius,
		maxLift,
		plugs,
		injectors,
		turbo,
		detail: { cx: headFrom + b * 0.08, cy: 0, r: b * 0.56 },
		boreDimX,
		view: across.reduce(union, own),
		own,
		across,
		acrossOutline,
		still: {
			case: [-s.caseHalf * 0.5, b * 0.9],
			crank: [0, s.crankRadius + b * 0.28],
			rod: [0, 0],
			piston: [0, 0],
			cylinder: [(s.cylinder.from + s.cylinder.to) / 2, -b / 2 - s.finDepth * 0.5],
			head: [(s.head.from + s.head.to) / 2, b * 0.5],
			cam: inlet.cam,
		},
	};
};

const corners = (v: View): ReadonlyArray<Point> => [
	[v.x, v.y],
	[v.x + v.width, v.y],
	[v.x, v.y + v.height],
	[v.x + v.width, v.y + v.height],
];

const turn = ([x, y]: Point, deg: number): Point => {
	const t = (deg * Math.PI) / 180;
	return [x * Math.cos(t) + y * Math.sin(t), -x * Math.sin(t) + y * Math.cos(t)];
};

const turned = (v: View, deg: number): View => {
	const pts = corners(v).map((p) => turn(p, deg));
	const xs = pts.map(([x]) => x);
	const ys = pts.map(([, y]) => y);
	const x = Math.min(...xs);
	const y = Math.min(...ys);
	return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};

const union = (a: View, b: View): View => {
	const x = Math.min(a.x, b.x);
	const y = Math.min(a.y, b.y);
	return {
		x,
		y,
		width: Math.max(a.x + a.width, b.x + b.width) - x,
		height: Math.max(a.y + a.height, b.y + b.height) - y,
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
	fromTdcMm: number;
	volumeCc: number;
	moving: { rod: Point; piston: Point };
};

export const pistonPose = (f: PistonFrame, deg: number, mirrored = false): PistonPose => {
	const { boreMm, strokeMm, rodMm } = f.shape;
	const crank = mirrored ? -deg : deg;
	const turn = (mirrored ? 1 : -1) * camSense(f.shape.camDrive);
	const s = sectionLayout(boreMm, strokeMm, rodMm, (crank * Math.PI) / 180);
	const [inlet, exhaust] = f.valves;
	const fromTdcMm = s.crownTravel.to - s.crownX;
	const area = (Math.PI * boreMm * boreMm) / 4;
	return {
		stroke: strokeAt(deg, PISTON_CYCLE_DEG),
		crankDeg: ((crank % 360) + 360) % 360,
		pinX: s.pinX,
		crownX: s.crownX,
		crankPin: [s.crankPin.x, s.crankPin.y],
		lift: {
			in: valveLift(deg, inlet.peak) * f.maxLift,
			ex: valveLift(deg, exhaust.peak) * f.maxLift,
		},
		camDeg: {
			in: (turn * (deg - inlet.peak)) / 2,
			ex: (turn * (deg - exhaust.peak)) / 2,
		},
		fromTdcMm,
		volumeCc: (area * (fromTdcMm + f.clearance)) / 1000,
		moving: {
			rod: [s.crankPin.x + (s.pinX - s.crankPin.x) * ROD_MARK, s.crankPin.y * (1 - ROD_MARK)],
			piston: [s.crownX - s.piston.length * 0.5, -boreMm * 0.3],
		},
	};
};

export const camOutline = (f: PistonFrame, v: ValveFrame, lobeScale = 1): string => {
	const pts: Array<string> = [];
	for (let a = -180; a < 180; a += 5) {
		const lobe = Math.abs(a) < 60 ? Math.cos((Math.PI * a) / 120) ** 2 : 0;
		const r = f.camRadius + f.maxLift * v.lobe * lobe * lobeScale;
		const t = (a * Math.PI) / 180;
		pts.push(`${pts.length === 0 ? "M" : "L"}${r * Math.cos(t)} ${r * Math.sin(t)}`);
	}
	return `${pts.join("")}Z`;
};

export const bankPose = (f: PistonFrame, bank: SectionBank, i: number, deg: number): PistonPose =>
	pistonPose(f, deg - bank.offsetDeg, i > 0);

export const bankTransform = (bank: SectionBank, i: number): string | undefined =>
	i === 0 ? undefined : `rotate(${-bank.axisDeg}) scale(1 -1)`;

export const bankPin = (bank: SectionBank): number =>
	(((bank.axisDeg - bank.offsetDeg) % 360) + 360) % 360;

const IMPELLER_TURNS_PER_CRANK_TURN = 3;

export const impellerTransform = (turbo: Turbo, shaftDeg: number): string =>
	`translate(${turbo.centre[0]} ${turbo.centre[1]}) rotate(${-shaftDeg * IMPELLER_TURNS_PER_CRANK_TURN})`;

export const voluteOutline = (radius: number): string => {
	const pts: Array<string> = [];
	for (let a = 0; a <= 330; a += 15) {
		const t = ((a - 90) * Math.PI) / 180;
		const r = radius * (0.72 + (0.28 * a) / 330);
		pts.push(`${pts.length === 0 ? "M" : "L"}${r * Math.cos(t)} ${r * Math.sin(t)}`);
	}
	return `${pts.join("")}L${radius * 0.45} ${-radius * 1.05}L${-radius * 0.1} ${-radius * 1.05}L0 ${-radius * 0.72}Z`;
};

export const valveTransform = (lift: number): string => `translate(${-lift} 0)`;

export const camTransform = (v: ValveFrame, camDeg: number): string =>
	`translate(${v.cam[0]} ${v.cam[1]}) rotate(${(v.pushrod === null ? 180 : 0) + camDeg})`;

export const followerPath = (f: PistonFrame, v: ValveFrame, lift: number): string => {
	const x = v.tipX - lift;
	if (v.pushrod !== null) {
		const [foot, rodY] = v.pushrod;
		const t = f.bore * ROCKER_T;
		const w = f.bore * PUSHROD_W;
		const up = v.tipX + lift;
		return `M${x} ${v.y}L${up} ${rodY}L${up + t} ${rodY}L${x + t} ${v.y}ZM${foot + lift} ${rodY - w}H${up}V${rodY + w}H${foot + lift}Z`;
	}
	if (v.pivot === null) {
		const w = f.bore * 0.1;
		return `M${x} ${v.y - w}H${x + f.bore * 0.08}V${v.y + w}H${x}Z`;
	}
	const [px, py] = v.pivot;
	const t = f.bore * ROCKER_T;
	const ex = px - lift * v.reach;
	const ey = py + (v.y - py) * v.reach;
	return `M${px} ${py}L${ex} ${ey}L${ex + t} ${ey}L${px + t} ${py}Z`;
};

export const rodPath = (bore: number, [px, py]: Point, pinX: number): string =>
	`M${px} ${py - bore * 0.12}L${pinX} ${-bore * 0.07}V${bore * 0.07}L${px} ${py + bore * 0.12}Z`;

export type RotorFrame = {
	shape: RotaryShape;
	radius: number;
	eccentricity: number;
	ports: { in: Point; ex: readonly [Point, Point] };
	plugs: readonly [Point, Point];
	spark: Point;
	exhaustOut: readonly [Point, Point];
	turbo: Turbo | null;
	view: View;
	still: Record<RotorSpot, Point>;
	recessCc: number;
};

const WALL = 1.28;

const flip = ([x, y]: Point): Point => [x, -y];

const onHousing = (radiusMm: number, eccentricityMm: number, deg: number, out: number): Point =>
	flip(housingPoint({ radiusMm: radiusMm * out, eccentricityMm }, (deg * Math.PI) / 180));

export const rotorFrame = (shape: RotaryShape): RotorFrame => {
	const { radiusMm, eccentricityMm } = shape;
	const reach = (radiusMm * WALL + eccentricityMm) * 1.12;
	const frame: RotorFrame = {
		shape,
		radius: radiusMm,
		eccentricity: eccentricityMm,
		ports: {
			in: onHousing(radiusMm, eccentricityMm, 122, 0.8),
			ex: [onHousing(radiusMm, eccentricityMm, 52, 1), onHousing(radiusMm, eccentricityMm, 64, 1)],
		},
		plugs: [
			onHousing(radiusMm, eccentricityMm, 255, 1),
			onHousing(radiusMm, eccentricityMm, 285, 1),
		],
		spark: onHousing(radiusMm, eccentricityMm, 270, 0.97),
		exhaustOut: [
			onHousing(radiusMm * WALL, eccentricityMm, 52, 1),
			onHousing(radiusMm * WALL, eccentricityMm, 64, 1),
		],
		turbo:
			shape.turbo === undefined
				? null
				: {
						centre: [radiusMm * 1.1, -radiusMm * 1.45],
						radius: radiusMm * 0.2,
						layout: shape.turbo,
					},
		view: {
			x: -reach,
			y: -reach - radiusMm * 0.35,
			width: reach * 2,
			height: reach * 2 + radiusMm * 0.7,
		},
		still: {
			housing: onHousing(radiusMm * 1.14, eccentricityMm, 90, 1),
			rotor: [0, 0],
			shaft: [0, radiusMm * 0.12],
		},
		recessCc: 0,
	};
	const sweptCc = (3 * Math.sqrt(3) * eccentricityMm * radiusMm * shape.widthMm) / 1000;
	const tightest = rotorPoseAt(frame, 0).volumeCc;
	return { ...frame, recessCc: sweptCc / (shape.compression - 1) - tightest };
};

export type RotorPoseView = {
	stroke: number;
	shaftDeg: number;
	centre: Point;
	turnDeg: number;
	chamber: string;
	volumeCc: number;
	moving: { rotor: Point };
};

const area = (pts: ReadonlyArray<Point>): number => {
	let sum = 0;
	pts.forEach(([x1, y1], i) => {
		const [x2, y2] = pts[(i + 1) % pts.length] ?? [x1, y1];
		sum += x1 * y2 - x2 * y1;
	});
	return Math.abs(sum) / 2;
};

export const rotorPoseAt = (f: RotorFrame, deg: number): RotorPoseView => {
	const shaftDeg = rotorShaftDeg(deg);
	const rotor = { radiusMm: f.radius, eccentricityMm: f.eccentricity };
	const pose = rotorPose(rotor, shaftDeg);
	const centre = flip(pose.centre);
	const a = flip(pose.apexes[0]);
	const b = flip(pose.apexes[1]);
	const from = (shaftDeg * Math.PI) / 540;
	const steps = 36;
	const arc = Array.from({ length: steps + 1 }, (_, k) =>
		flip(housingPoint(rotor, from + ((2 * Math.PI) / 3) * (k / steps))),
	);
	const q = flankControl(a, b, centre, f.radius);
	const chamber = `${arc.map(([x, y], k) => `${k === 0 ? "M" : "L"}${x} ${y}`).join("")}Q${q[0]} ${q[1]} ${a[0]} ${a[1]}Z`;
	const bulge = (2 / 3) * area([a, q, b]);
	return {
		stroke: strokeAt(deg, ROTOR_CYCLE_DEG),
		shaftDeg: ((shaftDeg % 360) + 360) % 360,
		centre,
		turnDeg: pose.turnDeg,
		chamber,
		volumeCc: ((area(arc) - bulge) * f.shape.widthMm) / 1000 + f.recessCc,
		moving: {
			rotor: [(centre[0] + a[0]) / 2 + f.radius * 0.1, (centre[1] + a[1]) / 2 + f.radius * 0.18],
		},
	};
};

export type ChartSegment = { stroke: number; from: number; to: number };
export type ChartRow = { label: string; segments: ReadonlyArray<ChartSegment>; fireAt: number };

const FACES = ["A", "B", "C"] as const;

export const chartRows = (shape: CycleShape): ReadonlyArray<ChartRow> => {
	const cycle = cycleOf(shape);
	const rows =
		shape.kind === "piston"
			? shape.firingOrder
					.map((cylinder, slot) => ({ label: String(cylinder), slot, order: cylinder }))
					.toSorted((a, b) => a.order - b.order)
			: Array.from({ length: shape.rotors * FACES.length }, (_, slot) => ({
					label: `${(slot % shape.rotors) + 1}${FACES[Math.floor(slot / shape.rotors)] ?? ""}`,
					slot,
					order: (slot % shape.rotors) * FACES.length + Math.floor(slot / shape.rotors),
				})).toSorted((a, b) => a.order - b.order);
	const slots = rows.length;
	const quarter = cycle / 4;
	return rows.map(({ label, slot }) => {
		const start = (slot * cycle) / slots;
		const segments = [0, 1, 2, 3].flatMap((stroke) => {
			const from = (start + stroke * quarter) % cycle;
			const to = from + quarter;
			return to <= cycle
				? [{ stroke, from, to }]
				: [
						{ stroke, from, to: cycle },
						{ stroke, from: 0, to: to - cycle },
					];
		});
		return { label, segments, fireAt: (start + 2 * quarter) % cycle };
	});
};

export type ReadoutKey = "angle" | "stroke" | "travel" | "volume";

const FIGURE_SPACE = " ";

export type ReadoutWords = {
	strokes: ReadonlyArray<string>;
	turnOf: (deg: number) => string;
};

const ENGLISH_WORDS: ReadoutWords = { strokes: STROKES, turnOf: (deg) => `${deg}° of 360°` };

export const readoutAt = (
	shape: CycleShape,
	deg: number,
	words: ReadoutWords = ENGLISH_WORDS,
): Record<ReadoutKey, string> => {
	const cycle = cycleOf(shape);
	const turned = String(Math.round(((deg % cycle) + cycle) % cycle)).padStart(
		String(cycle).length,
		FIGURE_SPACE,
	);
	const angle = `${turned}° / ${cycle}°`;
	if (shape.kind === "piston") {
		const p = pistonPose(pistonFrame(shape), deg);
		return {
			angle,
			stroke: words.strokes[p.stroke] ?? "",
			travel: `${p.fromTdcMm.toFixed(1)} mm`,
			volume: `${Math.round(p.volumeCc)} cc`,
		};
	}
	const r = rotorPoseAt(rotorFrame(shape), deg);
	return {
		angle,
		stroke: words.strokes[r.stroke] ?? "",
		travel: words.turnOf(Math.round(((r.turnDeg % 360) + 360) % 360)),
		volume: `${Math.round(r.volumeCc)} cc`,
	};
};

export const INDICATOR_STEP = 2;
export const INDICATOR_BOX = { left: 18, right: 112, top: 8, bottom: 84 } as const;

const volumeOf = (shape: CycleShape): ((deg: number) => number) => {
	if (shape.kind === "piston") {
		const f = pistonFrame(shape);
		return (deg) => pistonPose(f, deg).volumeCc;
	}
	const f = rotorFrame(shape);
	return (deg) => rotorPoseAt(f, deg).volumeCc;
};

export const indicatorTable = (shape: CycleShape): ReadonlyArray<Point> => {
	const cycle = cycleOf(shape);
	const volumeAt = volumeOf(shape);
	const samples = Array.from({ length: cycle / INDICATOR_STEP + 1 }, (_, i) => {
		const deg = i * INDICATOR_STEP;
		return { stroke: strokeAt(Math.min(deg, cycle - 1e-9), cycle), volume: volumeAt(deg) };
	});
	const volumes = samples.map((x) => x.volume);
	const tightest = Math.min(...volumes);
	const fullest = Math.max(...volumes);
	const peak = Math.log(FIRING_PRESSURE_RISE * (fullest / tightest) ** GAMMA);
	const span = Math.log(fullest / tightest);
	const { left, right, top, bottom } = INDICATOR_BOX;
	return samples.map(({ stroke, volume }): Point => [
		left + ((right - left) * Math.log(volume / tightest)) / span,
		bottom - ((bottom - top) * Math.log(idealPressure({ stroke, volume, fullest }))) / peak,
	]);
};

export const tracePath = (points: ReadonlyArray<Point>, deg: number): string => {
	const upTo = Math.max(0, Math.min(points.length - 1, Math.floor(deg / INDICATOR_STEP)));
	return points
		.slice(0, upTo + 1)
		.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`)
		.join("");
};
