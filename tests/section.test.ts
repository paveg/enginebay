import { describe, expect, it } from "vite-plus/test";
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
