import { yearRange } from "./engine";
import { SITE_ORIGIN } from "./site";

export type LlmsEngine = {
	slug: string;
	code: string;
	name: string;
	summary: string;
	layout: string;
	displacementCc: number;
	years: { from: number; to?: number };
};

const REPO = "https://github.com/paveg/enginebay";

const entry = (e: LlmsEngine): string =>
	`- [${e.code}: ${e.name}](${SITE_ORIGIN}/engines/${e.slug}): ${e.layout}, ${e.displacementCc} cc, ` +
	`${yearRange(e.years)}. ${e.summary}`;

export const llmsTxt = (engines: ReadonlyArray<LlmsEngine>): string =>
	[
		"# enginebay",
		"",
		"> Real engines, drawn from their published dimensions and taken apart one part at a time.",
		"",
		"Each engine page is a set of inspection sheets: a section drawing dimensioned from bore,",
		"stroke and rod length, a 3D model that comes apart part by part as you scroll, and a",
		"numbered parts list. Engines are named by model code only. Figures come from published",
		"sources; values the sources do not give are marked as estimated. Unofficial fan site, not",
		"affiliated with any manufacturer.",
		"",
		"## Engines",
		"",
		...engines.map(entry),
		"",
		"## Data",
		"",
		`- [Engine definitions](${REPO}/tree/main/engines): one JSON file per engine, the source of every drawing and figure`,
		`- [Engine schema](${REPO}/blob/main/src/engines/schema.ts): the valibot schema each file must pass at build time`,
		"",
		"## Optional",
		"",
		`- [Sitemap](${SITE_ORIGIN}/sitemap.xml)`,
		`- [Source code](${REPO}): MIT licensed`,
		"",
	].join("\n");
