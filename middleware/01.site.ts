import { defineMiddleware } from "void";
import { OG_LOCALES, alternateLinks, basePath, localeOf } from "../src/i18n/locale";
import { isProduction } from "../src/lib/site";

const token: unknown = import.meta.env.VITE_CF_BEACON_TOKEN;
const BEACON_TOKEN = typeof token === "string" ? token : "";

const beacon = (): Array<Record<string, string>> =>
	BEACON_TOKEN === ""
		? []
		: [
				{
					src: "https://static.cloudflareinsights.com/beacon.min.js",
					defer: "",
					"data-cf-beacon": JSON.stringify({ token: BEACON_TOKEN }),
				},
			];

export default defineMiddleware(async (c, next) => {
	const { pathname } = new URL(c.req.url);
	const locale = localeOf(pathname);
	const defaults = c.get("headDefaults");
	c.set("shared", { locale, path: basePath(pathname) });
	c.set("headDefaults", {
		...defaults,
		htmlAttrs: { ...defaults?.htmlAttrs, lang: locale },
		link: [...(defaults?.link ?? []), ...alternateLinks(pathname)],
		meta: [...(defaults?.meta ?? []), { property: "og:locale", content: OG_LOCALES[locale] }],
		script: [...(defaults?.script ?? []), ...beacon()],
	});
	await next();
	if (!isProduction(c.req.url)) {
		c.header("X-Robots-Tag", "noindex");
	}
});
