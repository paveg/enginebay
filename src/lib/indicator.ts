export const GAMMA = 1.3;
export const FIRING_PRESSURE_RISE = 3;

export type Charge = { stroke: number; volume: number; fullest: number };

export const idealPressure = ({ stroke, volume, fullest }: Charge): number => {
	const squeezed = (fullest / volume) ** GAMMA;
	if (stroke === 1) {
		return squeezed;
	}
	if (stroke === 2) {
		return FIRING_PRESSURE_RISE * squeezed;
	}
	return 1;
};
