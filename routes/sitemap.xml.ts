import { defineHandler } from "void";
import { engines } from "../src/engines";
import { sitemapXml } from "../src/lib/site";

export const GET = defineHandler((c) =>
	c.body(
		sitemapXml(["/", ...engines.map((e) => `/engines/${e.slug}`), "/privacy", "/licenses"]),
		200,
		{
			"Content-Type": "application/xml; charset=utf-8",
		},
	),
);
