export type Bank = 1 | -1;

export type CylinderPlace = {
	n: number;
	bank: Bank;
	alongMm: number;
	phaseDeg: number;
	fireAtDeg: number;
};

export type Numbering = "halves" | "alternate";

export type Crank = { strokeMm: number; rodMm: number };

export const PITCH_PER_BORE = 1.22;
export const BANK_OFFSET_PER_PITCH = 1 / 3;

const mod = (a: number, m: number) => ((a % m) + m) % m;

const OPPOSITE_DEG = 180;

export const flatLayout = (
	cylinders: number,
	firingOrder: ReadonlyArray<number>,
	boreMm: number,
	numbering: Numbering = "halves",
): ReadonlyArray<CylinderPlace> => {
	const perBank = cylinders / 2;
	const pitch = boreMm * PITCH_PER_BORE;
	const offset = pitch * BANK_OFFSET_PER_PITCH;
	return Array.from({ length: cylinders }, (_, i) => {
		const n = i + 1;
		const alternate = numbering === "alternate";
		const first = alternate ? i % 2 === 0 : i < perBank;
		const bank: Bank = first ? 1 : -1;
		const slot = alternate ? Math.floor(i / 2) : i % perBank;
		const fireAtDeg = (firingOrder.indexOf(n) * 720) / cylinders;
		return {
			n,
			bank,
			alongMm: (slot - (perBank - 1) / 2) * pitch - (bank * offset) / 2,
			phaseDeg: (fireAtDeg + (bank === 1 ? 0 : OPPOSITE_DEG)) % 360,
			fireAtDeg,
		};
	});
};

export type PistonPose = { pinRadialMm: number; pinLateralMm: number; reachMm: number };

export const pistonPose = (place: CylinderPlace, crank: Crank, crankDeg: number): PistonPose => {
	const r = crank.strokeMm / 2;
	const a = ((place.phaseDeg - crankDeg) * Math.PI) / 180;
	const pinLateralMm = r * Math.sin(a);
	const pinRadialMm = r * Math.cos(a);
	const toward = place.bank * pinRadialMm;
	return {
		pinRadialMm,
		pinLateralMm,
		reachMm: toward + Math.sqrt(crank.rodMm ** 2 - pinLateralMm ** 2),
	};
};

export const sinceFiring = (place: CylinderPlace, crankDeg: number): number =>
	mod(crankDeg - place.fireAtDeg, 720);

export const inlineLayout = (
	cylinders: number,
	firingOrder: ReadonlyArray<number>,
	boreMm: number,
): ReadonlyArray<CylinderPlace> => {
	const pitch = boreMm * PITCH_PER_BORE;
	return Array.from({ length: cylinders }, (_, i) => {
		const fireAtDeg = (firingOrder.indexOf(i + 1) * 720) / cylinders;
		return {
			n: i + 1,
			bank: 1,
			alongMm: (i - (cylinders - 1) / 2) * pitch,
			phaseDeg: fireAtDeg % 360,
			fireAtDeg,
		};
	});
};
