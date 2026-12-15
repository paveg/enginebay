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

export const neighbours = <T extends { slug: string }>(
	list: ReadonlyArray<T>,
	slug: string,
): { prev: T; next: T } | undefined => {
	const at = list.findIndex((e) => e.slug === slug);
	const [self, ...others] = [...list.slice(at), ...list.slice(0, at)];
	return at < 0 || self === undefined
		? undefined
		: { prev: others.at(-1) ?? self, next: others[0] ?? self };
};

export type {
	Engine,
	Part,
	PartShape,
	PistonEngine,
	PistonSpot,
	RotaryEngine,
	RotorSpot,
	SectionSpot,
	StagePart,
} from "./schema";
