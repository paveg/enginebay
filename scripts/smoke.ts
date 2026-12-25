import { readdirSync } from "node:fs";
import { startPreview } from "./preview.ts";

type Expectation = {
	path: string;
	status: number;
	method?: "GET" | "PUT";
	contains?: string;
	type?: string;
	header?: [name: string, value: string];
};

const PORT = 4173;
const EXPECTATIONS: ReadonlyArray<Expectation> = [
	{
		path: "/",
		status: 200,
		contains: "flat-six-993",
		header: ["content-security-policy", "frame-ancestors 'none'"],
	},
	{ path: "/engines/flat-six-993", status: 200, contains: "Parts list" },
	{
		path: "/robots.txt",
		status: 200,
		contains: "Sitemap: https://enginebay.pavegy.workers.dev/sitemap.xml",
		type: "text/plain",
	},
	{
		path: "/sitemap.xml",
		status: 200,
		contains: "https://enginebay.pavegy.workers.dev/engines/13b-rew",
		type: "application/xml",
	},
	{ path: "/ja", status: 200, contains: 'hreflang="en"' },
	{ path: "/ja/engines/flat-six-993", status: 200, contains: "部品表" },
	{
		path: "/sitemap.xml",
		status: 200,
		contains: "https://enginebay.pavegy.workers.dev/ja/engines/13b-rew",
		type: "application/xml",
	},
	{ path: "/privacy", status: 200, contains: "Cloudflare Web Analytics" },
	{ path: "/ja/privacy", status: 200, contains: "Cloudflare Web Analytics" },
	{ path: "/licenses", status: 200, contains: "three" },
	{ path: "/og.png", status: 200, type: "image/png" },
	{ path: "/llms.txt", status: 200, contains: "/engines/13b-rew)", type: "text/plain" },
	{ path: "/dev/gallery", status: 404 },
	...readdirSync("dist/client/assets").map((file): Expectation => ({
		path: `/assets/${file}`,
		status: 200,
		header: ["cache-control", "public, max-age=31536000, immutable"],
	})),
	{
		path: "/assets/gone.js",
		status: 404,
		header: ["cache-control", "public, max-age=0, must-revalidate"],
	},
	{ path: "/no-such-page", status: 404, contains: '<meta name="robots" content="noindex"' },
];

const { base, stop } = await startPreview(PORT);

const check = async (e: Expectation): Promise<string | null> => {
	const { path, status, method = "GET", contains, type, header } = e;
	const init: RequestInit = { method, redirect: "manual", signal: AbortSignal.timeout(30_000) };
	if (method !== "GET") {
		init.headers = { "content-type": "application/json" };
		init.body = '{"text":"smoke"}';
	}
	const response = await fetch(`${base}${path}`, init);
	const body = await response.text();
	if (response.status !== status) {
		return `${method} ${path}: status ${response.status}, expected ${status}`;
	}
	if (header !== undefined && response.headers.get(header[0]) !== header[1]) {
		return `${path}: ${header[0]} is ${response.headers.get(header[0])}, expected ${header[1]}`;
	}
	if (contains !== undefined && !body.includes(contains)) {
		return `${path}: body lacks ${contains}`;
	}
	const contentType = response.headers.get("content-type") ?? "";
	if (type !== undefined && !contentType.startsWith(type)) {
		return `${path}: content-type ${contentType}, expected ${type}`;
	}
	return null;
};

try {
	const failures = (
		await Promise.all(
			EXPECTATIONS.map((e) => check(e).catch((error: unknown) => `${e.path}: ${String(error)}`)),
		)
	).filter((f) => f !== null);
	console.log(
		`smoke: ${EXPECTATIONS.length - failures.length}/${EXPECTATIONS.length} paths as expected`,
	);
	if (failures.length > 0) {
		throw new Error(`Smoke test failed:\n- ${failures.join("\n- ")}`);
	}
} finally {
	await stop();
}
