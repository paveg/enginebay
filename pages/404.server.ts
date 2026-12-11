import { defineHead } from "void";

export const head = defineHead(() => ({
	title: "Not found",
	meta: [{ name: "robots", content: "noindex" }],
}));
