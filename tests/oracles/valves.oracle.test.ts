import fc from "fast-check";
import { describe } from "vite-plus/test";
import { crankTurn } from "../../src/lib/cylinders";
import { camAngle, lobeAngle } from "../../src/lib/valves";
import type { CamDrive } from "../../src/lib/valves";
import { oracle } from "./oracle";

type History = { fireAtDeg: number; bank: 1 | -1; peakDeg: number; drive: CamDrive };

const histories: fc.Arbitrary<History> = fc.record({
	fireAtDeg: fc.integer({ min: 0, max: 719 }),
	bank: fc.constantFrom<1 | -1>(1, -1),
	peakDeg: fc.integer({ min: 0, max: 719 }),
	drive: fc.constantFrom<CamDrive>("crank", "intermediate", "shaft"),
});

const peakOf = (h: History) => {
	const lobe = lobeAngle(h.fireAtDeg, h.bank, h.peakDeg, h.drive);
	let best = 0;
	let reach = -Infinity;
	for (let deg = 0; deg < 720; deg++) {
		const towardCrank = -h.bank * Math.sin(lobe + camAngle(deg, h.drive));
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

const drives: fc.Arbitrary<{ deg: number; drive: CamDrive }> = fc.record({
	deg: fc.integer({ min: 0, max: 719 }),
	drive: fc.constantFrom<CamDrive>("crank", "intermediate", "shaft"),
});

describe("cam drive laws", () => {
	oracle({
		id: "VL2",
		law: "a cam turns at half crank speed, with the crank on a chain, a belt or a bevel shaft from it and against it through a gear-driven layshaft",
		histories: drives,
		run: (h) =>
			Math.round(
				((camAngle(h.deg + 2, h.drive) - camAngle(h.deg, h.drive)) /
					(crankTurn(h.deg + 2) - crankTurn(h.deg))) *
					1e6,
			) / 1e6,
		model: (h) => (h.drive === "intermediate" ? -0.5 : 0.5),
		calibrations: [
			{ name: "a layshaft that turns its cams with the crank", corrupt: (e) => Math.abs(e) },
			{ name: "a cam at crank speed", corrupt: (e) => e * 2 },
		],
	});
});
