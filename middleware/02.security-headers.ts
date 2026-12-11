import { defineMiddleware } from "void";

export default defineMiddleware(async (c, next) => {
	await next();
	c.header("Content-Security-Policy", "frame-ancestors 'none'");
	c.header("X-Frame-Options", "DENY");
	c.header("X-Content-Type-Options", "nosniff");
	c.header("Referrer-Policy", "strict-origin-when-cross-origin");
});
