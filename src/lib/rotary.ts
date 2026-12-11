export type Point = readonly [number, number];

export type Rotor = { radiusMm: number; eccentricityMm: number };

const TAU = Math.PI * 2;

export const housingPoint = ({ radiusMm, eccentricityMm }: Rotor, t: number): Point => [
	eccentricityMm * Math.cos(3 * t) + radiusMm * Math.cos(t),
	eccentricityMm * Math.sin(3 * t) + radiusMm * Math.sin(t),
];

export const housing = (rotor: Rotor, points: number): ReadonlyArray<Point> =>
	Array.from({ length: points }, (_, i) => housingPoint(rotor, (i * TAU) / points));

export type RotorPose = { centre: Point; turnDeg: number; apexes: readonly [Point, Point, Point] };

export const rotorPose = (rotor: Rotor, shaftDeg: number): RotorPose => {
	const s = (shaftDeg * Math.PI) / 180;
	const centre: Point = [rotor.eccentricityMm * Math.cos(s), rotor.eccentricityMm * Math.sin(s)];
	const apex = (i: number): Point => {
		const a = s / 3 + (i * TAU) / 3;
		return [centre[0] + rotor.radiusMm * Math.cos(a), centre[1] + rotor.radiusMm * Math.sin(a)];
	};
	return { centre, turnDeg: shaftDeg / 3, apexes: [apex(0), apex(1), apex(2)] };
};

export const rotorPhases = (rotors: number): ReadonlyArray<number> =>
	Array.from({ length: rotors }, (_, i) => (i * 360) / rotors);

export const chamberCc = ({ radiusMm, eccentricityMm }: Rotor, widthMm: number): number =>
	Math.floor((3 * Math.sqrt(3) * radiusMm * eccentricityMm * widthMm) / 1000);

export const rotaryDisplacementCc = (rotors: number, rotor: Rotor, widthMm: number): number =>
	rotors * chamberCc(rotor, widthMm);
