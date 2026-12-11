export type Span = { from: number; to: number };

export type SectionLayout = {
	crankRadius: number;
	caseHalf: number;
	cylinder: Span;
	head: Span;
	camX: number;
	finDepth: number;
	piston: { length: number; pinOffset: number };
	pinX: number;
	crownX: number;
	crownTravel: Span;
	crankPin: { x: number; y: number };
	boreDim: { x: number; y: Span };
	strokeDim: { y: number; x: Span };
	view: { x: number; y: number; width: number; height: number };
};

const pinDistance = (radius: number, rod: number, angle: number): number =>
	radius * Math.cos(angle) + Math.sqrt(rod ** 2 - (radius * Math.sin(angle)) ** 2);

export const sectionLayout = (
	boreMm: number,
	strokeMm: number,
	rodMm: number,
	angle: number,
): SectionLayout => {
	const crankRadius = strokeMm / 2;
	const pinOffset = boreMm * 0.32;
	const length = boreMm * 0.62;
	const tdcCrown = crankRadius + rodMm + pinOffset;
	const bdcCrown = rodMm - crankRadius + pinOffset;
	const caseHalf = crankRadius + boreMm * 0.42;
	const cylinder = { from: caseHalf, to: tdcCrown + boreMm * 0.04 };
	const head = { from: cylinder.to, to: cylinder.to + boreMm * 0.5 };
	const camX = head.to + boreMm * 0.2;
	const finDepth = boreMm * 0.22;
	const pinX = pinDistance(crankRadius, rodMm, angle);
	const reach = camX + boreMm * 1.15;
	const rise = boreMm / 2 + finDepth;
	return {
		crankRadius,
		caseHalf,
		cylinder,
		head,
		camX,
		finDepth,
		piston: { length, pinOffset },
		pinX,
		crownX: pinX + pinOffset,
		crownTravel: { from: bdcCrown, to: tdcCrown },
		crankPin: { x: crankRadius * Math.cos(angle), y: -crankRadius * Math.sin(angle) },
		boreDim: { x: camX + boreMm * 0.45, y: { from: -boreMm / 2, to: boreMm / 2 } },
		strokeDim: { y: rise + boreMm * 0.3, x: { from: bdcCrown, to: tdcCrown } },
		view: {
			x: -reach,
			y: -rise - boreMm * 0.2,
			width: reach * 2,
			height: (rise + boreMm * 0.55) * 2,
		},
	};
};
