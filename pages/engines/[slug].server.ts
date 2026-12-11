import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import type { PageParams } from "void/routes";
import { engines, findEngine } from "../../src/engines";
import { displacementCc } from "../../src/lib/engine";
import { rotaryDisplacementCc } from "../../src/lib/rotary";
import { pageMeta } from "../../src/lib/head";

export type Props = InferProps<typeof loader>;

export const getPrerenderPaths = (): Array<PageParams<"/engines/[slug]">> =>
	engines.map((e) => ({ slug: e.slug }));

export const loader = defineHandler((c) => {
	const engine = findEngine(c.req.param("slug") ?? "");
	if (engine === undefined) {
		return c.notFound();
	}
	return {
		engine,
		displacementCc:
			engine.layout === "rotary"
				? rotaryDisplacementCc(engine.rotors, engine, engine.rotorWidthMm)
				: displacementCc(engine.cylinders, engine.boreMm, engine.strokeMm),
	};
});

export const head = defineHead((c) => {
	const engine = findEngine(c.req.param("slug") ?? "");
	const title = engine === undefined ? "Not found" : `${engine.name} (${engine.code})`;
	return {
		title,
		meta: pageMeta({ title, description: engine?.summary ?? "", url: c.req.url }),
	};
});
