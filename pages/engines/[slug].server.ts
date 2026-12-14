import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import type { PageParams } from "void/routes";
import { engines, findEngine, neighbours } from "../../src/engines";
import type { Engine } from "../../src/engines";
import { displacementCc } from "../../src/lib/engine";
import { rotaryDisplacementCc } from "../../src/lib/rotary";
import { canonicalLink, pageMeta } from "../../src/lib/head";
import { engineDescription, engineGraph, engineTitle, jsonLd } from "../../src/lib/seo";
import type { EngineFacts } from "../../src/lib/seo";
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
		sheet: { number: sheetOrder(engines).indexOf(engine) + 1, total: engines.length },
		nav: { prev: linkTo(around.prev), next: linkTo(around.next) },
		displacementCc:
			engine.layout === "rotary"
				? rotaryDisplacementCc(engine.rotors, engine, engine.rotorWidthMm)
				: displacementCc(engine.cylinders, engine.boreMm, engine.strokeMm),
	};
});

const LAYOUT = { flat: "flat", inline: "inline", v: "V" } as const;

const facts = (engine: Engine, displacementCc: number): EngineFacts => ({
	slug: engine.slug,
	code: engine.code,
	maker: engine.maker,
	cars: engine.cars,
	name: engine.name,
	summary: engine.summary,
	compression: engine.compression,
	displacementCc,
	...(engine.layout === "rotary"
		? { layout: `${engine.rotors}-rotor rotary` }
		: {
				layout: `${LAYOUT[engine.layout]}-${engine.cylinders}`,
				piston: {
					boreMm: engine.boreMm,
					strokeMm: engine.strokeMm,
					firingOrder: engine.firingOrder,
				},
			}),
});

export const head = defineHead<Props>((c, props) => {
	if (props?.engine === undefined) {
		return { title: "Not found" };
	}
	const e = facts(props.engine, props.displacementCc);
	return {
		title: engineTitle(e),
		meta: pageMeta({
			title: engineTitle(e),
			description: engineDescription(e),
			url: c.req.url,
			type: "article",
		}),
		link: canonicalLink(c.req.url),
		script: [{ type: "application/ld+json", innerHTML: jsonLd(engineGraph(e)) }],
	};
});
