import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import { engines } from "../src/engines";
import type { Engine } from "../src/engines";
import { sweptCc } from "../src/lib/engine";
import { canonicalLink, pageMeta } from "../src/lib/head";
import { localizeEngine, MESSAGES, requestLocale } from "../src/i18n";
import type { Locale } from "../src/i18n";
import { register } from "../src/lib/register";
import { rotaryDisplacementCc } from "../src/lib/rotary";
import { indexGraph, jsonLd } from "../src/lib/seo";
import type { EngineCard } from "../src/ui";

export type Props = InferProps<typeof loader>;

const card = (locale: Locale, sheet: number, source: Engine): EngineCard => {
	const e = localizeEngine(source, locale);
	const layout = MESSAGES[locale].common.layout(e);
	return {
		slug: e.slug,
		sheet,
		code: e.code,
		name: e.name,
		years: e.years,
		...(e.layout === "rotary"
			? {
					layout,
					displacementCc: rotaryDisplacementCc(e.rotors, e, e.rotorWidthMm),
					drawing: {
						kind: "rotor",
						radiusMm: e.radiusMm,
						eccentricityMm: e.eccentricityMm,
						widthMm: e.rotorWidthMm,
					},
				}
			: {
					layout,
					displacementCc: sweptCc(e),
					drawing: {
						kind: "piston",
						boreMm: e.boreMm,
						strokeMm: e.strokeMm,
						rodMm: e.rodMm,
						cooling: e.cooling,
					},
				}),
	};
};

export const loader = defineHandler((c) => {
	const locale = requestLocale(c.req.url);
	return {
		total: engines.length,
		groups: register(engines).map((g) => ({
			title: MESSAGES[locale].common.groups[g.layout],
			engines: g.entries.map((entry) => card(locale, entry.sheet, entry.engine)),
		})),
	};
});

export const head = defineHead((c) => {
	const locale = requestLocale(c.req.url);
	const m = MESSAGES[locale];
	const listed = register(engines).flatMap((g) =>
		g.entries.map((entry) => localizeEngine(entry.engine, locale)),
	);
	return {
		title: m.home.title,
		meta: pageMeta({
			title: m.home.title,
			description: m.home.description(listed.map((e) => `${e.maker} ${e.code}`)),
			url: c.req.url,
		}),
		link: canonicalLink(c.req.url),
		script: [{ type: "application/ld+json", innerHTML: jsonLd(indexGraph(listed, locale)) }],
	};
});
