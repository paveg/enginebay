import { defineHandler } from "void";
import { engines } from "../src/engines";
import { displacementCc } from "../src/lib/engine";
import { llmsTxt } from "../src/lib/llms";
import { rotaryDisplacementCc } from "../src/lib/rotary";

export const GET = defineHandler((c) =>
	c.text(
		llmsTxt(
			engines.map((e) => ({
				slug: e.slug,
				code: e.code,
				maker: e.maker,
				cars: e.cars,
				name: e.name,
				summary: e.summary,
				years: e.years,
				...(e.layout === "rotary"
					? {
							layout: `${e.rotors}-rotor rotary`,
							displacementCc: rotaryDisplacementCc(e.rotors, e, e.rotorWidthMm),
						}
					: {
							layout: `${e.layout === "v" ? "V" : `${e.layout} `}${e.cylinders}, bore ${e.boreMm} × stroke ${e.strokeMm} mm`,
							displacementCc: displacementCc(e.cylinders, e.boreMm, e.strokeMm),
						}),
			})),
		),
	),
);
