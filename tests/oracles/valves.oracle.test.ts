import fc from "fast-check";
import { describe } from "vite-plus/test";
import { camAngle, lobeAngle } from "../../src/lib/valves";
import { oracle } from "./oracle";

type History = { fireAtDeg: number; bank: 1 | -1; peakDeg: number };

const histories: fc.Arbitrary<History> = fc.record({
	fireAtDeg: fc.integer({ min: 0, max: 719 }),
	bank: fc.constantFrom<1 | -1>(1, -1),
	peakDeg: fc.integer({ min: 0, max: 719 }),
});

const peakOf = (h: History) => {
	const lobe = lobeAngle(h.fireAtDeg, h.bank, h.peakDeg);
	let best = 0;
	let reach = -Infinity;
	for (let deg = 0; deg < 720; deg++) {
		const towardCrank = -h.bank * Math.sin(lobe + camAngle(deg));
		if (towardCrank > reach) {
			reach = towardCrank;
			best = deg;
		}
	}
	return best;
};

describe("valve timing laws", () => {
	oracle({
		id: "VL1",
		law: "a lobe presses its follower hardest the set number of crank degrees after its cylinder fires",
		histories,
		run: peakOf,
		model: (h) => (h.fireAtDeg + h.peakDeg) % 720,
		calibrations: [
			{ name: "a lobe on the wrong side of the cam", corrupt: (e) => (e + 360) % 720 },
			{
				name: "a lobe that runs against the firing order",
				corrupt: (e, h) => (e + 2 * h.fireAtDeg + 1) % 720,
			},
		],
	});
});
