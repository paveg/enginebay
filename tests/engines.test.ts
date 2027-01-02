import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { engines, findEngine, neighbours, parseEngines } from "../src/engines";
import type { PartRole, PistonEngine } from "../src/engines/schema";
import { cylinderPlaces, pairing, pinDeg, sectionBanks, vLayout } from "../src/lib/cylinders";
import { breakOnlyBeforeChassisCode, displacementCc, sweptCc } from "../src/lib/engine";
import { rotaryDisplacementCc } from "../src/lib/rotary";

const piston = (slug: string) => {
	const e = findEngine(slug);
	return e?.layout === "rotary" ? undefined : e;
};

const valid = structuredClone(findEngine("flat-six-993"));

const rotaryValid = {
	slug: valid?.slug,
	name: "Rotary",
	code: "R2",
	maker: "Example",
	cars: ["Coupé"],
	summary: "Two rotors.",
	ja: { maker: "例", name: "ロータリー", summary: "ローター2基。", cars: ["クーペ"] },
	layout: "rotary",
	cooling: "water",
	rotors: 2,
	radiusMm: 105,
	eccentricityMm: 15,
	rotorWidthMm: 80,
	compression: 9,
	years: { from: 1992, to: 2002 },
	parts: [
		{ item: 1, name: "Rotor", role: "rotor", qty: 2, section: "rotor", ja: { name: "Rotor" } },
	],
	sources: [{ publisher: "Example", title: "Rotor", url: "https://example.com/rotor" }],
};

const MAKERS =
	/\b(Porsche|Nakajima|Rolls-Royce|Supermarine|Spitfire|Toyota|Lexus|Subaru|Scion|Mazda|Yamaha|Nissan|Honda|Ford|BMW|Ferrari|Lamborghini|Audi|Volkswagen|Mercedes|Chevrolet|Mitsubishi|Suzuki|Daihatsu|Acura|Land Cruiser|Prado|Hilux|4Runner|FJ Cruiser|Skyline|GT-R|Silvia|180SX|Bluebird|TSX|Supra|LFA|RX-7|GR86|BRZ|Yaris|Corolla|Levorg|Forester|Outback|Legacy)\b|ポルシェ|中島|ロールス・ロイス|スーパーマリン|スピットファイア|トヨタ|レクサス|スバル|サイオン|マツダ|ヤマハ|日産|ホンダ|アキュラ|フォード|フェラーリ|ランボルギーニ|アウディ|フォルクスワーゲン|メルセデス|シボレー|三菱|スズキ|ダイハツ|ランドクルーザー|プラド|ハイラックス|スカイライン|シルビア|ブルーバード|スープラ|ヤリス|カローラ|レヴォーグ|フォレスター|アウトバック|レガシィ/i;
const copy = (e: (typeof engines)[number]) => {
	const { sources: _sources, maker: _maker, cars: _cars, ja, ...rest } = e;
	const { maker: _jaMaker, cars: _jaCars, ...jaCopy } = ja;
	return JSON.stringify({ ...rest, ja: jaCopy });
};

const OWN_IMAGES = new Set([
	"docs/images/exploded.png",
	"docs/images/register.png",
	"public/favicon.svg",
	"public/og.png",
]);
const BRANDED =
	/^(Toyota|Lexus|Scion|Subaru|Mazda|Honda|Acura|Nissan|BMW|Porsche|Mitsubishi|Nakajima|Supermarine) \S/;
const BRAND_MARK = /logo|emblem|badge|marque|crest/i;
const IMAGE = /\.(svg|png|jpe?g|webp|gif|avif|ico)$/i;
const images = () =>
	["public", "src", "pages", "docs"].flatMap((dir) =>
		readdirSync(dir, { recursive: true, encoding: "utf8" })
			.filter((f) => IMAGE.test(f))
			.map((f) => `${dir}/${f}`)
			.sort(),
	);

const across = (slug: string) => {
	const e = piston(slug);
	return e ? sectionBanks(cylinderPlaces(e))[1] : undefined;
};

const say = (slug: string) => {
	const bank = across(slug);
	return bank && pairing(bank);
};

const parseOne = (data: unknown) => parseEngines([{ file: `engines/${valid?.slug}.json`, data }]);

describe("engine definitions (engines/*.json)", () => {
	it("E1 loads every engine file and gives each a unique slug", () => {
		expect(engines.length).toBeGreaterThan(0);
		expect(new Set(engines.map((e) => e.slug)).size).toBe(engines.length);
	});

	it("E15 links each engine to the one before and after it, wrapping at both ends", () => {
		const list = [{ slug: "a" }, { slug: "b" }, { slug: "c" }];
		expect(neighbours(list, "b")).toEqual({ prev: { slug: "a" }, next: { slug: "c" } });
		expect(neighbours(list, "a")).toEqual({ prev: { slug: "c" }, next: { slug: "b" } });
		expect(neighbours(list, "c")).toEqual({ prev: { slug: "b" }, next: { slug: "a" } });
		expect(neighbours([{ slug: "a" }], "a")).toEqual({ prev: { slug: "a" }, next: { slug: "a" } });
		expect(neighbours([...list, { slug: "d" }], "a")).toEqual({
			prev: { slug: "d" },
			next: { slug: "b" },
		});
		expect(neighbours(list, "z")).toBeUndefined();
		expect(neighbours([], "a")).toBeUndefined();
	});

	it("E2 finds an engine by slug and nothing for an unknown one", () => {
		expect(findEngine("flat-six-993")?.code).toBe("M64");
		expect(findEngine("no-such-engine")).toBeUndefined();
	});

	it("E3 gives the 993 its published 3,600 cc", () => {
		const e = piston("flat-six-993");
		expect(e && displacementCc(e.cylinders, e.boreMm, e.strokeMm)).toBe(3600);
	});

	it("E9 gives the FA20 its published 1,998 cc on alternating banks", () => {
		const e = piston("fa20");
		expect(e && displacementCc(e.cylinders, e.boreMm, e.strokeMm)).toBe(1998);
		expect(e?.numbering).toBe("alternate");
		expect(piston("flat-six-993")?.numbering).toBe("halves");
	});

	it("E10 gives the 2JZ-GTE its published 2,997 cc in one row", () => {
		const e = piston("2jz-gte");
		expect(e && displacementCc(e.cylinders, e.boreMm, e.strokeMm)).toBe(2997);
		expect(e?.layout).toBe("inline");
	});

	it("E11 gives the 1FZ-FE its published 4,477 cc and the 2JZ-GTE its turbos", () => {
		const e = piston("1fz-fe");
		expect(e && displacementCc(e.cylinders, e.boreMm, e.strokeMm)).toBe(4477);
		expect(e?.induction).toBe("natural");
		expect(findEngine("2jz-gte")?.induction).toBe("turbo");
	});

	it("E12 gives the 1LR-GUE its published 4,805 cc and an even-firing crank of five throws", () => {
		const e = piston("1lr-gue");
		expect(e && displacementCc(e.cylinders, e.boreMm, e.strokeMm)).toBe(4805);
		expect(e?.bankAngleDeg).toBe(72);
		expect(e?.estimated).toEqual(["firingOrder", "rodMm"]);
		const places = e ? vLayout(e.cylinders, e.firingOrder, e.boreMm, e.numbering, 72) : [];
		expect(new Set(places.map((p) => Math.round(pinDeg(p)))).size).toBe(5);
		expect(piston("fa20")?.estimated).toEqual([]);
	});

	it.each([
		["k24a2", 2354, 4],
		["sr20det", 1998, 4],
		["rb26dett", 2568, 6],
		["1gr-fe", 3956, 6],
		["fa24", 2387, 4],
		["g16e-gts", 1618, 3],
		["cb18", 1795, 4],
	])("E26 gives the %s its published %i cc on %i cylinders", (slug, cc, cylinders) => {
		const e = piston(slug);
		expect(e && sweptCc(e)).toBe(cc);
		expect(e?.cylinders).toBe(cylinders);
	});

	it("E28 draws the exhaust manifold inside the heads only on a flat engine", () => {
		expect(piston("cb18")?.exhaustManifold).toBe("in-head");
		expect(piston("fa24")?.exhaustManifold).toBe("separate");
		expect(() => parseOne({ ...valid, exhaustManifold: "in-head" })).not.toThrow();
		expect(() =>
			parseOne({ ...structuredClone(findEngine("2jz-gte")), exhaustManifold: "in-head" }),
		).toThrow(/in-head is drawn only for a flat engine/);
	});

	it("E27 lets a published displacement settle the maker's rounding, and nothing more", () => {
		const e = piston("rb26dett");
		expect(e && displacementCc(e.cylinders, e.boreMm, e.strokeMm)).toBe(2569);
		expect(e?.publishedCc).toBe(2568);
		expect(() => parseOne({ ...valid, publishedCc: 3599 })).not.toThrow();
		expect(() => parseOne({ ...valid, publishedCc: 3598 })).toThrow("publishedCc");
	});

	it("E27 shows every displacement through one place, so a published figure reaches every page", () => {
		const direct = [
			"src/site-files.ts",
			...readdirSync("pages", { recursive: true, encoding: "utf8" }).map((f) => `pages/${f}`),
		]
			.filter((f) => /\.tsx?$/.test(f))
			.filter((f) => /\bdisplacementCc\(/.test(readFileSync(f, "utf8")));
		expect(direct).toEqual([]);
	});

	it("E28 names the section's crank pin: shared on the 72° V10 and the 60° V12, split on the 60° V6", () => {
		expect(say("1lr-gue")).toBe("72° apart on one crank pin");
		expect(say("1gr-fe")).toBe("60° apart on split crank pins");
		expect(say("merlin-66")).toBe("60° apart on one crank pin");
		expect(say("fa20")).toBe("opposed across the crank");
		expect(pairing({ n: 2, axisDeg: 90, offsetDeg: 450 })).toBe("90° apart on one crank pin");
	});

	it("E29 lets a car name break only before its chassis code, never at a hyphen", () => {
		const label = breakOnlyBeforeChassisCode("Nissan Skyline GT-R (BNR32)");
		expect(label).toBe("Nissan\u00a0Skyline\u00a0GT-\u2060R (BNR32)");
		expect(breakOnlyBeforeChassisCode("Honda Accord (CL-9)")).toBe("Honda\u00a0Accord (CL-9)");
		expect(breakOnlyBeforeChassisCode("Toyota Supra (JZA-80)")).toBe("Toyota\u00a0Supra (JZA-80)");
	});

	it("E26 sets the 1GR-FE's two banks at 60° and fires them in turn, 120° apart", () => {
		const e = piston("1gr-fe");
		expect(e?.bankAngleDeg).toBe(60);
		const places = e ? vLayout(e.cylinders, e.firingOrder, e.boreMm, e.numbering, 60) : [];
		const banks = e?.firingOrder.map((n) => places.find((p) => p.n === n)?.bank);
		expect(banks).toEqual([-1, 1, -1, 1, -1, 1]);
		expect(places.map((p) => p.fireAtDeg)).toEqual([0, 120, 240, 360, 480, 600]);
	});

	it("E30 gives the Sakae 21 27,874 cc on two rows of seven, firing each cylinder as its throw reaches it", () => {
		const e = piston("sakae-21");
		expect(e && [sweptCc(e), e.layout, e.rows, e.cylinders]).toEqual([27_874, "radial", 2, 14]);
		expect(e && [e.valvetrain, e.induction, e.injection]).toEqual([
			"pushrod",
			"supercharged",
			"carburettor",
		]);
		expect(e?.estimated).toEqual([
			"firingOrder",
			"rodMm",
			"valvesPerCylinder",
			"plugsPerCylinder",
			"lubrication",
		]);
	});

	const radial = structuredClone(findEngine("sakae-21"));
	const parseRadial = (change: Partial<PistonEngine>) =>
		parseEngines([{ file: "engines/sakae-21.json", data: { ...radial, ...change } }]);

	it.each([
		["a radial with no rows", { rows: undefined }, "rows (1 or 2) is required"],
		[
			"a row of an even number of cylinders",
			{ cylinders: 12, firingOrder: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
			"each row needs an odd number",
		],
		[
			"a radial firing order out of step with its throws",
			{ firingOrder: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] },
			"must follow its throws",
		],
		[
			"a radial with an overhead cam",
			{ valvetrain: "overhead-cam" as const },
			"drawn only on a radial",
		],
		[
			"a radial with no supercharger",
			{ induction: "natural" as const },
			"a radial only with one: set induction",
		],
	])("E31 rejects %s and names the problem", (_name, change, words) => {
		expect(() => parseRadial(change)).toThrow(words);
	});

	it.each([
		["rows on a flat engine", { rows: 2 }, "rows (1 or 2) is required"],
		["pushrods on a flat engine", { valvetrain: "pushrod" }, "drawn only on a radial"],
		[
			"a supercharged flat engine",
			{ induction: "supercharged" },
			"a gear-driven supercharger is drawn only on a radial or a V",
		],
		[
			"fork-and-blade rods on a flat engine",
			{ rods: "fork-blade" },
			"leave rods out except on a V",
		],
	])("E31 rejects %s and names the problem", (_name, change, words) => {
		expect(() => parseOne({ ...valid, ...change })).toThrow(words);
	});

	it("E31 accepts a one-row radial firing every other cylinder", () => {
		expect(
			parseRadial({ rows: 1, cylinders: 7, firingOrder: [1, 3, 5, 7, 2, 4, 6] }).map((e) =>
				e.layout === "radial" ? e.rows : undefined,
			),
		).toEqual([1]);
	});

	const merlin = structuredClone(findEngine("merlin-66"));
	const parseMerlin = (change: object) =>
		parseEngines([{ file: "engines/merlin-66.json", data: { ...merlin, ...change } }]);

	it("E32 gives the Merlin 66 27,022 cc on fork-and-blade rods, its facing cylinders in line and its banks firing in turn", () => {
		const e = piston("merlin-66");
		expect(e && [sweptCc(e), e.layout, e.bankAngleDeg, e.rods]).toEqual([
			27_022,
			"v",
			60,
			"fork-blade",
		]);
		const places = e ? cylinderPlaces(e) : [];
		const at = (n: number) => places.find((p) => p.n === n);
		expect([1, 2, 3, 4, 5, 6].map((n) => at(n)?.alongMm)).toEqual(
			[7, 8, 9, 10, 11, 12].map((n) => at(n)?.alongMm),
		);
		expect(e?.firingOrder.map((n) => at(n)?.bank)).toEqual([
			-1, 1, -1, 1, -1, 1, -1, 1, -1, 1, -1, 1,
		]);
	});

	it.each([
		[
			"a supercharged V with no propeller",
			{ parts: merlin?.parts.filter((p) => p.stage !== "propeller") },
		],
		["a propeller on a V with no supercharger", { induction: "natural" }],
	])("E33 rejects %s and names the problem", (_name, change) => {
		expect(() => parseMerlin(change)).toThrow("give it a part with stage propeller");
	});

	it("E13 gives the 13B-REW its published 654 cc a chamber, 1,308 cc in all", () => {
		const e = findEngine("13b-rew");
		const rotary = e?.layout === "rotary" ? e : undefined;
		expect(rotary && rotaryDisplacementCc(rotary.rotors, rotary, rotary.rotorWidthMm)).toBe(1308);
		expect(rotary?.induction).toBe("turbo");
	});

	it.each([
		["a firing order that repeats a cylinder", { firingOrder: [1, 1, 2, 4, 3, 5] }, "firingOrder"],
		["years that run backwards", { years: { from: 1998, to: 1993 } }, "years.from"],
		["a rod shorter than the crank radius", { rodMm: 30 }, "rodMm"],
		[
			"a repeated part number",
			{
				parts: [
					{ item: 1, name: "A", role: "case", qty: 1, ja: { name: "A" } },
					{ item: 1, name: "B", role: "case", qty: 1, ja: { name: "B" } },
				],
			},
			"item",
		],
		["an unknown key", { colour: "red" }, "colour"],
		["an engine with no sources", { sources: [] }, "sources"],
		[
			"a source over plain http",
			{ sources: [{ publisher: "A", title: "B", url: "http://example.com/" }] },
			"https",
		],
		["a part with no role", { parts: [{ item: 1, name: "A", qty: 1 }] }, "role"],
		[
			"an empty part note",
			{
				parts: [
					{ item: 1, name: "A", role: "case", qty: 1, note: "", ja: { name: "A", note: "" } },
				],
			},
			"note",
		],
		["a V engine with no bank angle", { layout: "v" }, "bankAngleDeg"],
		["a bank angle on a flat engine", { bankAngleDeg: 72 }, "bankAngleDeg"],
		["a turbo engine with no turbo layout", { induction: "turbo" }, "turbo (single"],
		["a turbo layout on an aspirated engine", { turbo: "sequential" }, "turbo (single"],
		["one cam per head on bucket followers", { follower: "bucket" }, "through rockers"],
		[
			"the turning cam spot on the valves",
			{
				parts: [
					{ item: 1, name: "A", role: "valvetrain", qty: 2, stage: "camshaft", ja: { name: "A" } },
					{
						item: 2,
						name: "B",
						role: "valvetrain",
						qty: 2,
						section: "cam",
						stage: "valves",
						ja: { name: "B" },
					},
				],
			},
			"point the cam spot at the camshaft",
		],
		[
			"the turning cam spot on a cam housing",
			{
				parts: [
					{ item: 1, name: "A", role: "valvetrain", qty: 2, stage: "camshaft", ja: { name: "A" } },
					{
						item: 2,
						name: "B",
						role: "valvetrain",
						qty: 2,
						section: "cam",
						stage: "cam",
						ja: { name: "B" },
					},
				],
			},
			"point the cam spot at the camshaft",
		],

		[
			"a car with no Japanese name",
			{ ja: { ...valid?.ja, cars: ["ポルシェ 911 (993)", "ポルシェ 911 (964)"] } },
			"ja.cars translates cars",
		],
		[
			"a note with no Japanese note",
			{ parts: [{ item: 1, name: "A", role: "case", qty: 1, note: "N", ja: { name: "A" } }] },
			"ja.note translates its note",
		],
		[
			"a second part's note with no Japanese note",
			{
				parts: [
					{ item: 1, name: "A", role: "case", qty: 1, ja: { name: "A" } },
					{ item: 2, name: "B", role: "case", qty: 1, note: "N", ja: { name: "B" } },
				],
			},
			"ja.note translates its note",
		],
		[
			"a second part with a shape and no stage",
			{
				parts: [
					{ item: 1, name: "A", role: "case", qty: 1, ja: { name: "A" } },
					{ item: 2, name: "B", role: "ignition", qty: 1, shape: "plug", ja: { name: "B" } },
				],
			},
			"give a part with a shape a stage",
		],
		[
			"a two-letter language with junk after",
			{ sources: [{ ...valid?.sources[0], lang: "eng" }] },
			"lang",
		],
		[
			"a two-letter language with junk before",
			{ sources: [{ ...valid?.sources[0], lang: "xen" }] },
			"lang",
		],
		["a slug with capitals", { slug: "Flat-six" }, "slug"],
		["a slug with leading junk", { slug: "x flat-six" }, "slug"],
		["a slug with trailing junk", { slug: "flat-six!" }, "slug"],
		["a rod as long as the crank radius", { rodMm: 38.2 }, "rodMm"],
		[
			"two parts on one section spot",
			{
				parts: [
					{ item: 1, name: "A", role: "case", qty: 1, section: "case", ja: { name: "A" } },
					{ item: 2, name: "B", role: "case", qty: 1, section: "case", ja: { name: "B" } },
				],
			},
			"section spot",
		],
		[
			"a rotor spot on a piston engine",
			{
				parts: [
					{ item: 1, name: "A", role: "case", qty: 1, section: "case", ja: { name: "A" } },
					{ item: 2, name: "B", role: "case", qty: 1, section: "housing", ja: { name: "B" } },
				],
			},
			"rotor spots on a rotary",
		],
	])("E4 rejects %s and names the problem", (_name, change, words) => {
		expect(() =>
			parseEngines([{ file: `engines/${valid?.slug}.json`, data: { ...valid, ...change } }]),
		).toThrow(words);
	});

	it("E20 gives the 993 and the Merlin one cam per head through rockers and every other piston engine two", () => {
		const cams = engines.flatMap((e) =>
			e.layout === "rotary" ? [] : [`${e.slug} ${e.camsPerHead}`],
		);
		expect(cams.filter((c) => c.endsWith(" 1"))).toEqual(["flat-six-993 1", "merlin-66 1"]);
	});

	it("E21 drives the 993's cams through a layshaft, the Merlin's through bevel shafts and every other engine's from the crank", () => {
		const drives = engines.flatMap((e) =>
			e.layout === "rotary" ? [] : [`${e.slug} ${e.camDrive}`],
		);
		expect(drives.filter((d) => !d.endsWith(" crank"))).toEqual([
			"flat-six-993 intermediate",
			"merlin-66 shaft",
		]);
	});

	it("E19 accepts every turbo layout on a turbo engine", () => {
		for (const turbo of ["single", "twin-scroll", "parallel", "sequential"]) {
			expect(
				parseEngines([
					{ file: `engines/${valid?.slug}.json`, data: { ...valid, induction: "turbo", turbo } },
				])[0]?.turbo,
			).toBe(turbo);
		}
	});

	it("E5 requires the file name to match the slug", () =>
		expect(() => parseEngines([{ file: "engines/other.json", data: valid }])).toThrow(
			"must be named",
		));

	it("E6 lists engines in file-name order, whatever order the files arrive in", () => {
		const b = { ...valid, slug: "b-engine" };
		const a = { ...valid, slug: "a-engine" };
		const parsed = parseEngines([
			{ file: "engines/b-engine.json", data: b },
			{ file: "engines/a-engine.json", data: a },
		]);
		expect(parsed.map((e) => e.slug)).toEqual(["a-engine", "b-engine"]);
	});

	it.each([
		{ layout: "inline" },
		{ layout: "v", bankAngleDeg: 60 },
		{ cooling: "water" },
		{ years: { from: 1993, to: 1993 } },
		{
			parts: [
				{ item: 1, name: "A", role: "case", qty: 1, ja: { name: "A" } },
				{ item: 2, name: "B", role: "case", qty: 1, ja: { name: "B" } },
			],
		},
	])("E7 accepts %o", (change) => {
		expect(
			parseEngines([{ file: `engines/${valid?.slug}.json`, data: { ...valid, ...change } }]),
		).toHaveLength(1);
	});

	const required: Record<"piston" | "rotary", ReadonlyArray<PartRole>> = {
		piston: [
			"case",
			"head",
			"crank",
			"rod",
			"piston",
			"valvetrain",
			"intake",
			"exhaust",
			"ignition",
		],
		rotary: ["case", "rotor", "crank", "intake", "exhaust", "ignition"],
	};

	it.each(engines.map((e) => [e.slug, e] as const))(
		"E16 gives %s a parts list of 15 to 25 items, every required system and 2 or 3 notes",
		(_slug, e) => {
			const roles = new Set(e.parts.map((p) => p.role));
			const needed = e.layout === "rotary" ? required.rotary : required.piston;
			expect(e.parts.length).toBeGreaterThanOrEqual(15);
			expect(e.parts.length).toBeLessThanOrEqual(25);
			expect(needed.filter((r) => !roles.has(r))).toEqual([]);
			const notes = e.parts.filter((p) => p.note !== undefined).length;
			expect(notes).toBeGreaterThanOrEqual(2);
			expect(notes).toBeLessThanOrEqual(3);
		},
	);

	it("E17 numbers each engine's parts 1, 2, 3 and so on in list order", () => {
		expect(
			engines.filter((e) => e.parts.some((p, i) => p.item !== i + 1)).map((e) => e.slug),
		).toEqual([]);
	});

	it("E18 keeps maker and car names in maker, cars and sources, out of the drawing's own copy", () => {
		expect(engines.flatMap((e) => copy(e).match(MAKERS) ?? [])).toEqual([]);
	});

	it("E18 calibration: catches a maker name in a part note or the summary", () => {
		const e = engines[0];
		expect(e).toBeDefined();
		if (e !== undefined) {
			const noted = { ...e, parts: e.parts.map((p) => ({ ...p, note: "As fitted by Toyota." })) };
			expect(copy(noted).match(MAKERS)?.[0]).toBe("Toyota");
			expect(copy({ ...e, summary: "The Mazda one." }).match(MAKERS)?.[0]).toBe("Mazda");
			expect(copy({ ...e, maker: "Mazda", cars: ["RX-7"] }).match(MAKERS)).toBeNull();
			expect(copy({ ...e, ja: { ...e.ja, summary: "マツダの1基。" } }).match(MAKERS)?.[0]).toBe(
				"マツダ",
			);
			expect(
				copy({ ...e, ja: { ...e.ja, maker: "マツダ", cars: ["マツダ RX-7"] } }).match(MAKERS),
			).toBeNull();
		}
	});

	it("E23 names every engine's maker and the cars it went into, as plain text", () => {
		expect(engines.filter((e) => e.maker === "" || e.cars.length === 0)).toEqual([]);
		expect(findEngine("2jz-gte")).toMatchObject({
			maker: "Toyota",
			cars: ["Toyota Supra (JZA80)", "Toyota Aristo (JZS147, JZS161)"],
		});
		expect(() => parseOne({ ...valid, maker: undefined })).toThrow("maker");
		expect(() => parseOne({ ...valid, cars: [] })).toThrow("cars");
		expect(() => parseOne({ ...valid, cars: ["", "911"] })).toThrow("cars");
	});

	it("E24 writes each car in full, brand first: Toyota Supra (JZA80), not Supra", () => {
		const bare = engines.flatMap((e) => e.cars.filter((car) => !BRANDED.test(car)));
		expect(bare).toEqual([]);
		expect(["Supra (A80)", "Toyota Supra (JZA80)"].filter((car) => !BRANDED.test(car))).toEqual([
			"Supra (A80)",
		]);
	});

	it("E25 ships no maker logo, emblem or badge: images are the site's own drawings only", () => {
		expect(images().filter((f) => !OWN_IMAGES.has(f))).toEqual([]);
		expect(images().filter((f) => BRAND_MARK.test(f))).toEqual([]);
	});

	it("E25 calibration: flags a logo file and an image nobody listed", () => {
		const found = ["public/og.png", "public/toyota-logo.svg", "src/ui/emblem.png"];
		expect(found.filter((f) => !OWN_IMAGES.has(f))).toEqual([
			"public/toyota-logo.svg",
			"src/ui/emblem.png",
		]);
		expect(found.filter((f) => BRAND_MARK.test(f))).toEqual([
			"public/toyota-logo.svg",
			"src/ui/emblem.png",
		]);
	});

	it("E14 accepts a rotary and rejects piston figures or an oversized shaft throw on one", () => {
		expect(parseOne(rotaryValid)).toHaveLength(1);
		expect(() => parseOne({ ...rotaryValid, boreMm: 86 })).toThrow("boreMm");
		expect(() => parseOne({ ...rotaryValid, eccentricityMm: 35 })).toThrow("eccentricityMm");
		expect(() => parseOne({ ...rotaryValid, eccentricityMm: 34.9 })).not.toThrow();
		expect(() =>
			parseOne({
				...rotaryValid,
				parts: [
					{ item: 1, name: "Head", role: "head", qty: 1, section: "head", ja: { name: "Head" } },
				],
			}),
		).toThrow("rotor spots on a rotary");
	});

	it("E8 lists every problem on its own line, with the path or (root)", () => {
		const data = { ...valid, compression: 0, years: { from: 1998, to: 1993 } };
		expect(() => parseEngines([{ file: `engines/${valid?.slug}.json`, data }])).toThrow(
			`engines/${valid?.slug}.json is not a valid engine:\ncompression: `,
		);
		try {
			parseEngines([{ file: `engines/${valid?.slug}.json`, data }]);
		} catch (error) {
			expect(String(error)).toContain("\n(root): years.from must not be after years.to");
		}
	});
});
