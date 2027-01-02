import { crankTurn } from "./cylinders";
import type { Bank } from "./cylinders";

export const INTAKE_PEAK_DEG = 470;
export const EXHAUST_PEAK_DEG = 250;

export type CamDrive = "crank" | "intermediate" | "shaft";

export const camSense = (drive: CamDrive): 1 | -1 => (drive === "intermediate" ? -1 : 1);

export const camAngle = (crankDeg: number, drive: CamDrive) =>
	crankTurn((camSense(drive) * crankDeg) / 2);

export const lobeAngle = (fireAtDeg: number, bank: Bank, peakDeg: number, drive: CamDrive) =>
	(-bank * Math.PI) / 2 - camAngle(fireAtDeg + peakDeg, drive);
