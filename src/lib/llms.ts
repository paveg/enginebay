import { yearRange } from "./engine";
import { REPO_URL, SITE_ORIGIN } from "./site";

export type LlmsEngine = {
	slug: string;
	code: string;
	maker: string;
	cars: ReadonlyArray<string>;
	name: string;
	summary: string;
	layout: string;
	displacementCc: number;
	years: { from: number; to?: number };
};

const entry = (e: LlmsEngine): string =>
	`- [${e.maker} ${e.code}: ${e.name}](${SITE_ORIGIN}/engines/${e.slug}): ${e.layout}, ` +
	`${e.displacementCc} cc, ${yearRange(e.years)}. ${e.summary} Fitted to ${e.cars.join(", ")}.`;

export const llmsTxt = (engines: ReadonlyArray<LlmsEngine>): string =>
	[
		"# enginebay",
		"",
		"> Real engines, drawn from their published dimensions and taken apart one part at a time.",
		"",
		"Each engine page is a set of inspection sheets: a section drawing dimensioned from bore,",
		"stroke and rod length, a 3D model that comes apart part by part as you scroll, and a",
		"numbered parts list. Engines are named by maker and model code, in plain text; the site",
		"uses no logos or brand styling. Figures come from published sources; values the sources",
		"do not give are marked as estimated. Independent technical archive, not affiliated with",
		"any manufacturer.",
		"",
		"## Engines",
		"",
		...engines.map(entry),
		"",
		"## Data",
		"",
		`- [Engine definitions](${REPO_URL}/tree/main/engines): one JSON file per engine, the source of every drawing and figure`,
		`- [Engine schema](${REPO_URL}/blob/main/src/engines/schema.ts): the valibot schema each file must pass at build time`,
		"",
		"## Optional",
		"",
		`- [Sitemap](${SITE_ORIGIN}/sitemap.xml)`,
		`- [Source code](${REPO_URL}): MIT licensed`,
		"",
	].join("\n");
