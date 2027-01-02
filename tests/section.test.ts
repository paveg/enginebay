import { describe, expect, it } from "vite-plus/test";
import { camTransform, followerPath, pistonFrame, pistonPose } from "../src/cycle/pose";
import type { PistonShape } from "../src/cycle/pose";
import { sectionLayout } from "../src/lib/section";
import type { SectionLayout } from "../src/lib/section";

const round = (n: number) => Math.round(n * 1000) / 1000;

describe("section layout", () => {
	it("S1 lays out the 993 (bore 100, stroke 76.4, rod 127) at 60 degrees as drawn", () =>
		expect(
			JSON.parse(
				JSON.stringify(
					sectionLayout(100, 76.4, 127, Math.PI / 3),
					(_k: string, v: number | SectionLayout) => (typeof v === "number" ? round(v) : v),
				),
			),
		).toMatchInlineSnapshot(`
			{
			  "boreDim": {
			    "x": 316.2,
			    "y": {
			      "from": -50,
			      "to": 50,
			    },
			  },
			  "camX": 271.2,
			  "caseHalf": 80.2,
			  "crankPin": {
			    "x": 19.1,
			    "y": -33.082,
			  },
			  "crankRadius": 38.2,
			  "crownTravel": {
			    "from": 120.8,
			    "to": 197.2,
			  },
			  "crownX": 173.716,
			  "cylinder": {
			    "from": 80.2,
			    "to": 201.2,
			  },
			  "finDepth": 22,
			  "head": {
			    "from": 201.2,
			    "to": 251.2,
			  },
			  "pinX": 141.716,
			  "piston": {
			    "length": 62,
			    "pinOffset": 32,
			  },
			  "strokeDim": {
			    "x": {
			      "from": 120.8,
			      "to": 197.2,
			    },
			    "y": 102,
			  },
			  "view": {
			    "height": 254,
			    "width": 772.4,
			    "x": -386.2,
			    "y": -92,
			  },
			}
		`));
});

const pushrodShape: PistonShape = {
	kind: "piston",
	boreMm: 130,
	strokeMm: 150,
	rodMm: 300,
	compression: 7.2,
	cooling: "air",
	follower: "rocker",
	valvetrain: "pushrod",
	camsPerHead: 2,
	camDrive: "crank",
	firingOrder: [1, 3, 5, 7, 2, 4, 6],
	banks: [{ n: 1, axisDeg: 0, offsetDeg: 0 }],
	injection: "carburettor",
	plugs: 2,
	valveLift: "fixed",
};

const lobeAt = (transform: string) => {
	const deg = Number(/rotate\((-?[\d.e-]+)\)/.exec(transform)?.[1]);
	return Math.round(Math.cos((deg * Math.PI) / 180));
};

describe("pushrod section (src/cycle)", () => {
	const f = pistonFrame(pushrodShape);

	it("S2 opens a pushrod valve from a cam in the crankcase: the lobe points out at the pushrod at full lift", () => {
		expect(f.valves.map((v) => v.cam[0] < f.s.caseHalf)).toEqual([true, true]);
		expect(
			f.valves.map((v) => lobeAt(camTransform(v, pistonPose(f, v.peak).camDeg[v.key]))),
		).toEqual([1, 1]);
	});

	it("S3 rocks the rocker on its pivot: the pushrod end rises as the valve end falls", () => {
		const [inlet] = f.valves;
		const xs = (lift: number) =>
			[...followerPath(f, inlet, lift).matchAll(/[ML](-?[\d.]+) /g)].map((m) => Number(m[1]));
		const [down0, up0] = xs(0);
		const [down, up] = xs(10);
		expect([round((down ?? 0) - (down0 ?? 0)), round((up ?? 0) - (up0 ?? 0))]).toEqual([-10, 10]);
	});

	it("S4 draws no injector on a carburettor engine and keeps the overhead cam on the others", () => {
		expect(f.injectors).toEqual([]);
		const ohc = pistonFrame({ ...pushrodShape, valvetrain: "overhead-cam", injection: "port" });
		expect(ohc.valves.map((v) => [v.pushrod, v.cam[0] > ohc.s.head.to])).toEqual([
			[null, true],
			[null, true],
		]);
		expect(ohc.injectors.map((i) => i.kind)).toEqual(["port"]);
	});

	it("S5 stands two plugs over an air-cooled chamber and points them out of a liquid-cooled head's two sides", () => {
		const wet = pistonFrame({ ...pushrodShape, valvetrain: "overhead-cam", cooling: "water" });
		const aim = (p: (typeof f.plugs)[number]) => [Math.sign(p.tip[1]), -Math.sign(p.turnDeg) + 0];
		expect(f.plugs.map(aim)).toEqual([
			[-1, 0],
			[1, 0],
		]);
		expect(wet.plugs.map(aim)).toEqual([
			[-1, -1],
			[1, 1],
		]);
	});
});
