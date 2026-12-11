import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";

const root = join(import.meta.dirname, "..");

describe("README", () => {
	it("RM1 links every engine in engines/ from the README's engine table", () => {
		const readme = readFileSync(join(root, "README.md"), "utf8");
		const slugs = readdirSync(join(root, "engines"))
			.filter((f) => f.endsWith(".json"))
			.map((f) => f.replace(/\.json$/, ""));
		expect(slugs.filter((s) => !readme.includes(`/engines/${s})`))).toEqual([]);
	});
});
