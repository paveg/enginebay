import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { SITE_ORIGIN } from "../src/lib/site";

const root = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(root, file), "utf8");

const billed = (config: string) => /"(main|run_worker_first)"\s*:/.test(config);

describe("deploy config", () => {
	it("C1 names the Worker the same in deploy/ and infra/ (Access protects that name)", () => {
		const names = [
			/"name":\s*"([^"]+)"/.exec(read("deploy/wrangler.jsonc"))?.[1],
			/variable "worker_name"[^}]*default\s*=\s*"([^"]+)"/.exec(read("infra/variables.tf"))?.[1],
			/worker_name\s*=\s*"([^"]+)"/.exec(read("infra/terraform.tfvars.example"))?.[1],
		];
		expect(names[0]).toBeTypeOf("string");
		expect(new Set(names)).toEqual(new Set([names[0]]));
	});
	it("C2 deploys files only: a Worker script or run_worker_first would bill every request", () => {
		expect(billed('{ "main": "../dist/ssr/index.js" }')).toBe(true);
		expect(billed('{ "assets": { "run_worker_first": ["/api/*"] } }')).toBe(true);
		expect(billed(read("deploy/wrangler.jsonc"))).toBe(false);
	});
	it("C3 keeps previews of the production host out of search", () => {
		const preview = SITE_ORIGIN.replace("https://", "https://:preview-");
		expect(read("public/_headers")).toContain(`${preview}/*\n  X-Robots-Tag: noindex\n`);
	});
});
