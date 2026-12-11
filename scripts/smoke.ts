import { spawn, spawnSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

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
	{ path: "/api/health", status: 200, contains: '"ok":true' },
	{
		path: "/robots.txt",
		status: 200,
		contains: "Disallow: /",
		header: ["x-robots-tag", "noindex"],
	},
	{
		path: "/sitemap.xml",
		status: 200,
		contains: "https://enginebay.pavegy.workers.dev/engines/13b-rew",
		type: "application/xml",
	},
	{ path: "/og.png", status: 200, type: "image/png" },
	{ path: "/llms.txt", status: 200, contains: "/engines/13b-rew)", type: "text/plain" },
	{ path: "/dev/gallery", status: 404 },
	{ path: "/no-such-page", status: 404 },
];

const base = `http://localhost:${PORT}`;

const answers = async (): Promise<boolean> => {
	try {
		await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(2000) });
		return true;
	} catch {
		return false;
	}
};

if (await answers()) {
	throw new Error(`Something already answers on ${base}: stop it and run the smoke test again`);
}

const server = spawn("vp", ["preview", "--port", String(PORT), "--strictPort"], {
	stdio: ["ignore", "inherit", "inherit"],
	detached: true,
});
let exited = false;
server.on("exit", () => {
	exited = true;
});

// procps kill 4.0.4 misses negative group ids, so bash's builtin kill sends the signal:
// https://sources.debian.org/src/procps/2%3A4.0.4-9/debian/patches/kill_negative_pids
const signalGroup = (signal: "TERM" | "KILL" | "0"): boolean =>
	server.pid !== undefined &&
	spawnSync("bash", ["-c", 'kill -s "$1" -- "-$2"', "kill", signal, String(server.pid)], {
		stdio: "ignore",
	}).status === 0;

const stop = async (): Promise<void> => {
	const deadline = Date.now() + 3000;
	let alive = signalGroup("TERM");
	while (alive && Date.now() < deadline) {
		await sleep(100);
		alive = signalGroup("0");
	}
	if (alive) {
		signalGroup("KILL");
	}
};

const waitForServer = async (deadline: number): Promise<void> => {
	while (Date.now() < deadline && !exited) {
		if (await answers()) {
			return;
		}
		await sleep(250);
	}
	throw new Error(
		exited ? "vp preview exited before it answered" : `vp preview did not answer on ${base}`,
	);
};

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
	await waitForServer(Date.now() + 60_000);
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
