import { spawn, spawnSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

export type Preview = { base: string; stop: () => Promise<void> };

export const startPreview = async (port: number): Promise<Preview> => {
	const base = `http://localhost:${port}`;
	const answers = async (): Promise<boolean> => {
		try {
			await fetch(base, { signal: AbortSignal.timeout(2000) });
			return true;
		} catch {
			return false;
		}
	};

	if (await answers()) {
		throw new Error(`Something already answers on ${base}: stop it and run the check again`);
	}

	const server = spawn(
		"wrangler",
		["dev", "--config", "deploy/wrangler.jsonc", "--port", String(port)],
		{
			stdio: ["ignore", "ignore", "inherit"],
			detached: true,
		},
	);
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

	const deadline = Date.now() + 60_000;
	while (Date.now() < deadline && !exited) {
		if (await answers()) {
			return { base, stop };
		}
		await sleep(250);
	}
	await stop();
	throw new Error(
		exited ? "wrangler dev exited before it answered" : `wrangler dev did not answer on ${base}`,
	);
};
