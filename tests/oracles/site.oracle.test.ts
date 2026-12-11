import fc from "fast-check";
import { describe } from "vite-plus/test";
import { SITE_ORIGIN, canonicalUrl, sitemapXml } from "../../src/lib/site";
import { oracle } from "./oracle";

const segment = fc
	.string({
		unit: fc.constantFrom("a", "z", "0", "-", "_", ".", "~", "%41", "&", "'", "é"),
		minLength: 1,
		maxLength: 6,
	})
	.filter((s) => !/^\.+$/.test(s));
const path = fc.array(segment, { maxLength: 4 }).map((s) => `/${s.join("/")}`);
const origin = fc.constantFrom(
	"http://localhost",
	"http://localhost:4173",
	"https://pr-3-enginebay.pavegy.workers.dev",
	SITE_ORIGIN,
);
const suffix = fc.constantFrom("", "?a=1", "#top", "?q=x#y");

const encodePath = (p: string): string =>
	p
		.split("/")
		.map((s) => s.replaceAll(/[^A-Za-z0-9\-_.~%&']/gu, (c) => encodeURIComponent(c)))
		.join("/");

const locs = (xml: string): Array<string> =>
	[...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) =>
		(m[1] ?? "").replaceAll("&apos;", "'").replaceAll("&amp;", "&"),
	);

describe("site laws", () => {
	oracle({
		id: "WL1",
		law: "the canonical URL keeps the path and drops the origin, query and fragment",
		histories: fc.record({ origin, path, suffix }),
		run: (h) => canonicalUrl(`${h.origin}${h.path}${h.suffix}`),
		model: (h) => SITE_ORIGIN + encodePath(h.path),
		calibrations: [
			{ name: "the request's own origin", corrupt: (_e, h) => `${h.origin}${encodePath(h.path)}` },
			{ name: "a kept query", corrupt: (e, h) => `${e}${h.suffix}${h.suffix === "" ? "?" : ""}` },
		],
	});

	oracle({
		id: "WL2",
		law: "the sitemap lists each distinct path once, in order, under the site origin",
		histories: fc.array(path, { maxLength: 8 }),
		run: (h) => locs(sitemapXml(h)),
		model: (h) => h.filter((p, i) => h.indexOf(p) === i).map((p) => SITE_ORIGIN + p),
		calibrations: [
			{ name: "duplicates kept", corrupt: (e) => (e.length > 0 ? [...e, e[0] ?? ""] : ["x"]) },
			{ name: "relative locs", corrupt: (e) => e.map((u) => u.slice(SITE_ORIGIN.length) || "x") },
		],
	});
});
