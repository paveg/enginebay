export type Point = readonly [number, number];

export type Field = {
	width: number;
	height: number;
	radius: number;
	margin: number;
	reach: number;
	gap: number;
	rings: number;
};

export const RING_STEP = 1.2;
export const HIT_RADIUS = 22;
export const TURNS = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, Math.PI] as const;

const fits = ([x, y]: Point, f: Field) =>
	x >= f.margin && x <= f.width - f.margin && y >= f.margin && y <= f.height - f.margin;

const outward = ([x, y]: Point, f: Field): Point => {
	const dx = x - f.width / 2;
	const dy = y - f.height / 2;
	const length = Math.hypot(dx, dy);
	return length === 0 ? [0, -1] : [dx / length, dy / length];
};

export const placeBalloons = (anchors: ReadonlyArray<Point>, f: Field): Array<Point | null> => {
	const apart = 2 * f.radius + f.gap;
	const placed: Array<Point> = [];
	const free = ([x, y]: Point) => placed.every(([px, py]) => Math.hypot(px - x, py - y) >= apart);
	return anchors.map((anchor) => {
		const [ux, uy] = outward(anchor, f);
		for (let ring = 0; ring < f.rings; ring++) {
			const d = f.reach + ring * apart * RING_STEP;
			for (const t of TURNS) {
				const c = Math.cos(t);
				const s = Math.sin(t);
				const spot: Point = [anchor[0] + d * (ux * c - uy * s), anchor[1] + d * (ux * s + uy * c)];
				if (fits(spot, f) && free(spot)) {
					placed.push(spot);
					return spot;
				}
			}
		}
		return null;
	});
};
