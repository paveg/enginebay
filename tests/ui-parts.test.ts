import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import type { ReactNode } from "react";
// oxlint-disable-next-line import/no-namespace -- types only: every part, so a new part is checked without editing this file
import type * as Ui from "../src/ui";

const root = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(root, file), "utf8");

const parts = (index: string): Array<string> =>
	[...index.matchAll(/export\s*\{([^}]*)\}/g)].flatMap(([, names = ""]) =>
		names
			.split(",")
			.map((n) => n.trim())
			.filter((n) => n !== "" && !n.startsWith("type ")),
	);

type PropsOf<F> = F extends (props: infer P) => ReactNode ? P : never;
type PartTakingClassNameOrStyle = {
	[K in keyof typeof Ui]: [Extract<keyof PropsOf<(typeof Ui)[K]>, "className" | "style">] extends [
		never,
	]
		? never
		: K;
}[keyof typeof Ui];
const noPartTakesClassNameOrStyle: [PartTakingClassNameOrStyle] extends [never]
	? "none"
	: PartTakingClassNameOrStyle = "none";

describe("design-system parts", () => {
	const index = read("src/ui/index.ts");
	const gallery = read("pages/dev/gallery.dev.tsx");

	it("U1 exports every part file from src/ui/index.ts", () => {
		const files = readdirSync(join(root, "src/ui")).filter((f) => f.endsWith(".tsx"));
		expect(files.length).toBeGreaterThan(0);
		expect(files.filter((f) => !index.includes(`"./${f.replace(/\.tsx$/, "")}"`))).toEqual([]);
	});

	it("U2 shows every part in the dev gallery (pages/dev/gallery.dev.tsx)", () => {
		expect(parts(index).length).toBeGreaterThan(0);
		expect(parts(index).filter((name) => !new RegExp(`<${name}[\\s>/]`).test(gallery))).toEqual([]);
	});

	it("U3 calibration: reads value exports and skips type exports", () =>
		expect(parts('export { A, type AProps } from "./A";\nexport { B } from "./B";')).toEqual([
			"A",
			"B",
		]));

	it("U5 lets both section drawings drop their dimensions, and only with a boolean", () => {
		const off: Array<Ui.SectionDrawingProps["dimensions"]> = [false, true, undefined];
		// @ts-expect-error -- dimensions is a switch, not a list of which ones to draw
		const wrong: Ui.SectionDrawingProps["dimensions"] = ["bore"];
		expect([off, wrong].length).toBe(2);
	});

	it("U4 gives no part a className or style prop", () =>
		expect(noPartTakesClassNameOrStyle).toBe("none"));
});

describe("TitleBlock", () => {
	it("U6 lets a hyphenated value wrap after each hyphen, which WebKit will not do between digits", async () => {
		const { renderToStaticMarkup } = await import("react-dom/server");
		const { TitleBlock } = await import("../src/ui/TitleBlock");
		const { createElement } = await import("react");
		const html = renderToStaticMarkup(
			createElement(TitleBlock, { rows: [{ label: "Firing", value: "1-10-5" }] }),
		);
		expect(html).toContain("<dd");
		expect(html).toMatch(/1-<wbr\/?>10-<wbr\/?>5/);
	});
});
