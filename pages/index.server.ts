import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import { engines } from "../src/engines";
import { pageMeta } from "../src/lib/head";

export type Props = InferProps<typeof loader>;

const LAYOUTS = { flat: "Flat", inline: "Inline", v: "V", rotary: "Rotary" } as const;

export const loader = defineHandler(() => ({
	engines: engines.map((e) => ({
		slug: e.slug,
		name: e.name,
		layout: `${LAYOUTS[e.layout]} ${e.layout === "rotary" ? e.rotors : e.cylinders} · ${e.years.from}–${e.years.to}`,
	})),
}));

export const head = defineHead((c) => ({
	title: "Engines",
	meta: pageMeta({
		title: "enginebay",
		description:
			"Real engines, drawn from their published dimensions and taken apart one part at a time.",
		url: c.req.url,
	}),
}));
