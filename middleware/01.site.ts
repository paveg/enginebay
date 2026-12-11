import { defineMiddleware } from "void";
import { isProduction } from "../src/lib/site";

const token: unknown = import.meta.env.VITE_CF_BEACON_TOKEN;
const BEACON_TOKEN = typeof token === "string" ? token : "";

export default defineMiddleware(async (c, next) => {
	if (BEACON_TOKEN !== "") {
		c.set("headDefaults", {
			...c.get("headDefaults"),
			script: [
				{
					src: "https://static.cloudflareinsights.com/beacon.min.js",
					defer: "",
					"data-cf-beacon": JSON.stringify({ token: BEACON_TOKEN }),
				},
			],
		});
	}
	await next();
	if (!isProduction(c.req.url)) {
		c.header("X-Robots-Tag", "noindex");
	}
});
