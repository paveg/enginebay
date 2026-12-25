import { engines } from "./engines";
import { LOCALES, localePath } from "./i18n/locale";
import { sweptCc } from "./lib/engine";
import { llmsTxt } from "./lib/llms";
import { rotaryDisplacementCc } from "./lib/rotary";
import { ROBOTS_TXT, sitemapXml } from "./lib/site";

const PATHS = ["/", ...engines.map((e) => `/engines/${e.slug}`), "/privacy", "/licenses"];

export const siteFiles: Record<string, string> = {
	"robots.txt": ROBOTS_TXT,
	"sitemap.xml": sitemapXml(LOCALES.flatMap((locale) => PATHS.map((p) => localePath(locale, p)))),
	"llms.txt": llmsTxt(
		engines.map((e) => ({
			slug: e.slug,
			code: e.code,
			maker: e.maker,
			cars: e.cars,
			name: e.name,
			summary: e.summary,
			years: e.years,
			...(e.layout === "rotary"
				? {
						layout: `${e.rotors}-rotor rotary`,
						displacementCc: rotaryDisplacementCc(e.rotors, e, e.rotorWidthMm),
					}
				: {
						layout: `${e.layout === "v" ? "V" : `${e.layout} `}${e.cylinders}, bore ${e.boreMm} × stroke ${e.strokeMm} mm`,
						displacementCc: sweptCc(e),
					}),
		})),
	),
};
