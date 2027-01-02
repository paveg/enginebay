export type Bank = 1 | -1;

export type CylinderPlace = {
	n: number;
	bank: Bank;
	alongMm: number;
	phaseDeg: number;
	fireAtDeg: number;
	tiltDeg: number;
};

export type Numbering = "halves" | "alternate";

export type Rods = "side-by-side" | "fork-blade";

export type Crank = { strokeMm: number; rodMm: number };

export const PITCH_PER_BORE = 1.22;
const BANK_OFFSET_PER_PITCH = 1 / 3;

const mod = (a: number, m: number) => ((a % m) + m) % m;

const OPPOSITE_DEG = 180;

const V_OFFSET_PER_PITCH: Readonly<Record<Rods, number>> = { "side-by-side": 0.2, "fork-blade": 0 };

type Paired = {
	offsetPerPitch: number;
	firstBank: Bank;
	tiltDeg: (bank: Bank) => number;
};

const paired =
	({ offsetPerPitch, firstBank, tiltDeg }: Paired) =>
	(
		cylinders: number,
		firingOrder: ReadonlyArray<number>,
		boreMm: number,
		numbering: Numbering,
	): ReadonlyArray<CylinderPlace> => {
		const perBank = cylinders / 2;
		const pitch = boreMm * PITCH_PER_BORE;
		const offset = pitch * offsetPerPitch;
		return Array.from({ length: cylinders }, (_, i) => {
			const n = i + 1;
			const alternate = numbering === "alternate";
			const first = alternate ? i % 2 === 0 : i < perBank;
			const bank: Bank = first ? firstBank : firstBank === 1 ? -1 : 1;
			const slot = alternate ? Math.floor(i / 2) : i % perBank;
			const fireAtDeg = (firingOrder.indexOf(n) * 720) / cylinders;
			return {
				n,
				bank,
				alongMm: (slot - (perBank - 1) / 2) * pitch - (bank * offset) / 2,
				phaseDeg: (fireAtDeg + (bank === 1 ? 0 : OPPOSITE_DEG)) % 360,
				fireAtDeg,
				tiltDeg: tiltDeg(bank),
			};
		});
	};

const flat = paired({ offsetPerPitch: BANK_OFFSET_PER_PITCH, firstBank: 1, tiltDeg: () => 0 });

export const flatLayout = (
	cylinders: number,
	firingOrder: ReadonlyArray<number>,
	boreMm: number,
	numbering: Numbering = "halves",
): ReadonlyArray<CylinderPlace> => flat(cylinders, firingOrder, boreMm, numbering);

export const vLayout = (
	cylinders: number,
	firingOrder: ReadonlyArray<number>,
	boreMm: number,
	numbering: Numbering,
	bankAngleDeg: number,
	rods: Rods = "side-by-side",
): ReadonlyArray<CylinderPlace> =>
	paired({
		offsetPerPitch: V_OFFSET_PER_PITCH[rods],
		firstBank: -1,
		tiltDeg: (bank) => -bank * (90 + bankAngleDeg / 2),
	})(cylinders, firingOrder, boreMm, numbering);

export const crankTurn = (crankDeg: number): number => (-crankDeg * Math.PI) / 180;

export const pinDeg = (place: CylinderPlace): number => mod(-place.phaseDeg - place.tiltDeg, 360);

export const axisDeg = (place: CylinderPlace): number =>
	mod((place.bank === 1 ? 0 : OPPOSITE_DEG) - place.tiltDeg, 360);

export type PistonPose = { pinRadialMm: number; pinLateralMm: number; reachMm: number };

export const pistonPose = (place: CylinderPlace, crank: Crank, crankDeg: number): PistonPose => {
	const r = crank.strokeMm / 2;
	const a = ((crankDeg - place.phaseDeg) * Math.PI) / 180;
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
			tiltDeg: 0,
		};
	});
};

const RADIAL_ROW_GAP_PER_BORE = 1.55;

export const radialLayout = (
	cylinders: number,
	rows: number,
	firingOrder: ReadonlyArray<number>,
	boreMm: number,
): ReadonlyArray<CylinderPlace> =>
	Array.from({ length: cylinders }, (_, i) => {
		const row = i % rows;
		const angle = (i * 360) / cylinders;
		return {
			n: i + 1,
			bank: 1,
			alongMm: ((rows - 1) / 2 - row) * boreMm * RADIAL_ROW_GAP_PER_BORE,
			phaseDeg: mod(angle - row * OPPOSITE_DEG, 360),
			fireAtDeg: (firingOrder.indexOf(i + 1) * 720) / cylinders,
			tiltDeg: mod(-angle, 360),
		};
	});

export const firesAtTopDeadCentre = (places: ReadonlyArray<CylinderPlace>): boolean =>
	places.every((p) => Math.abs(mod(p.fireAtDeg - p.phaseDeg + 180, 360) - 180) < 1e-6);

export type CylinderSpec = {
	layout: "flat" | "inline" | "v" | "radial";
	cylinders: number;
	firingOrder: ReadonlyArray<number>;
	boreMm: number;
	numbering: Numbering;
	bankAngleDeg?: number | undefined;
	rows?: number | undefined;
	rods?: Rods | undefined;
};

export const cylinderPlaces = (spec: CylinderSpec): ReadonlyArray<CylinderPlace> => {
	if (spec.layout === "radial") {
		return radialLayout(spec.cylinders, spec.rows ?? 1, spec.firingOrder, spec.boreMm);
	}
	if (spec.layout === "inline") {
		return inlineLayout(spec.cylinders, spec.firingOrder, spec.boreMm);
	}
	if (spec.layout === "v") {
		return vLayout(
			spec.cylinders,
			spec.firingOrder,
			spec.boreMm,
			spec.numbering,
			spec.bankAngleDeg ?? 90,
			spec.rods,
		);
	}
	return flatLayout(spec.cylinders, spec.firingOrder, spec.boreMm, spec.numbering);
};

export type SectionBank = { n: number; axisDeg: number; offsetDeg: number };

export const sectionBanks = (places: ReadonlyArray<CylinderPlace>): ReadonlyArray<SectionBank> =>
	places
		.filter((p) => p.n === 1)
		.flatMap((first) => [
			{ n: 1, axisDeg: 0, offsetDeg: 0 },
			...places
				.filter((p) => p.bank !== first.bank)
				.slice(0, 1)
				.map((partner) => ({
					n: partner.n,
					axisDeg: mod(axisDeg(partner) - axisDeg(first), 360),
					offsetDeg: mod(partner.fireAtDeg - first.fireAtDeg, 720),
				})),
		]);

export const opposed = (banks: ReadonlyArray<SectionBank>): boolean =>
	banks.some((b) => b.axisDeg === 180);

export const sharesPin = (across: SectionBank): boolean =>
	mod(across.offsetDeg - across.axisDeg, 360) === 0;

export const pairing = (across: SectionBank): string => {
	if (across.axisDeg === 180) {
		return "opposed across the crank";
	}
	const pin = sharesPin(across) ? "one crank pin" : "split crank pins";
	return `${across.axisDeg}° apart on ${pin}`;
};
