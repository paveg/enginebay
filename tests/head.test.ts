import { describe, expect, it } from "vite-plus/test";
import { DESCRIPTION_MAX, canonicalLink, pageMeta, proseHead } from "../src/lib/head";
import { SITE_IMAGE, SITE_ORIGIN } from "../src/lib/site";

const page = {
	title: "Notes",
	description: "All notes",
	url: "http://localhost/engines/fa20?tab=parts",
	image: "https://example.com/og/fa20.png",
};

const content = (tags: ReturnType<typeof pageMeta>, key: string) =>
	tags.find((t) => ("name" in t ? t.name : t.property) === key)?.content;

describe("pageMeta", () => {
	it("H1 sets the Open Graph tags from the page", () => {
		const tags = pageMeta(page);
		expect(content(tags, "og:title")).toBe("Notes");
		expect(content(tags, "og:url")).toBe(`${SITE_ORIGIN}/engines/fa20`);
		expect(content(tags, "og:site_name")).toBe("enginebay");
		expect(content(tags, "og:image")).toBe("https://example.com/og/fa20.png");
		expect(content(tags, "og:type")).toBe("website");
		expect(content(tags, "og:image:width")).toBe("1200");
		expect(content(tags, "og:image:height")).toBe("630");
		expect(content(tags, "twitter:card")).toBe("summary_large_image");
	});
	it("H4 falls back to the site's card when the page has no image", () => {
		const tags = pageMeta({ title: "Engines", description: "All", url: "http://localhost/" });
		expect(content(tags, "og:image")).toBe(SITE_IMAGE);
		expect(content(tags, "og:url")).toBe(`${SITE_ORIGIN}/`);
		expect(content(tags, "twitter:card")).toBe("summary_large_image");
	});
	it("H2 shortens the description to the preview limit in both places", () => {
		const tags = pageMeta({ ...page, description: "word ".repeat(100) });
		const description = content(tags, "description") ?? "";
		expect(Array.from(description).length).toBeLessThanOrEqual(DESCRIPTION_MAX);
		expect(description.endsWith("…")).toBe(true);
		expect(content(tags, "og:description")).toBe(description);
	});
	it("H3 uses name for description and twitter, property for og", () => {
		const tags = pageMeta(page);
		expect(tags.filter((t) => "name" in t).map((t) => ("name" in t ? t.name : ""))).toEqual([
			"description",
			"twitter:card",
		]);
	});
});

describe("canonicalLink", () => {
	it("H5 points the canonical link at the production origin without query or fragment", () => {
		expect(canonicalLink("http://localhost:4173/engines/fa20?tab=1#parts")).toEqual([
			{ rel: "canonical", href: `${SITE_ORIGIN}/engines/fa20` },
		]);
	});
	it("H6 marks engine pages as articles", () => {
		expect(content(pageMeta({ ...page, type: "article" }), "og:type")).toBe("article");
	});
});

describe("proseHead", () => {
	const pages = {
		en: { title: "Privacy", description: "No cookies." },
		ja: { title: "プライバシー", description: "Cookie は使わない。" },
	};
	it("H7 picks the page's language from its path and points the canonical link at that page", () => {
		const ja = proseHead(pages, "http://localhost:4173/ja/privacy");
		expect(ja.title).toBe("プライバシー");
		expect(content(ja.meta, "description")).toBe("Cookie は使わない。");
		expect(ja.link).toEqual([{ rel: "canonical", href: `${SITE_ORIGIN}/ja/privacy` }]);
		expect(proseHead(pages, "http://localhost:4173/privacy").title).toBe("Privacy");
	});
});
