import { join } from "node:path";
import { describe, it } from "vite-plus/test";
import { RuleTester } from "vite-plus/lint/plugins-dev";
import plugin from "./app-rules";

RuleTester.describe = describe;
RuleTester.it = it;

const repo = (file: string) => join(import.meta.dirname, "..", "..", file);

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "tsx" } } });
const rule = (name: string) => {
	const found = plugin.rules[name];
	if (found === undefined) {
		throw new Error(`no rule ${name}`);
	}
	return found;
};

tester.run("L1 no-class", rule("no-class"), {
	valid: ["const make = () => ({ a: 1 });", "type Point = { x: number };"],
	invalid: [
		{ code: "class A {}", errors: [{ messageId: "noClass" }] },
		{ code: "const B = class {};", errors: [{ messageId: "noClass" }] },
	],
});

tester.run("L2 base-ui-only-in-ui", rule("base-ui-only-in-ui"), {
	valid: [
		{
			code: 'import { Dialog } from "@base-ui/react/dialog";',
			filename: repo("src/ui/Dialog.tsx"),
		},
		{ code: 'export { Dialog } from "@base-ui/react/dialog";', filename: repo("src/ui/index.ts") },
		{ code: 'import { Button } from "../src/ui";', filename: repo("pages/index.tsx") },
		{ code: "export const a = 1;", filename: repo("pages/index.tsx") },
		{ code: "const m = import(name);", filename: repo("pages/index.tsx") },
	],
	invalid: [
		...[
			'import { Dialog } from "@base-ui/react/dialog";',
			'export { Dialog as Raw } from "@base-ui/react/dialog";',
			'export * from "@base-ui/react/dialog";',
			'const m = import("@base-ui/react/dialog");',
		].map((code) => ({ code, filename: repo("pages/index.tsx"), errors: [{ messageId: "wrap" }] })),
		{
			code: 'import { Popover } from "@base-ui/react/popover";',
			filename: repo("pages/src/ui/raw.ts"),
			errors: [{ messageId: "wrap" }],
		},
	],
});

tester.run("L3 arrow-components", rule("arrow-components"), {
	valid: [
		{ code: "const Page = () => null;", filename: repo("pages/a.tsx") },
		{ code: "function helper() { return 1; }", filename: repo("pages/a.tsx") },
		{ code: "const helper = function () { return 1; };", filename: repo("pages/a.tsx") },
		{ code: "const [A] = [function () {}];", filename: repo("pages/a.tsx") },
		{ code: "function Upper() { return 1; }", filename: repo("src/lib/a.ts") },
	],
	invalid: [
		{
			code: "export default function Page() { return null; }",
			filename: repo("pages/a.tsx"),
			errors: [{ messageId: "arrow", data: { name: "Page" } }],
		},
		{
			code: "export default function () { return null; }",
			filename: repo("pages/a.tsx"),
			errors: [{ messageId: "arrow", data: { name: "Page" } }],
		},
		{
			code: "const Legacy = function () { return null; };",
			filename: repo("pages/a.tsx"),
			errors: [{ messageId: "arrow", data: { name: "Legacy" } }],
		},
		{
			code: "const x = function Named() { return null; };",
			filename: repo("pages/a.tsx"),
			errors: [{ messageId: "arrow", data: { name: "Named" } }],
		},
	],
});

tester.run("L4 no-use-effect", rule("no-use-effect"), {
	valid: [
		"useMemo(() => 1, []);",
		"const x = useDisclosure();",
		"obj.run();",
		"fns[0]();",
		'import { useEffect } from "react";',
		'import { useMemo as memo } from "react";',
		"const { useMemo } = React;",
		"const o = { useEffect: 1 };",
		"export { useMemo };",
		"a[b]();",
	],
	invalid: [
		{
			code: "useEffect(() => {}, []);",
			errors: [{ messageId: "effect", data: { name: "useEffect" } }],
		},
		{
			code: "React.useLayoutEffect(() => {});",
			errors: [{ messageId: "effect", data: { name: "useLayoutEffect" } }],
		},
		{ code: "useInsertionEffect(() => {});", errors: [{ messageId: "effect" }] },
		{
			code: 'import { useEffect as onMount } from "react";',
			errors: [{ messageId: "effect", data: { name: "useEffect" } }],
		},
		{ code: "const effect = React.useEffect;", errors: [{ messageId: "effect" }] },
		{ code: 'React["useInsertionEffect"](() => {});', errors: [{ messageId: "effect" }] },
		{ code: "const { useLayoutEffect: layout } = React;", errors: [{ messageId: "effect" }] },
		{ code: 'export { useEffect } from "react";', errors: [{ messageId: "effect" }] },
	],
});

tester.run("L5 disable-needs-reason", rule("disable-needs-reason"), {
	valid: [
		"// oxlint-disable-next-line app/no-use-effect -- syncs the document title\nf();",
		"/* eslint-disable no-console -- CLI output */",
		"// a comment that mentions oxlint-disable later",
	],
	invalid: [
		{
			code: "// oxlint-disable-next-line app/no-use-effect\nf();",
			errors: [{ messageId: "reason" }],
		},
		{ code: "/* eslint-disable no-console */", errors: [{ messageId: "reason" }] },
		{ code: "// oxlint-disable-line foo --\nf();", errors: [{ messageId: "reason" }] },
	],
});

tester.run("L6 no-inline-style", rule("no-inline-style"), {
	valid: ['<p className="a" />;', "<p {...props} />;"],
	invalid: [{ code: "<p style={{ color: 'red' }} />;", errors: [{ messageId: "module" }] }],
});

tester.run("L7 validated-body", rule("validated-body"), {
	valid: ["c.req.param();", "c.json({});", "res.json();", "c.req[name]();", "json();"],
	invalid: [
		...["json", "text", "formData", "parseBody", "arrayBuffer", "blob"].map((name) => ({
			code: `await c.req.${name}();`,
			errors: [{ messageId: "validator", data: { name } }],
		})),
		{ code: 'await c.req["json"]();', errors: [{ messageId: "validator" }] },
	],
});

tester.run("L8 page-default-export-only", rule("page-default-export-only"), {
	valid: [
		{ code: "const P = () => null;\nexport default P;", filename: repo("pages/a.tsx") },
		{ code: "export type Props = { a: 1 };", filename: repo("pages/a.tsx") },
		{ code: 'export type { Props } from "./a.server";', filename: repo("pages/b.tsx") },
		{ code: 'export type * from "./a.server";', filename: repo("pages/b.tsx") },
		{ code: "export const a = 1;", filename: repo("pages/a.server.ts") },
		{ code: "export const a = 1;", filename: repo("src/ui/a.tsx") },
	],
	invalid: [
		{ code: "export const Second = () => null;", filename: repo("pages/a.tsx") },
		{ code: 'export { x } from "./x";', filename: repo("pages/a.tsx") },
		{ code: 'export * from "./x";', filename: repo("pages/dev/a.tsx") },
	].map((c) => ({ ...c, errors: [{ messageId: "only" }] })),
});

tester.run("L9 test-ids", rule("test-ids"), {
	valid: [
		{ code: 'it("S1 keeps text", f);', filename: repo("tests/a.test.ts") },
		{ code: 'test("SL12b holds", f);', filename: repo("tests/a.test.ts") },
		{ code: "it(`${id} law`, f);", filename: repo("tests/a.test.ts") },
		{ code: 'describe("summarize", f);', filename: repo("tests/a.test.ts") },
		{ code: 'it("no id", f);', filename: repo("tests/oracle.ts") },
		{ code: 'run("no id", f);', filename: repo("tests/a.test.ts") },
	],
	invalid: [
		{ code: 'it("has no prefix id", f);', filename: repo("tests/a.test.ts") },
		{ code: 'it.only("s1 lower", f);', filename: repo("tests/a.test.ts") },
		{ code: 'test("S1", f);', filename: repo("tools/a.test.tsx") },
	].map((c) => ({ ...c, errors: [{ messageId: "id" }] })),
});

tester.run("L10 disable-needs-reason: mutation directives", rule("disable-needs-reason"), {
	valid: [
		"// mutator-disable-next-line: both branches return the same empty list\nf();",
		"// mutator-disable-next-line StringLiteral: the label is never compared\nf();",
		"// Stryker disable next-line all: equivalent, the loop bound is never reached\nf();",
		"// mentions mutator-disable in passing",
	],
	invalid: [
		"// mutator-disable-next-line\nf();",
		"f(); // mutator-disable-line",
		"// mutator-disable ArithmeticOperator\nf();\n// mutator-enable",
		"// Stryker disable next-line all\nf();",
		"// mutator-disable-next-line:\nf();",
	].map((code) => ({ code, errors: [{ messageId: "equivalent" }] })),
});

tester.run("L11 action-checks-method", rule("action-checks-method"), {
	valid: [
		{
			code: 'export const action = h(async (c) => { if (c.req.method !== "POST") throw e; });',
			filename: repo("pages/a.server.ts"),
		},
		{
			code: "export const action = h(async ({ req }) => { if (req.method !== 'POST') throw e; }); const x = { req };",
			filename: repo("pages/a.server.ts"),
		},
		{ code: "export const loader = h(async () => ({}));", filename: repo("pages/a.server.ts") },
		{ code: "const action = h(async () => {});", filename: repo("pages/a.server.ts") },
		{ code: "export const action = h(async () => {});", filename: repo("routes/api/a.ts") },
	],
	invalid: [
		{ code: "export const action = h(async (c) => { await save(c); });" },
		{ code: "export function action(c) { return c.req.url; }" },
		{ code: "export const action = h(async (c) => c.method);" },
		{ code: "export const action = h(async (c) => c.req.path);\nconst m = res.method;" },
	].map((c) => ({ ...c, filename: repo("pages/b.server.ts"), errors: [{ messageId: "method" }] })),
});

tester.run("L12 no-comments", rule("no-comments"), {
	valid: [
		"// oxlint-disable-next-line no-console -- CLI output\nf();",
		"/* eslint-enable no-console */",
		"// mutator-disable-next-line: both branches return []\nf();",
		"// Stryker restore all",
		"// @ts-expect-error the fixture is malformed on purpose\nf();",
		"// prettier-ignore\nconst m = [1,0];",
		"const a = /* @__PURE__ */ f();",
		"import(/* @vite-ignore */ url);",
		'/// <reference types="vite/client" />',
		"// Eager plugins clear the build: https://viteplus.dev/guide/troubleshooting\nf();",
		"/**\n * WCAG 1.4.11: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast\n */\nf();",
	],
	invalid: [
		"// Shortens text for a preview.\nf();",
		"/** The only button. */\nconst Button = () => null;",
		"f(); // the text is trimmed",
		"/*\n * Design values.\n */",
		"// const old = f();",
		"// see http://example.com\nf();",
		"// https:// is a scheme\nf();",
		"// TODO: remove after launch",
	].map((code) => ({ code, errors: [{ messageId: "say" }] })),
});

tester.run("L12 no-comments: adjacent line comments are one comment", rule("no-comments"), {
	valid: ["// Eager plugins clear the build:\n// https://viteplus.dev/guide/troubleshooting\nf();"],
	invalid: [
		{
			code: "// https://viteplus.dev/guide/troubleshooting\n\n// unrelated narration\nf();",
			errors: [{ messageId: "say" }],
		},
		{
			code: "/* https://viteplus.dev/guide/troubleshooting */\n// narration\nf();",
			errors: [{ messageId: "say" }],
		},
		{
			code: "// oxlint-disable-next-line no-console -- why\n// narration\nf();",
			errors: [{ messageId: "say" }],
		},
		{
			code: "// narration\n// oxlint-disable-next-line no-console -- https://x.dev\nf();",
			errors: [{ messageId: "say" }],
		},
	],
});
