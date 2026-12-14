import { defineHead } from "void";
import { proseHead } from "../src/lib/head";

const PAGE = {
	en: {
		title: "Privacy",
		description:
			"What enginebay records about visits: no cookies, no accounts, no ads; anonymous page counts from Cloudflare Web Analytics.",
	},
	ja: {
		title: "プライバシー",
		description:
			"enginebay が訪問について記録すること。Cookie・アカウント・広告はなく、Cloudflare Web Analytics による匿名の閲覧数だけを数える。",
	},
};

export const head = defineHead((c) => proseHead(PAGE, c.req.url));
