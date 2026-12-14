import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import type { PageParams } from "void/routes";
import { engines, findEngine, neighbours } from "../../src/engines";
import type { Engine } from "../../src/engines";
import { sweptCc } from "../../src/lib/engine";
import { rotaryDisplacementCc } from "../../src/lib/rotary";
import { canonicalLink, pageMeta } from "../../src/lib/head";
import { engineDescription, engineGraph, engineTitle, jsonLd } from "../../src/lib/seo";
import type { EngineFacts } from "../../src/lib/seo";
import { sheetOrder } from "../../src/lib/register";
import { MESSAGES, localizeEngine, requestLocale } from "../../src/i18n";
import type { Locale } from "../../src/i18n";

export type Props = InferProps<typeof loader>;

export const getPrerenderPaths = (): Array<PageParams<"/engines/[slug]">> =>
	engines.map((e) => ({ slug: e.slug }));

const linkTo = (locale: Locale, source: Engine) => {
	const e = localizeEngine(source, locale);
	return { slug: e.slug, name: e.name, code: e.code };
};

export const loader = defineHandler((c) => {
	const locale = requestLocale(c.req.url);
	const slug = c.req.param("slug") ?? "";
	const found = findEngine(slug);
	const engine = found === undefined ? undefined : localizeEngine(found, locale);
	const around = neighbours(sheetOrder(engines), slug);
	if (engine === undefined || around === undefined) {
		return c.notFound();
	}
	return {
		engine,
		sheet: {
			number: sheetOrder(engines).findIndex((e) => e.slug === slug) + 1,
			total: engines.length,
		},
		nav: { prev: linkTo(locale, around.prev), next: linkTo(locale, around.next) },
		displacementCc:
			engine.layout === "rotary"
				? rotaryDisplacementCc(engine.rotors, engine, engine.rotorWidthMm)
				: sweptCc(engine),
	};
});

const facts = (locale: Locale, engine: Engine, displacementCc: number): EngineFacts => ({
	slug: engine.slug,
	code: engine.code,
	maker: engine.maker,
	cars: engine.cars,
	name: engine.name,
	summary: engine.summary,
	compression: engine.compression,
	displacementCc,
	layout: MESSAGES[locale].engine.seoLayout(engine),
	piston:
		engine.layout === "rotary"
			? undefined
			: {
					boreMm: engine.boreMm,
					strokeMm: engine.strokeMm,
					firingOrder: engine.firingOrder,
				},
});

export const head = defineHead<Props>((c, props) => {
	const locale = requestLocale(c.req.url);
	if (props?.engine === undefined) {
		return { title: MESSAGES[locale].notFound };
	}
	const e = facts(locale, props.engine, props.displacementCc);
	return {
		title: engineTitle(e, locale),
		meta: pageMeta({
			title: engineTitle(e, locale),
			description: engineDescription(e, locale),
			url: c.req.url,
			type: "article",
		}),
		link: canonicalLink(c.req.url),
		script: [{ type: "application/ld+json", innerHTML: jsonLd(engineGraph(e, locale)) }],
	};
});
