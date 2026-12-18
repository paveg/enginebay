export const displacementCc = (cylinders: number, boreMm: number, strokeMm: number): number =>
	Math.round((cylinders * Math.PI * boreMm ** 2 * strokeMm) / 4000);

export type Swept = { cylinders: number; boreMm: number; strokeMm: number; publishedCc?: number };

export const sweptCc = (e: Swept): number =>
	e.publishedCc ?? displacementCc(e.cylinders, e.boreMm, e.strokeMm);

export const isFiringOrder = (order: ReadonlyArray<number>, cylinders: number): boolean =>
	order.length === cylinders &&
	new Set(order).size === cylinders &&
	order.every((n) => Number.isInteger(n) && n >= 1 && n <= cylinders);

export const formatMm = (mm: number): string => mm.toFixed(1);

export const yearRange = (years: { from: number; to?: number }, present = "present"): string =>
	`${years.from}–${years.to ?? present}`;

export const formatRatio = (ratio: number): string => `${ratio.toFixed(1)} : 1`;

export type LayoutOf =
	| { layout: "flat" | "inline" | "v"; cylinders: number }
	| { layout: "radial"; cylinders: number; rows: number }
	| { layout: "rotary"; rotors: number };

export const layoutLabel = (e: LayoutOf): string => {
	switch (e.layout) {
		case "flat":
			return `Flat ${e.cylinders}`;
		case "inline":
			return `Inline ${e.cylinders}`;
		case "v":
			return `V${e.cylinders}`;
		case "radial":
			return `${e.rows === 2 ? "Two-row radial" : "Radial"} ${e.cylinders}`;
		case "rotary":
			return `${e.rotors}-rotor`;
	}
};

const SMALL = [
	"Zero",
	"One",
	"Two",
	"Three",
	"Four",
	"Five",
	"Six",
	"Seven",
	"Eight",
	"Nine",
	"Ten",
	"Eleven",
	"Twelve",
	"Thirteen",
	"Fourteen",
	"Fifteen",
	"Sixteen",
	"Seventeen",
	"Eighteen",
	"Nineteen",
	"Twenty",
] as const;

export const spelledCount = (n: number): string => SMALL[n] ?? String(n);

export const breakOnlyBeforeChassisCode = (car: string): string =>
	car.replaceAll(/ (?!\()/g, "\u00a0").replaceAll(/-(?![^(]*\))/g, "-\u2060");

const JAPANESE_GAP = /(?<=[\u3000-\u30ff\u4e00-\u9fff]) (?=[\u3000-\u30ff\u4e00-\u9fff])/g;

export const joinsTight = (before: string, after: string): boolean =>
	/[\u3000-\u30ff\u4e00-\u9fff]$/.test(before) && /^[\u3000-\u30ff\u4e00-\u9fff]/.test(after);

export const tightName = (name: string): string => name.replaceAll(JAPANESE_GAP, "");

export const bindUnits = (text: string): string =>
	text.replaceAll(/(\d) (mm|cc|rpm)\b/g, "$1\u00a0$2").replaceAll(" ·", "\u00a0·");
