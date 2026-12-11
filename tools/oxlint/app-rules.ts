import { join, relative, sep } from "node:path";
import { definePlugin, defineRule } from "vite-plus/lint/plugins";

const ROOT = join(import.meta.dirname, "..", "..");

const fromRoot = (filename: string): string => relative(ROOT, filename).split(sep).join("/");

const isUiFile = (filename: string): boolean => fromRoot(filename).startsWith("src/ui/");

type AnyNode = { type: string } | null | undefined;

const stringValue = (node: AnyNode): string | undefined =>
	node?.type === "Literal" && "value" in node && typeof node.value === "string"
		? node.value
		: undefined;

const keyName = (node: AnyNode): string | undefined =>
	node?.type === "Identifier" && "name" in node && typeof node.name === "string"
		? node.name
		: stringValue(node);

const noClass = defineRule({
	meta: {
		type: "problem",
		messages: { noClass: "No classes here: use functions and `type`." },
	},
	create: (context) => ({
		ClassDeclaration: (node) => context.report({ node, messageId: "noClass" }),
		ClassExpression: (node) => context.report({ node, messageId: "noClass" }),
	}),
});

const isBaseUi = (source: AnyNode) => stringValue(source)?.startsWith("@base-ui/") === true;

const baseUiOnlyInUi = defineRule({
	meta: {
		type: "problem",
		messages: {
			wrap: "Import Base UI only in src/ui/. Wrap the part there and import it from src/ui.",
		},
	},
	create: (context) => {
		if (isUiFile(context.filename)) {
			return {};
		}
		return {
			ImportDeclaration: (node) => {
				if (isBaseUi(node.source)) {
					context.report({ node, messageId: "wrap" });
				}
			},
			ExportNamedDeclaration: (node) => {
				if (isBaseUi(node.source)) {
					context.report({ node, messageId: "wrap" });
				}
			},
			ExportAllDeclaration: (node) => {
				if (isBaseUi(node.source)) {
					context.report({ node, messageId: "wrap" });
				}
			},
			ImportExpression: (node) => {
				if (isBaseUi(node.source)) {
					context.report({ node, messageId: "wrap" });
				}
			},
		};
	},
});

const isComponentName = (name: string | undefined): name is string =>
	name !== undefined && /^[A-Z]/.test(name);

const arrowComponents = defineRule({
	meta: {
		type: "suggestion",
		messages: {
			arrow:
				"Write the component `{{name}}` as an arrow function: `const {{name}} = (props) => …`.",
		},
	},
	create: (context) => {
		if (!context.filename.endsWith(".tsx")) {
			return {};
		}
		return {
			FunctionDeclaration: (node) => {
				const name = node.id?.name;
				if (name === undefined || isComponentName(name)) {
					context.report({ node, messageId: "arrow", data: { name: name ?? "Page" } });
				}
			},
			FunctionExpression: (node) => {
				const parent = node.parent;
				const name =
					node.id?.name ??
					(parent.type === "VariableDeclarator" && parent.id.type === "Identifier"
						? parent.id.name
						: undefined);
				if (isComponentName(name)) {
					context.report({ node, messageId: "arrow", data: { name } });
				}
			},
		};
	},
});

const EFFECT_HOOKS = new Set(["useEffect", "useLayoutEffect", "useInsertionEffect"]);
const isEffectHook = (name: string | undefined): name is string =>
	name !== undefined && EFFECT_HOOKS.has(name);

const noUseEffect = defineRule({
	meta: {
		type: "suggestion",
		messages: {
			effect:
				"Avoid {{name}}: derive the value while rendering, act in the event handler, load data in the page loader, or use a @mantine/hooks hook. If none fits, disable this line with `-- <reason>`.",
		},
	},
	create: (context) => ({
		ImportSpecifier: (node) => {
			const name = keyName(node.imported);
			if (isEffectHook(name) && keyName(node.local) !== name) {
				context.report({ node, messageId: "effect", data: { name } });
			}
		},
		ExportSpecifier: (node) => {
			const name = keyName(node.local);
			if (isEffectHook(name)) {
				context.report({ node, messageId: "effect", data: { name } });
			}
		},
		CallExpression: (node) => {
			const name = keyName(node.callee);
			if (isEffectHook(name)) {
				context.report({ node, messageId: "effect", data: { name } });
			}
		},
		MemberExpression: (node) => {
			const name = keyName(node.property);
			if (isEffectHook(name)) {
				context.report({ node, messageId: "effect", data: { name } });
			}
		},
		Property: (node) => {
			const name = keyName(node.key);
			if (node.parent.type === "ObjectPattern" && isEffectHook(name)) {
				context.report({ node, messageId: "effect", data: { name } });
			}
		},
	}),
});

const MUTATION_DISABLE = /^(?:mutator-disable|Stryker\s+disable)\b/;

const disableNeedsReason = defineRule({
	meta: {
		type: "problem",
		messages: {
			reason: "Say why this rule is off: add `-- <reason>` after the rule names.",
			equivalent:
				"Disable a mutant only when no test can kill it (an equivalent mutant), and say why after `: `. A killable mutant needs a test or simpler code instead.",
		},
	},
	create: (context) => ({
		Program: () => {
			for (const comment of context.sourceCode.getAllComments()) {
				const text = comment.value.trim();
				if (/^(?:oxlint|eslint)-disable\b/.test(text) && !/\s--\s*\S/.test(text)) {
					context.report({ loc: comment.loc, messageId: "reason" });
				}
				if (MUTATION_DISABLE.test(text) && !/:\s*\S/.test(text)) {
					context.report({ loc: comment.loc, messageId: "equivalent" });
				}
			}
		},
	}),
});

const DIRECTIVE =
	/^(?:(?:oxlint|eslint)-(?:disable|enable)|mutator-(?:disable|enable)|Stryker\s+(?:disable|restore)|@ts-expect-error\b|prettier-ignore|oxfmt-ignore|[@#]__PURE__|@vite-ignore|\/\s*<reference\b)/;
type Span = { start: { line: number; column: number }; end: { line: number; column: number } };
const CITES_A_SOURCE = /https:\/\/\S/;

const noComments = defineRule({
	meta: {
		type: "problem",
		messages: {
			say: "Delete this comment and say it in code: a name, a type, a test or a check. A comment stays only to cite the tool, vendor or standard that forces the code: put its https:// link in it.",
		},
	},
	create: (context) => ({
		Program: () => {
			const blocks: Array<{ loc: Span; text: string; line: boolean }> = [];
			for (const comment of context.sourceCode.getAllComments()) {
				const last = blocks.at(-1);
				const text = comment.value.replace(/^\*/, "").trim();
				const line = comment.type === "Line";
				if (
					last?.line === true &&
					line &&
					!DIRECTIVE.test(text) &&
					comment.loc.start.line === last.loc.end.line + 1 &&
					!DIRECTIVE.test(last.text)
				) {
					last.loc = { start: last.loc.start, end: comment.loc.end };
					last.text += ` ${text}`;
				} else {
					blocks.push({ loc: comment.loc, text, line });
				}
			}
			for (const { loc, text } of blocks) {
				if (!DIRECTIVE.test(text) && !CITES_A_SOURCE.test(text)) {
					context.report({ loc, messageId: "say" });
				}
			}
		},
	}),
});

const noInlineStyle = defineRule({
	meta: {
		type: "problem",
		messages: {
			module: "Put this style in the component's CSS module, using theme.css values.",
		},
	},
	create: (context) => ({
		JSXAttribute: (node) => {
			if (node.name.type === "JSXIdentifier" && node.name.name === "style") {
				context.report({ node, messageId: "module" });
			}
		},
	}),
});

const BODY_READERS = new Set(["json", "text", "formData", "parseBody", "arrayBuffer", "blob"]);

const validatedBody = defineRule({
	meta: {
		type: "problem",
		messages: {
			validator:
				"Do not read the body with `{{name}}()`: attach a valibot schema with `defineHandler.withValidator({ body })`, derived from the table with `void/drizzle-valibot` (db/schema.ts).",
		},
	},
	create: (context) => ({
		CallExpression: (node) => {
			const callee = node.callee;
			if (callee.type !== "MemberExpression") {
				return;
			}
			const name = keyName(callee.property);
			const target = callee.object;
			if (
				name !== undefined &&
				BODY_READERS.has(name) &&
				target.type === "MemberExpression" &&
				keyName(target.property) === "req"
			) {
				context.report({ node, messageId: "validator", data: { name } });
			}
		},
	}),
});

const pageDefaultExportOnly = defineRule({
	meta: {
		type: "problem",
		messages: {
			only: "A page file exports only its default component. Move this to src/ or a .server.ts file.",
		},
	},
	create: (context) => {
		const file = fromRoot(context.filename);
		if (!file.startsWith("pages/") || !file.endsWith(".tsx")) {
			return {};
		}
		return {
			ExportNamedDeclaration: (node) => {
				if (node.exportKind !== "type") {
					context.report({ node, messageId: "only" });
				}
			},
			ExportAllDeclaration: (node) => {
				if (node.exportKind !== "type") {
					context.report({ node, messageId: "only" });
				}
			},
		};
	},
});

const actionChecksMethod = defineRule({
	meta: {
		type: "problem",
		messages: {
			method:
				"Void sends POST, PUT, PATCH and DELETE to `action`: read `c.req.method` and answer 405 to the methods this page does not handle (see pages/index.server.ts).",
		},
	},
	create: (context) => {
		const file = fromRoot(context.filename);
		if (!file.startsWith("pages/") || !file.endsWith(".server.ts")) {
			return {};
		}
		let reportAction: (() => void) | undefined;
		let readsMethod = false;
		return {
			VariableDeclarator: (node) => {
				if (
					node.id.type === "Identifier" &&
					node.id.name === "action" &&
					node.parent.parent?.type === "ExportNamedDeclaration"
				) {
					reportAction = () => context.report({ node, messageId: "method" });
				}
			},
			FunctionDeclaration: (node) => {
				if (node.id?.name === "action" && node.parent.type === "ExportNamedDeclaration") {
					reportAction = () => context.report({ node, messageId: "method" });
				}
			},
			MemberExpression: (node) => {
				const target = node.object;
				const owner =
					target.type === "MemberExpression" ? keyName(target.property) : keyName(target);
				readsMethod ||= keyName(node.property) === "method" && owner === "req";
			},
			"Program:exit": () => {
				if (!readsMethod) {
					reportAction?.();
				}
			},
		};
	},
});

const TEST_ID = /^[A-Z]+\d+[a-z]?\s/;

const testIds = defineRule({
	meta: {
		type: "suggestion",
		messages: { id: 'Start the test name with its ID, such as "S10 keeps …".' },
	},
	create: (context) => {
		if (!/\.test\.tsx?$/.test(context.filename)) {
			return {};
		}
		return {
			CallExpression: (node) => {
				const callee = node.callee;
				const base =
					callee.type === "MemberExpression" && callee.object.type === "Identifier"
						? callee.object.name
						: callee.type === "Identifier"
							? callee.name
							: undefined;
				const name = stringValue(node.arguments[0]);
				if ((base === "it" || base === "test") && name !== undefined && !TEST_ID.test(name)) {
					context.report({ node, messageId: "id" });
				}
			},
		};
	},
});

export default definePlugin({
	meta: { name: "app" },
	rules: {
		"no-class": noClass,
		"base-ui-only-in-ui": baseUiOnlyInUi,
		"arrow-components": arrowComponents,
		"no-use-effect": noUseEffect,
		"disable-needs-reason": disableNeedsReason,
		"no-inline-style": noInlineStyle,
		"validated-body": validatedBody,
		"page-default-export-only": pageDefaultExportOnly,
		"test-ids": testIds,
		"action-checks-method": actionChecksMethod,
		"no-comments": noComments,
	},
});
