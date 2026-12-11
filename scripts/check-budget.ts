import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { array, boolean, object, optional, parse, record, string } from "valibot";
import { jsCosts } from "../tools/budget/closure.ts";

const SHARED_KB = 100;
const PAGE_KB = 60;

const ManifestSchema = record(
	string(),
	object({
		file: string(),
		isEntry: optional(boolean()),
		isDynamicEntry: optional(boolean()),
		imports: optional(array(string())),
		dynamicImports: optional(array(string())),
	}),
);

const assets = ".cloudflare/output/v1/workers/default/assets";
const manifest = parse(
	ManifestSchema,
	JSON.parse(readFileSync(join(assets, ".vite/manifest.json"), "utf8")),
);
const size = (file: string) => gzipSync(readFileSync(join(assets, file))).length;
const { shared, pages } = jsCosts(manifest, size);

const kb = (bytes: number) => (bytes / 1024).toFixed(1);
const lines = [`shared: ${kb(shared)} KB (budget ${SHARED_KB} KB)`];
const failures: Array<string> = [];
if (shared > SHARED_KB * 1024) {
	failures.push(`shared JS is ${kb(shared)} KB`);
}
for (const { page, bytes } of pages) {
	lines.push(`${page}: +${kb(bytes)} KB (budget ${PAGE_KB} KB)`);
	if (bytes > PAGE_KB * 1024) {
		failures.push(`${page} adds ${kb(bytes)} KB`);
	}
}
console.log(lines.join("\n"));
if (failures.length > 0) {
	throw new Error(`Over the JS budget:\n- ${failures.join("\n- ")}`);
}
