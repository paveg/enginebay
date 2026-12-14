import { SITE_ORIGIN } from "../lib/site";

export const LOCALES = ["en", "ja"] as const;
export type Locale = (typeof LOCALES)[number];

const JA = "/ja";

export const localeOf = (pathname: string): Locale =>
	pathname === JA || pathname.startsWith(`${JA}/`) ? "ja" : "en";

export const basePath = (pathname: string): string =>
	localeOf(pathname) === "ja" ? pathname.slice(JA.length) || "/" : pathname;

export const localePath = (locale: Locale, path: string): string => {
	if (locale === "en") {
		return path;
	}
	return path === "/" ? JA : `${JA}${path}`;
};

export const PAGES = {
	en: { home: "/", privacy: "/privacy", licenses: "/licenses" },
	ja: { home: "/ja", privacy: "/ja/privacy", licenses: "/ja/licenses" },
} as const;

export const enginePath = (locale: Locale, slug: string) =>
	locale === "en" ? (`/engines/${slug}` as const) : (`/ja/engines/${slug}` as const);

export const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", ja: "日本語" };

export const OG_LOCALES: Record<Locale, string> = { en: "en_GB", ja: "ja_JP" };

export const alternateLinks = (
	pathname: string,
): Array<{ rel: "alternate"; hreflang: string; href: string }> => {
	const base = basePath(pathname);
	return [
		...LOCALES.map((locale) => ({
			rel: "alternate" as const,
			hreflang: locale,
			href: `${SITE_ORIGIN}${localePath(locale, base)}`,
		})),
		{ rel: "alternate", hreflang: "x-default", href: `${SITE_ORIGIN}${base}` },
	];
};
