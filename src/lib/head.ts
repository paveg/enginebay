import { summarize } from "./summarize";

export type PageMeta = {
	title: string;
	description: string;
	url: string;
	image?: string;
};

export type MetaTag = { name: string; content: string } | { property: string; content: string };

export const DESCRIPTION_MAX = 160;

export const pageMeta = (page: PageMeta): Array<MetaTag> => {
	const description = summarize(page.description, DESCRIPTION_MAX);
	return [
		{ name: "description", content: description },
		{ property: "og:type", content: "website" },
		{ property: "og:title", content: page.title },
		{ property: "og:description", content: description },
		{ property: "og:url", content: page.url },
		...(page.image === undefined
			? [{ name: "twitter:card", content: "summary" }]
			: [
					{ property: "og:image", content: page.image },
					{ property: "og:image:width", content: "1200" },
					{ property: "og:image:height", content: "630" },
					{ name: "twitter:card", content: "summary_large_image" },
				]),
	];
};
