import cloudflare from "@cloudflare/oxlint-config/vite-plus";
import { voidReact } from "@void/react/plugin";
import { voidPlugin } from "void";
import { defineConfig, lazyPlugins } from "vite-plus";

export default defineConfig({
	lint: {
		extends: [cloudflare],
		env: cloudflare.env,
		options: { typeAware: true, typeCheck: true },
		jsPlugins: ["./tools/oxlint/app-rules.ts"],
		rules: {
			"app/no-class": "error",
			"app/base-ui-only-in-ui": "error",
			"app/arrow-components": "error",
			"app/no-use-effect": "error",
			"app/disable-needs-reason": "error",
			"app/no-inline-style": "error",
			"app/validated-body": "error",
			"app/page-default-export-only": "error",
			"app/test-ids": "error",
			"app/action-checks-method": "error",
			"app/no-comments": "error",
			"typescript/consistent-type-definitions": ["error", "type"],
		},
		overrides: [
			...(cloudflare.overrides ?? []),
			{ files: ["scripts/**"], rules: { "no-console": "off" } },
		],
		ignorePatterns: [
			...cloudflare.ignorePatterns,
			"**/dist/**",
			"**/.void/**",
			"**/.wrangler/**",
			"**/.cloudflare/**",
			"**/coverage/**",
			"**/.mutator/**",
		],
	},
	fmt: {
		useTabs: true,
		printWidth: 100,
		ignorePatterns: ["db/migrations/**", "bun.lock"],
	},
	test: {
		include: ["tests/**/*.test.ts", "tools/**/*.test.ts"],
		coverage: {
			provider: "v8",
			include: ["src/lib/**", "src/engines/**", "tools/budget/**"],
			thresholds: { lines: 100, functions: 100, branches: 100, statements: 100 },
		},
	},
	// Eager plugins run on every `vp check` and `vp fmt`; the Cloudflare one clears the build:
	// https://viteplus.dev/guide/troubleshooting
	plugins: lazyPlugins(() => [
		voidPlugin(),
		voidReact({ react: { compiler: true, include: /\.tsx$/ } }),
	]),
});
