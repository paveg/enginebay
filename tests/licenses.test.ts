import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { NOTICES_FILE, notices } from "../scripts/licenses";

describe("third-party notices", () => {
	it("LI1 lists every runtime package with its license and repository (run `bun run licenses`)", () => {
		expect(JSON.parse(readFileSync(NOTICES_FILE, "utf8"))).toEqual(notices());
	});
	it("LI2 knows the license of every listed package", () => {
		expect(notices().filter((n) => n.license === "UNKNOWN" || n.url === "")).toEqual([]);
	});
});
