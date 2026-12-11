import type { Point } from "../../lib/rotary";

export const FLANK_BULGE = 0.1;

export const flankControl = (a: Point, b: Point, centre: Point, radiusMm: number): Point => {
	const [cx, cy] = centre;
	const mx = (a[0] + b[0]) / 2;
	const my = (a[1] + b[1]) / 2;
	const k = 1 + (2 * FLANK_BULGE * radiusMm) / Math.hypot(mx - cx, my - cy);
	return [cx + (mx - cx) * k, cy + (my - cy) * k];
};
