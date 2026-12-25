import { appendFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runnerImport } from "vite-plus";

const OUT = "dist/client";

const { module } = await runnerImport<{ siteFiles: Record<string, string> }>(
	"./src/site-files.ts",
	{ configFile: false, logLevel: "error" },
);
for (const [file, text] of Object.entries(module.siteFiles)) {
	writeFileSync(join(OUT, file), text);
}

// A rule for /assets/* would also mark its 404s immutable, so each hashed file gets its own:
// https://developers.cloudflare.com/workers/static-assets/headers/
appendFileSync(
	join(OUT, "_headers"),
	readdirSync(join(OUT, "assets"))
		.map((file) => `\n/assets/${file}\n  Cache-Control: public, max-age=31536000, immutable\n`)
		.join(""),
);
