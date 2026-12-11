export const displacementCc = (cylinders: number, boreMm: number, strokeMm: number): number =>
	Math.round((cylinders * Math.PI * boreMm ** 2 * strokeMm) / 4000);

export const isFiringOrder = (order: ReadonlyArray<number>, cylinders: number): boolean =>
	order.length === cylinders &&
	new Set(order).size === cylinders &&
	order.every((n) => Number.isInteger(n) && n >= 1 && n <= cylinders);

export const formatMm = (mm: number): string => mm.toFixed(1);

export const yearRange = (years: { from: number; to?: number }): string =>
	`${years.from}–${years.to ?? "present"}`;
