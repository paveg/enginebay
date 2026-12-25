import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { ROBOTS_TXT, SITE_IMAGE, SITE_ORIGIN, sitemapXml } from "../src/lib/site";

describe("site", () => {
	it("W2 lets crawlers in and names the sitemap", () => {
		expect(ROBOTS_TXT).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
	});
	it("W3 writes a sitemaps.org urlset with one absolute loc per path", () => {
		expect(sitemapXml(["/", "/engines/fa20"])).toBe(
			[
				'<?xml version="1.0" encoding="UTF-8"?>',
				'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
				`<url><loc>${SITE_ORIGIN}/</loc></url>`,
				`<url><loc>${SITE_ORIGIN}/engines/fa20</loc></url>`,
				"</urlset>",
				"",
			].join("\n"),
		);
	});
	it("W4 escapes the five XML special characters in a loc", () => {
		expect(sitemapXml([`/a&b<c>d"e'f`])).toContain(
			`<loc>${SITE_ORIGIN}/a&amp;b&lt;c&gt;d&quot;e&apos;f</loc>`,
		);
	});
	it("W5 serves the site card from public/og.png on the production origin", () => {
		expect(SITE_IMAGE).toBe(`${SITE_ORIGIN}/og.png`);
		expect(existsSync(join(import.meta.dirname, "..", "public", "og.png"))).toBe(true);
	});
});
