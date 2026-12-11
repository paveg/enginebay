import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";

const root = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(root, file), "utf8");

describe("deploy config", () => {
	it("C1 names the Worker the same in void.config.ts and infra/ (Access protects that name)", () => {
		const names = [
			/cloudflare:\s*\{\s*name:\s*"([^"]+)"/.exec(read("void.config.ts"))?.[1],
			/variable "worker_name"[^}]*default\s*=\s*"([^"]+)"/.exec(read("infra/variables.tf"))?.[1],
			/worker_name\s*=\s*"([^"]+)"/.exec(read("infra/terraform.tfvars.example"))?.[1],
		];
		expect(names[0]).toBeTypeOf("string");
		expect(new Set(names)).toEqual(new Set([names[0]]));
	});
});
