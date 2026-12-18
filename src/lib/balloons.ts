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

type Anchored = { a: Point; i: number };

const spread = (members: ReadonlyArray<Anchored>, from: number, to: number, apart: number) => {
	let left = -Infinity;
	const lefts = members.map((m) => {
		left = Math.max(m.a[0], from, left + apart);
		return { m, x: left };
	});
	let right = to + apart;
	return lefts.toReversed().map(({ m, x }) => {
		right = Math.min(x, right - apart);
		return { m, x: right };
	});
};

export const placeInGutters = (anchors: ReadonlyArray<Point>, f: Field): Array<Point | null> => {
	const apart = 2 * f.radius + f.gap;
	const perRow = Math.floor((f.width - 2 * f.margin) / apart) + 1;
	const byHeight = anchors.map((a, i): Anchored => ({ a, i })).toSorted((p, q) => p.a[1] - q.a[1]);
	const half = Math.ceil(anchors.length / 2);
	const spots: Array<Point | null> = anchors.map(() => null);
	for (const [top, side] of [
		[true, byHeight.slice(0, half)],
		[false, byHeight.slice(half)],
	] as const) {
		const rows = Math.ceil(side.length / perRow);
		const inX = rows > 2 ? [] : side.toSorted((p, q) => p.a[0] - q.a[0]);
		for (let row = 0; row < rows; row++) {
			const members = inX.filter((_, k) => k % rows === row);
			const depth = f.margin + (rows - 1 - row) * apart;
			for (const { m, x } of spread(members, f.margin, f.width - f.margin, apart)) {
				spots[m.i] = [x, top ? depth : f.height - depth];
			}
		}
	}
	return spots;
};
