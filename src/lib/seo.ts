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

export const engineTitle = (e: Pick<EngineFacts, "maker" | "code" | "name">): string =>
	`${makerCode(e)} engine: ${e.name}`;

const specs = (e: EngineFacts): Array<string> => [
	e.layout,
	`${e.displacementCc.toLocaleString("en")} cc`,
	...(e.piston === undefined ? [] : [`bore ${e.piston.boreMm} × stroke ${e.piston.strokeMm} mm`]),
	`${e.compression}:1`,
	...(e.piston === undefined ? [] : [`firing order ${e.piston.firingOrder.join("-")}`]),
];

export const engineDescription = (e: EngineFacts): string =>
	`${makerCode(e)} specs: ${specs(e).join(", ")}. Fitted to ${e.cars.join(", ")}. ${e.summary}`;

const enginePath = (slug: string): string => `${SITE_ORIGIN}/engines/${slug}`;

export const engineGraph = (e: EngineFacts) => ({
	"@context": "https://schema.org",
	"@graph": [
		{
			"@type": "TechArticle",
			headline: engineTitle(e),
			description: engineDescription(e),
			url: enginePath(e.slug),
			image: SITE_IMAGE,
			inLanguage: "en",
			about: { "@type": "Thing", name: `${makerCode(e)} engine`, description: e.summary },
			isPartOf: { "@type": "WebSite", name: SITE_NAME, url: `${SITE_ORIGIN}/` },
		},
		{
			"@type": "BreadcrumbList",
			itemListElement: [
				{ "@type": "ListItem", position: 1, name: "Engines", item: `${SITE_ORIGIN}/` },
				{ "@type": "ListItem", position: 2, name: makerCode(e), item: enginePath(e.slug) },
			],
		},
	] as const,
});

export const indexGraph = (
	engines: ReadonlyArray<Pick<EngineFacts, "slug" | "maker" | "code" | "name">>,
) => ({
	"@context": "https://schema.org",
	"@type": "CollectionPage",
	name: SITE_NAME,
	url: `${SITE_ORIGIN}/`,
	inLanguage: "en",
	mainEntity: {
		"@type": "ItemList",
		itemListElement: engines.map((e, i) => ({
			"@type": "ListItem",
			position: i + 1,
			name: engineTitle(e),
			url: enginePath(e.slug),
		})),
	},
});

export const jsonLd = (data: unknown): string =>
	JSON.stringify(data).replaceAll("<", String.raw`\u003c`);
