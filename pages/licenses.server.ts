import { defineHead } from "void";
import { proseHead } from "../src/lib/head";

const PAGE = {
	en: {
		title: "Licences",
		description:
			"enginebay's own license and the open-source packages and fonts the site is built with.",
	},
	ja: {
		title: "ライセンス",
		description:
			"enginebay 自身のライセンスと、サイトを構成するオープンソースのパッケージ・フォント。",
	},
};

export const head = defineHead((c) => proseHead(PAGE, c.req.url));
