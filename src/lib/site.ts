export const SITE_ORIGIN = "https://enginebay.pavegy.workers.dev";
export const SITE_NAME = "enginebay";
export const SITE_IMAGE = `${SITE_ORIGIN}/og.png`;
export const REPO_URL = "https://github.com/paveg/enginebay";

export const canonicalUrl = (url: string): string => `${SITE_ORIGIN}${new URL(url).pathname}`;

export const isProduction = (url: string): boolean => new URL(url).origin === SITE_ORIGIN;

export const robotsTxt = (production: boolean): string =>
	production
		? `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`
		: "User-agent: *\nDisallow: /\n";

const escapeXml = (s: string): string =>
	s
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&apos;");

export const sitemapXml = (paths: ReadonlyArray<string>): string =>
	[
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...[...new Set(paths)].map((p) => `<url><loc>${escapeXml(`${SITE_ORIGIN}${p}`)}</loc></url>`),
		"</urlset>",
		"",
	].join("\n");
