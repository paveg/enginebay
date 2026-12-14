import { defineHandler } from "void";
import { engines } from "../src/engines";
import { LOCALES, localePath } from "../src/i18n/locale";
import { sitemapXml } from "../src/lib/site";

const PATHS = ["/", ...engines.map((e) => `/engines/${e.slug}`), "/privacy", "/licenses"];

export const GET = defineHandler((c) =>
	c.body(sitemapXml(LOCALES.flatMap((locale) => PATHS.map((p) => localePath(locale, p)))), 200, {
		"Content-Type": "application/xml; charset=utf-8",
	}),
);
