import { defineHead } from "void";
import { canonicalLink, pageMeta } from "../src/lib/head";

const TITLE = "Privacy";

export const head = defineHead((c) => ({
	title: TITLE,
	meta: pageMeta({
		title: TITLE,
		description:
			"What enginebay records about visits: no cookies, no accounts, no ads; anonymous page counts from Cloudflare Web Analytics.",
		url: c.req.url,
	}),
	link: canonicalLink(c.req.url),
}));
