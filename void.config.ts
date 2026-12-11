import { defineConfig } from "void/config";

export default defineConfig({
	output: "static",
	routing: { typedRoutes: true, isr: false },
	cloudflare: { name: "enginebay" },
	worker: { compatibility_date: "2026-03-24" },
	head: {
		titleTemplate: "%s · enginebay",
		htmlAttrs: { lang: "en" },
		link: [{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" }],
		meta: [
			{ charset: "utf8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ name: "theme-color", content: "#f4f2ec" },
			{ name: "google-site-verification", content: "b3J7g0_DLhlIo52GbPtzXJO2UUz9hbBLBFzBp9DApPY" },
		],
	},
});
