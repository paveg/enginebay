import { EXHAUST_PEAK_DEG, INTAKE_PEAK_DEG } from "./valves";

export const STROKES = ["Intake", "Compression", "Power", "Exhaust"] as const;
export type Stroke = (typeof STROKES)[number];

export const PISTON_CYCLE_DEG = 720;
export const ROTOR_CYCLE_DEG = 1080;
export const ROTOR_START_DEG = 90;

export const INTAKE_PEAK = INTAKE_PEAK_DEG - 360;
export const EXHAUST_PEAK = EXHAUST_PEAK_DEG + 360;
export const VALVE_OPEN_DEG = 240;

const wrap = (a: number, m: number) => ((a % m) + m) % m;

export const strokeAt = (deg: number, cycleDeg: number): number =>
	Math.floor((wrap(deg, cycleDeg) * STROKES.length) / cycleDeg);

export const strokeStart = (stroke: number, cycleDeg: number): number =>
	(stroke * cycleDeg) / STROKES.length;

export const valveLift = (deg: number, peakDeg: number): number => {
	const off = wrap(deg - peakDeg, PISTON_CYCLE_DEG);
	const apart = Math.min(off, PISTON_CYCLE_DEG - off);
	return Math.max(0, Math.cos((Math.PI * apart) / VALVE_OPEN_DEG)) ** 2;
};

export const rotorShaftDeg = (cycleDeg: number): number => ROTOR_START_DEG + cycleDeg;

export const clearanceMm = (strokeMm: number, compression: number): number =>
	strokeMm / (compression - 1);

export const slotStroke = (deg: number, slot: number, slots: number, cycleDeg: number): number =>
	strokeAt(deg - (slot * cycleDeg) / slots, cycleDeg);
