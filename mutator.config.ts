export default {
	include: ["src/lib/**/*.ts", "src/engines/**/*.ts", "tools/budget/**/*.ts"],
	exclude: ["**/*.test.ts", "src/engines/files.ts"],
	vitestConfig: "vite.config.ts",
	thresholds: { high: 100, low: 95, break: 95 },
};
