import { MESSAGES } from "../i18n/messages";
import { localePath } from "../i18n/locale";
import type { Locale } from "../i18n/locale";
import { SITE_IMAGE, SITE_NAME, SITE_ORIGIN } from "./site";

export type EngineFacts = {
	slug: string;
	code: string;
	maker: string;
	cars: ReadonlyArray<string>;
	name: string;
	summary: string;
	layout: string;
	displacementCc: number;
	compression: number;
	piston?: { boreMm: number; strokeMm: number; firingOrder: ReadonlyArray<number> };
};

const makerCode = (e: Pick<EngineFacts, "maker" | "code">): string => `${e.maker} ${e.code}`;

export const engineTitle = (
	e: Pick<EngineFacts, "maker" | "code" | "name">,
	locale: Locale = "en",
): string => MESSAGES[locale].engine.title(makerCode(e), e.name);

export const engineDescription = (e: EngineFacts, locale: Locale = "en"): string => {
	const m = MESSAGES[locale];
	return m.engine.description(
		makerCode(e),
		{
			layout: e.layout,
			cc: m.common.thousands(e.displacementCc),
			compression: e.compression,
			piston: e.piston,
		},
		e.cars,
		e.summary,
	);
};

const home = (locale: Locale): string => `${SITE_ORIGIN}${localePath(locale, "/")}`;

const enginePath = (slug: string, locale: Locale): string =>
	`${SITE_ORIGIN}${localePath(locale, `/engines/${slug}`)}`;

export const engineGraph = (e: EngineFacts, locale: Locale = "en") => ({
	"@context": "https://schema.org",
	"@graph": [
		{
			"@type": "TechArticle",
			headline: engineTitle(e, locale),
			description: engineDescription(e, locale),
			url: enginePath(e.slug, locale),
			image: SITE_IMAGE,
			inLanguage: locale,
			about: {
				"@type": "Thing",
				name: MESSAGES[locale].engine.about(makerCode(e)),
				description: e.summary,
			},
			isPartOf: { "@type": "WebSite", name: SITE_NAME, url: home(locale) },
		},
		{
			"@type": "BreadcrumbList",
			itemListElement: [
				{
					"@type": "ListItem",
					position: 1,
					name: MESSAGES[locale].site.engines,
					item: home(locale),
				},
				{
					"@type": "ListItem",
					position: 2,
					name: makerCode(e),
					item: enginePath(e.slug, locale),
				},
			],
		},
	] as const,
});

export const indexGraph = (
	engines: ReadonlyArray<Pick<EngineFacts, "slug" | "maker" | "code" | "name">>,
	locale: Locale = "en",
) => ({
	"@context": "https://schema.org",
	"@type": "CollectionPage",
	name: SITE_NAME,
	url: home(locale),
	inLanguage: locale,
	mainEntity: {
		"@type": "ItemList",
		itemListElement: engines.map((e, i) => ({
			"@type": "ListItem",
			position: i + 1,
			name: engineTitle(e, locale),
			url: enginePath(e.slug, locale),
		})),
	},
});

export const jsonLd = (data: unknown): string =>
	JSON.stringify(data).replaceAll("<", String.raw`\u003c`);
