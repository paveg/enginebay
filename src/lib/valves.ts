import type { Bank } from "./cylinders";

export const INTAKE_PEAK_DEG = 470;
export const EXHAUST_PEAK_DEG = 250;

export const camAngle = (crankDeg: number) => (crankDeg * Math.PI) / 360;

export const lobeAngle = (fireAtDeg: number, bank: Bank, peakDeg: number) =>
	(-bank * Math.PI) / 2 - camAngle(fireAtDeg + peakDeg);
