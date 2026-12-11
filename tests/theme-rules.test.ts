import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vite-plus/test";

const root = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(root, file), "utf8");

const cssFiles = (dir: string): Array<string> =>
	readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
		.filter((file) => file.endsWith(".css"))
		.map((file) => join(dir, file));

type Declaration = { at: string; property: string; value: string };

const parse = (file: string, css: string): Array<Declaration> => {
	const text = css.replaceAll(/\/\*[\s\S]*?\*\//g, (c) => c.replaceAll(/[^\n]/g, " "));
	const out: Array<Declaration> = [];
	let line = 1;
	for (const [chunk, body = "", end] of text.matchAll(/([^{};]*)([{};])/g)) {
		const declaration = /^(\s*)([-\w]+)\s*:([\s\S]*)$/.exec(body);
		if (end !== "{" && declaration !== null) {
			const [, lead = "", property = "", value = ""] = declaration;
			const at = `${file}:${line + lead.split("\n").length - 1}`;
			out.push({ at, property: property.toLowerCase(), value: value.trim() });
		}
		line += chunk.split("\n").length - 1;
	}
	return out;
};

const declarations = (file: string) => parse(file, read(file));

const bareHovers = (file: string, css: string): Array<string> => {
	const text = css.replaceAll(/\/\*[\s\S]*?\*\//g, (c) => c.replaceAll(/[^\n]/g, " "));
	const open: Array<string> = [];
	const out: Array<string> = [];
	let line = 1;
	for (const [chunk, prelude = "", end] of text.matchAll(/([^{};]*)([{};])/g)) {
		if (end === "{") {
			const enclosed = open.some((p) => /@media[^{]*\(\s*hover\s*:\s*hover\s*\)/.test(p));
			if (/:hover\b/.test(prelude) && !enclosed) {
				const lead = /^\s*/.exec(prelude)?.[0] ?? "";
				out.push(`${file}:${line + lead.split("\n").length - 1}: ${prelude.trim()}`);
			}
			open.push(prelude);
		} else if (end === "}") {
			open.pop();
		}
		line += chunk.split("\n").length - 1;
	}
	return out;
};

const theme = read(join("src", "styles", "theme.css"));
const definitions = [...theme.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(
	([, name = "", value = ""]) => [name, value.trim()] as const,
);
const themeValues = new Map(definitions.toReversed());
const FINE_POINTER = "@media (hover: hover) and (pointer: fine) and (not (any-pointer: coarse))";

const NAMED_COLOURS =
	"aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen".split(
		" ",
	);
const RAW_COLOUR = new RegExp(
	String.raw`#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|(?<![\w-])(?:${NAMED_COLOURS.join("|")})(?![\w-])`,
	"i",
);
const RAW_NUMBER =
	/(?<![\w.#-])-?(?:\d*\.)?\d*[1-9]\d*(?:\.\d+)?(?:px|r?em|ch|ex|pt|pc|cm|mm|in|q|m?s)\b/i;
const SURFACE =
	/^(?:-[a-z]+-)?(?:background|border|box-shadow|outline|filter|backdrop-filter|clip-path|mask)/;
const HEIGHT = /^(?:min-|max-)?(?:height|block-size)$/;

const bare = (value: string) => value.replaceAll(/--[\w-]+/g, "--");
const varsIn = (value: string) => [...value.matchAll(/var\(\s*(--[\w-]+)\s*([,)])/g)];

const RULES = {
	colour: (d: Declaration) => RAW_COLOUR.test(bare(d.value)),
	number: (d: Declaration) => RAW_NUMBER.test(bare(d.value)),
	fontSize: (d: Declaration) =>
		(d.property === "font-size" && !/^var\(--text-[\w-]+\)$/.test(d.value)) ||
		(d.property === "font" && d.value !== "inherit"),
	unknownVar: (d: Declaration, file = "") =>
		varsIn(d.value).some(
			([, name = "", end]) => end === "," || (!themeValues.has(name) && !file.includes(`${name}:`)),
		),
	height: (d: Declaration) =>
		HEIGHT.test(d.property) &&
		varsIn(d.value).some(([, name = ""]) => !name.startsWith("--target")),
	surface: (d: Declaration) => SURFACE.test(d.property),
};

const styled = [...cssFiles("src"), ...cssFiles("pages")].filter(
	(file) => relative("src/styles", file) !== "theme.css",
);

const breaking = (files: Array<string>, rule: (d: Declaration, file: string) => boolean) =>
	files.flatMap((file) =>
		declarations(file).flatMap((d) =>
			rule(d, read(file)) ? [`${d.at}: ${d.property}: ${d.value}`] : [],
		),
	);

const one = (css: string) => {
	const [d] = parse("probe.css", `.a {\n\t${css};\n}`);
	if (d === undefined) {
		throw new Error(`no declaration in ${css}`);
	}
	return d;
};

const targets = (css: string) =>
	[...css.matchAll(/--target(?:-min)?\s*:\s*([\d.]+)px/g)].map(([, v = ""]) => Number(v));

const px = (name: string) => Number.parseFloat(themeValues.get(name) ?? "NaN");

describe("theme rules", () => {
	it("T1 keeps raw colours (hex, colour functions, named) in theme.css only", () =>
		expect(breaking(styled, RULES.colour)).toEqual([]));

	it("T2 sets font sizes only from the type scale, never with the font shorthand", () =>
		expect(breaking(styled, RULES.fontSize)).toEqual([]));

	it("T3 leaves surfaces to src/ui: pages draw no background, border, shadow, radius or filter", () =>
		expect(breaking(cssFiles("pages"), RULES.surface)).toEqual([]));

	it("T4 finds the stylesheets it checks", () => {
		expect(styled).toContain(join("src", "ui", "Button.module.css"));
		expect(cssFiles("pages")).toContain(join("pages", "layout.module.css"));
		expect(declarations(join("src", "ui", "Button.module.css")).length).toBeGreaterThan(5);
	});

	it("T6 writes lengths and durations only through theme.css values", () =>
		expect(breaking(styled, RULES.number)).toEqual([]));

	it("T7 uses only custom properties theme.css (or the same file) defines, without fallbacks", () =>
		expect(breaking(styled, RULES.unknownVar)).toEqual([]));

	it("T8 sizes heights with --target only, so controls stay tappable", () =>
		expect(breaking(styled, RULES.height)).toEqual([]));

	it("T11 puts :hover styles inside @media (hover: hover), since :hover sticks after a tap", () =>
		expect(styled.flatMap((file) => bareHovers(file, read(file)))).toEqual([]));

	it("T11 calibration: catches a bare or wrongly wrapped :hover, passes a wrapped one", () => {
		const bad = [
			".a:hover { color: var(--color-text); }",
			"@media (min-width: 48em) { .a:hover { color: var(--color-text); } }",
			"@media (hover: none) { .a:hover { color: var(--color-text); } }",
			".a { color: var(--color-text); }\n.b:hover { color: var(--color-text); }",
		];
		const good = [
			"@media (hover: hover) { .a:hover { color: var(--color-text); } }",
			"@media (hover: hover) and (pointer: fine) { .a { &:hover { opacity: 0.6; } } }",
			".a:focus-visible { outline: none; }",
		];
		expect(bad.filter((css) => bareHovers("p.css", css).length !== 1)).toEqual([]);
		expect(good.filter((css) => bareHovers("p.css", css).length !== 0)).toEqual([]);
		expect(bareHovers("p.css", "\n\n.b:hover {}")).toEqual(["p.css:3: .b:hover"]);
	});

	it("T10 shrinks targets below 44px only for a mouse, and never below 24px (WCAG 2.5.8)", () => {
		const start = theme.indexOf(FINE_POINTER);
		const end = theme.indexOf("}\n}", start);
		expect(start).toBeGreaterThan(-1);
		const fine = targets(theme.slice(start, end));
		expect(fine.length).toBeGreaterThan(0);
		expect(fine.filter((v) => v < 24)).toEqual([]);
		expect(targets(theme.slice(0, start) + theme.slice(end)).filter((v) => v < 44)).toEqual([]);
	});

	it("T9 keeps the scale readable and tappable: text >= 13px, --target 48px, --target-min >= 44px", () => {
		const sizes = [...themeValues.keys()].flatMap((n) => (n.startsWith("--text-") ? [px(n)] : []));
		expect(sizes.length).toBeGreaterThan(0);
		expect(sizes.filter((s) => !(s >= 13))).toEqual([]);
		expect(px("--target")).toBe(48);
		expect(px("--target-min")).toBeGreaterThanOrEqual(44);
	});

	describe("T5 calibration: each rule catches what it is for and passes a theme value", () => {
		const cases: Array<[keyof typeof RULES, Array<string>, Array<string>]> = [
			[
				"colour",
				["color: red", "color: #fff", "border-color: hwb(0 0% 0%)", "color: lab(50% 40 59)"],
				[
					"color: var(--color-text)",
					"background: color-mix(in srgb, var(--color-scrim) 50%, transparent)",
					"color: var(--color-red)",
				],
			],
			[
				"number",
				[
					"padding: 13px",
					"transition: all 123ms",
					"max-width: 40em",
					"gap: 0.5rem",
					"translate: -2px",
				],
				[
					"margin: 0",
					"inset: 0",
					"width: 100%",
					"min-height: 100dvh",
					"opacity: 0.6",
					"translate: -50% -50%",
				],
			],
			[
				"fontSize",
				[
					"font-size: 9px",
					"font: 9px/1 serif",
					"font-size: var(--text-body, 9px)",
					"font-size: var(--space-4)",
				],
				["font-size: var(--text-body)", "font: inherit", "font-weight: 700"],
			],
			[
				"unknownVar",
				["color: var(--color-nope)", "padding: var(--space-4, 1px)"],
				["color: var(--color-text)", "padding: var(--space-4) var(--space-2)"],
			],
			[
				"height",
				["min-height: var(--space-4)", "block-size: var(--text-body)"],
				["min-height: var(--target)", "height: 100%"],
			],
			[
				"surface",
				[
					"background: none",
					"border-radius: 0",
					"-webkit-box-shadow: none",
					"filter: none",
					"clip-path: none",
					"outline: none",
				],
				["color: var(--color-text)", "padding: 0"],
			],
		];
		for (const [rule, bad, good] of cases) {
			it(`T5 ${rule}`, () => {
				expect(bad.filter((css) => !RULES[rule](one(css)))).toEqual([]);
				expect(good.filter((css) => RULES[rule](one(css)))).toEqual([]);
			});
		}
		it("T5 parse: finds multi-line values and skips selectors and media queries", () =>
			expect(
				parse("p.css", "@media (min-width: 40em) {\n.a:hover {\n\tcolor:\n\t\tred;\n}\n}"),
			).toEqual([{ at: "p.css:3", property: "color", value: "red" }]));
		it("T5 unknownVar: a property the same file defines is known", () =>
			expect(RULES.unknownVar(one("color: var(--local)"), ".a { --local: 1; }")).toBe(false));
	});
});
