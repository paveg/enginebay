import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import type { PageParams } from "void/routes";
import { engines, findEngine, neighbours } from "../../src/engines";
import type { Engine } from "../../src/engines";
import { displacementCc } from "../../src/lib/engine";
import { rotaryDisplacementCc } from "../../src/lib/rotary";
import { pageMeta } from "../../src/lib/head";
import { sheetOrder } from "../../src/lib/register";

export type Props = InferProps<typeof loader>;

export const getPrerenderPaths = (): Array<PageParams<"/engines/[slug]">> =>
	engines.map((e) => ({ slug: e.slug }));

const linkTo = (e: Engine) => ({ slug: e.slug, name: e.name, code: e.code });

export const loader = defineHandler((c) => {
	const slug = c.req.param("slug") ?? "";
	const engine = findEngine(slug);
	const around = neighbours(sheetOrder(engines), slug);
	if (engine === undefined || around === undefined) {
		return c.notFound();
	}
	return {
		engine,
		nav: { prev: linkTo(around.prev), next: linkTo(around.next) },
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
