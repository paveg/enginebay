import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";

const root = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(root, file), "utf8");
const tracked = (): Array<string> =>
	execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
		cwd: root,
		encoding: "utf8",
	})
		.split("\n")
		.filter(Boolean);

const HASH_COMMENTED = /(?:\.(?:sh|ya?ml|toml|tf|env)|\.gitignore)$/;
const DIRECTIVE = /^(?:!|\s*shellcheck\s)/;
const CITES_A_SOURCE = /https:\/\/\S/;

const hashComments = (text: string): Array<{ line: number; text: string }> => {
	const blocks: Array<{ line: number; end: number; text: string }> = [];
	for (const [index, source] of text.split("\n").entries()) {
		const body = /^\s*#(.*)$/.exec(source)?.[1];
		if (body === undefined || DIRECTIVE.test(body)) {
			continue;
		}
		const last = blocks.at(-1);
		if (last?.end === index) {
			last.end = index + 1;
			last.text += ` ${body}`;
		} else {
			blocks.push({ line: index + 1, end: index + 1, text: body });
		}
	}
	return blocks;
};

const cssComments = (text: string): Array<{ line: number; text: string }> =>
	[...text.matchAll(/\/\*([\s\S]*?)\*\//g)].map((match) => ({
		line: text.slice(0, match.index).split("\n").length,
		text: match[1] ?? "",
	}));

const uncited = (file: string, text: string): Array<string> =>
	(file.endsWith(".css") ? cssComments(text) : hashComments(text))
		.filter((comment) => !CITES_A_SOURCE.test(comment.text))
		.map((comment) => `${file}:${comment.line}`);

const VOID_BLOCK = /<!--injected-by-void[\s\S]*?<!--\/injected-by-void-->/;
const AGENTS_MD_BUDGET = 1024;

describe("comments outside TypeScript (app/no-comments covers .ts and .tsx)", () => {
	it("CM1 keeps a comment only when it cites the source that forces the code", () => {
		const files = tracked().filter((file) => file.endsWith(".css") || HASH_COMMENTED.test(file));
		expect(files.length).toBeGreaterThan(0);
		expect(
			files.flatMap((file) => uncited(file, read(file))),
			"Delete these comments and say it in code (a name, a function, a check). Keep one only to cite the tool, vendor or standard that forces the code, with its https:// link.",
		).toEqual([]);
	});

	it("CM2 calibrations: narration fails, a cited block and directives pass", () => {
		expect(uncited("a.sh", "#!/usr/bin/env bash\n# runs the thing\nrun")).toEqual(["a.sh:2"]);
		expect(uncited("a.yml", "a: 1\n  # step one\n  # step two\n")).toEqual(["a.yml:2"]);
		expect(uncited("a.sh", "# shellcheck source=/dev/null\n. ./x")).toEqual([]);
		expect(uncited("a.tf", "# Preview URLs:\n# https://developers.cloudflare.com/x\n")).toEqual([]);
		expect(uncited("a.tf", "# https://a.dev\n\n# narration\n")).toEqual(["a.tf:3"]);
		expect(uncited("a.yml", "uses: a/b@0123 # v1.2.3\n")).toEqual([]);
		expect(uncited("a.css", "a {\n\t/* Type scale. */\n}")).toEqual(["a.css:2"]);
		expect(uncited("a.css", "/* WCAG: https://www.w3.org/x */")).toEqual([]);
	});
});

describe("agent-facing prose", () => {
	it(`AP1 keeps AGENTS.md (outside Void's own block) within ${AGENTS_MD_BUDGET} bytes`, () => {
		const own = new TextEncoder().encode(read("AGENTS.md").replace(VOID_BLOCK, "")).length;
		expect(
			own,
			"AGENTS.md holds only what no check can. Turn the new rule into a lint, type or test (the add-a-check skill), then delete the prose.",
		).toBeLessThanOrEqual(AGENTS_MD_BUDGET);
	});

	it("AP2 has one instruction file: CLAUDE.md only points at AGENTS.md", () => {
		expect(read("CLAUDE.md")).toBe("@AGENTS.md\n");
		expect(
			tracked().filter(
				(file) =>
					/(?:^|\/)(?:AGENTS|CLAUDE)\.md$/.test(file) && !["AGENTS.md", "CLAUDE.md"].includes(file),
			),
			"Put a rule in a check, or in AGENTS.md when no check can hold it.",
		).toEqual([]);
		expect(tracked().filter((file) => /^\.cursor\/rules\//.test(file))).toEqual([]);
	});
});
