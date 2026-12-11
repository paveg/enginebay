export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export const smoothstep = (from: number, to: number, x: number) => {
	const t = clamp01((x - from) / (to - from));
	return t * t * (3 - 2 * t);
};

export const scrollProgress = (top: number, height: number, viewport: number) => {
	const travel = height - viewport;
	return travel <= 0 ? (top <= 0 ? 1 : 0) : clamp01(-top / travel);
};

export const EXPLODE_FROM = 0.2;
export const EXPLODE_TO = 0.7;

export const explodeAt = (progress: number) => smoothstep(EXPLODE_FROM, EXPLODE_TO, progress);

export const damp = (current: number, target: number, rate: number, dt: number) =>
	target + (current - target) * Math.exp(-rate * dt);

export const ASSEMBLY_STEP = 0.16;
export const ASSEMBLY_SECONDS = 0.9;

export const arrival = (seconds: number, step: number) => {
	const t = clamp01((seconds - step * ASSEMBLY_STEP) / ASSEMBLY_SECONDS);
	return (1 - t) ** 3;
};
