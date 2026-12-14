import { defineHead } from "void";
import { requestLocale } from "../i18n";
import type { Locale } from "../i18n";
import { SITE_IMAGE, SITE_NAME, canonicalUrl } from "./site";
import { summarize } from "./summarize";

export type PageMeta = {
	title: string;
	description: string;
	url: string;
	image?: string;
	type?: "website" | "article";
};

export type MetaTag = { name: string; content: string } | { property: string; content: string };

export const DESCRIPTION_MAX = 160;

export const pageMeta = (page: PageMeta): Array<MetaTag> => {
	const description = summarize(page.description, DESCRIPTION_MAX);
	return [
		{ name: "description", content: description },
		{ property: "og:type", content: page.type ?? "website" },
		{ property: "og:site_name", content: SITE_NAME },
		{ property: "og:title", content: page.title },
		{ property: "og:description", content: description },
		{ property: "og:url", content: canonicalUrl(page.url) },
		{ property: "og:image", content: page.image ?? SITE_IMAGE },
		{ property: "og:image:width", content: "1200" },
		{ property: "og:image:height", content: "630" },
		{ name: "twitter:card", content: "summary_large_image" },
	];
};

export const canonicalLink = (url: string): Array<{ rel: string; href: string }> => [
	{ rel: "canonical", href: canonicalUrl(url) },
];

export const proseHead = (pages: Record<Locale, { title: string; description: string }>) =>
	defineHead((c) => {
		const page = pages[requestLocale(c.req.url)];
		return {
			title: page.title,
			meta: pageMeta({ ...page, url: c.req.url }),
			link: canonicalLink(c.req.url),
		};
	});
