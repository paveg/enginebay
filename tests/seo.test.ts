import { describe, expect, it } from "vite-plus/test";
import { engineGraph, indexGraph } from "../src/lib/seo";
import { SITE_IMAGE, SITE_ORIGIN } from "../src/lib/site";

const fa20 = {
	slug: "fa20",
	code: "FA20",
	maker: "Subaru",
	cars: ["BRZ", "Toyota 86"],
	name: "Square flat four",
	summary: "A flat four.",
	layout: "flat-4",
	displacementCc: 1998,
	compression: 12.5,
	years: { from: 2012, to: 2020 },
	piston: { boreMm: 86, strokeMm: 86, firingOrder: [1, 3, 2, 4] },
};

describe("structured data", () => {
	it("SE1 describes an engine page as a TechArticle about the engine, inside the site", () => {
		const [article, crumbs] = engineGraph(fa20)["@graph"];
		expect(engineGraph(fa20)["@context"]).toBe("https://schema.org");
		expect(article).toEqual({
			"@type": "TechArticle",
			headline: "Subaru FA20 engine: Square flat four",
			description:
				"Subaru FA20 specs: flat-4, 1,998 cc, bore 86 × stroke 86 mm, 12.5:1, firing order 1-3-2-4. Fitted to BRZ, Toyota 86. A flat four.",
			url: `${SITE_ORIGIN}/engines/fa20`,
			image: SITE_IMAGE,
			inLanguage: "en",
			about: { "@type": "Thing", name: "Subaru FA20 engine", description: "A flat four." },
			isPartOf: { "@type": "WebSite", name: "enginebay", url: `${SITE_ORIGIN}/` },
		});
		expect(crumbs).toEqual({
			"@type": "BreadcrumbList",
			itemListElement: [
				{ "@type": "ListItem", position: 1, name: "Engines", item: `${SITE_ORIGIN}/` },
				{
					"@type": "ListItem",
					position: 2,
					name: "Subaru FA20",
					item: `${SITE_ORIGIN}/engines/fa20`,
				},
			],
		});
	});
	it("SE2 describes the index as a CollectionPage holding an ItemList", () => {
		expect(indexGraph([fa20])).toEqual({
			"@context": "https://schema.org",
			"@type": "CollectionPage",
			name: "enginebay",
			url: `${SITE_ORIGIN}/`,
			inLanguage: "en",
			mainEntity: {
				"@type": "ItemList",
				itemListElement: [
					{
						"@type": "ListItem",
						position: 1,
						name: "Subaru FA20 engine: Square flat four",
						url: `${SITE_ORIGIN}/engines/fa20`,
					},
				],
			},
		});
	});
});
