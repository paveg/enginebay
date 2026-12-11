import { defineHead } from "void";
import { canonicalLink, pageMeta } from "../src/lib/head";

const TITLE = "Licences";

export const head = defineHead((c) => ({
	title: TITLE,
	meta: pageMeta({
		title: TITLE,
		description:
			"enginebay's own license and the open-source packages and fonts the site is built with.",
		url: c.req.url,
	}),
	link: canonicalLink(c.req.url),
}));
