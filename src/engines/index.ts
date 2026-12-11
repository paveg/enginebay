import { getDotPath, safeParse } from "valibot";
import { engineFiles } from "./files";
import { engineSchema } from "./schema";
import type { Engine } from "./schema";

export type EngineSource = { file: string; data: unknown };

export const parseEngines = (sources: ReadonlyArray<EngineSource>): ReadonlyArray<Engine> =>
	sources
		.toSorted((a, b) => a.file.localeCompare(b.file))
		.map(({ file, data }) => {
			const result = safeParse(engineSchema, data);
			if (!result.success) {
				const issues = result.issues.map((i) => `${getDotPath(i) ?? "(root)"}: ${i.message}`);
				throw new Error(`${file} is not a valid engine:\n${issues.join("\n")}`);
			}
			if (!file.endsWith(`/${result.output.slug}.json`)) {
				throw new Error(`${file} must be named ${result.output.slug}.json`);
			}
			return result.output;
		});

export const engines = parseEngines(
	Object.entries(engineFiles).map(([file, data]) => ({ file, data })),
);

export const findEngine = (slug: string): Engine | undefined =>
	engines.find((e) => e.slug === slug);

export type {
	Engine,
	Part,
	PistonEngine,
	PistonSpot,
	RotaryEngine,
	RotorSpot,
	SectionSpot,
} from "./schema";
