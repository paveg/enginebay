import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { object, optional, parse, record, string, union } from "valibot";

export type Notice = { name: string; license: string; url: string };

const root = join(import.meta.dirname, "..");
export const NOTICES_FILE = join(root, "src/licenses/notices.json");
const CLIENT_RUNTIME_DEV_DEPENDENCIES = ["@void/react"];

const manifestSchema = object({
	license: optional(string()),
	repository: optional(union([string(), object({ url: string() })])),
	dependencies: optional(record(string(), string())),
});

type Manifest = ReturnType<typeof manifest>;

const manifest = (dir: string) =>
	parse(manifestSchema, JSON.parse(readFileSync(join(dir, "package.json"), "utf8")));

const repoUrl = (m: Manifest): string => {
	const raw = typeof m.repository === "string" ? m.repository : (m.repository?.url ?? "");
	return raw.replace(/^git\+/, "").replace(/\.git$/, "");
};

export const notices = (): Array<Notice> => {
	const names = [
		...Object.keys(manifest(root).dependencies ?? {}),
		...CLIENT_RUNTIME_DEV_DEPENDENCIES,
	].toSorted();
	return names.map((name) => {
		const m = manifest(join(root, "node_modules", name));
		return { name, license: m.license ?? "UNKNOWN", url: repoUrl(m) };
	});
};

if (import.meta.main) {
	writeFileSync(NOTICES_FILE, `${JSON.stringify(notices(), null, "\t")}\n`);
}
