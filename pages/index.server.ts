import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import { engines } from "../src/engines";
import type { Engine } from "../src/engines";
import { displacementCc } from "../src/lib/engine";
import { canonicalLink, pageMeta } from "../src/lib/head";
import { register } from "../src/lib/register";
import { rotaryDisplacementCc } from "../src/lib/rotary";
import { indexGraph, jsonLd } from "../src/lib/seo";
import type { EngineCard } from "../src/ui";

export type Props = InferProps<typeof loader>;

const LAYOUTS = { flat: "Flat", inline: "Inline", v: "V", rotary: "Rotary" } as const;

const card = (sheet: number, e: Engine): EngineCard => ({
	slug: e.slug,
	sheet,
	code: e.code,
	name: e.name,
	years: e.years,
	...(e.layout === "rotary"
		? {
				layout: `${LAYOUTS.rotary} ${e.rotors}`,
				displacementCc: rotaryDisplacementCc(e.rotors, e, e.rotorWidthMm),
				drawing: {
					kind: "rotor",
					radiusMm: e.radiusMm,
					eccentricityMm: e.eccentricityMm,
					widthMm: e.rotorWidthMm,
				},
			}
		: {
				layout: `${LAYOUTS[e.layout]} ${e.cylinders}`,
				displacementCc: displacementCc(e.cylinders, e.boreMm, e.strokeMm),
				drawing: {
					kind: "piston",
					boreMm: e.boreMm,
					strokeMm: e.strokeMm,
					rodMm: e.rodMm,
					cooling: e.cooling,
				},
			}),
});

export const loader = defineHandler(() => ({
	total: engines.length,
	groups: register(engines).map((g) => ({
		title: LAYOUTS[g.layout],
		engines: g.entries.map((entry) => card(entry.sheet, entry.engine)),
	})),
}));

const TITLE = "Engine specs, section drawings and exploded views";

export const head = defineHead((c) => {
	const listed = register(engines).flatMap((g) => g.entries.map((entry) => entry.engine));
	return {
		title: TITLE,
		meta: pageMeta({
			title: TITLE,
			description: `Real engines drawn from their published dimensions and taken apart one part at a time: ${listed.map((e) => e.code).join(", ")}.`,
			url: c.req.url,
		}),
		link: canonicalLink(c.req.url),
		script: [{ type: "application/ld+json", innerHTML: jsonLd(indexGraph(listed)) }],
	};
});
