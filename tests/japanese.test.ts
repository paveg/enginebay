import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { engines } from "../src/engines";
import { partTermProblems, styleProblems } from "../src/i18n/glossary";
import { joinsTight, tightName } from "../src/lib/engine";

const root = join(import.meta.dirname, "..");
const JAPANESE = /[ぁ-ゖァ-ヺ一-龯]/;
const SOURCES = [
	"src/i18n/messages.ts",
	"pages/privacy.tsx",
	"pages/privacy.server.ts",
	"pages/licenses.tsx",
	"pages/licenses.server.ts",
];

const literals = (file: string): ReadonlyArray<string> =>
	[
		...readFileSync(join(root, file), "utf8").matchAll(/"([^"\n]*)"|`([^`]*)`|>([^<>{}]+)</g),
	].flatMap((m) => {
		const text = m[1] ?? m[2] ?? m[3] ?? "";
		return JAPANESE.test(text) ? [text] : [];
	});

const engineText = engines.flatMap((e) => [
	e.ja.name,
	e.ja.summary,
	...e.ja.cars,
	...e.parts.flatMap((p) => [p.ja.name, ...(p.ja.note === undefined ? [] : [p.ja.note])]),
]);

const TRAIT_CHARS = 8;
const longTraitWords = (name: string): ReadonlyArray<string> =>
	name.split(/ · | /).filter((word) => word.length > TRAIT_CHARS);

describe("Japanese copy (src/i18n/glossary.ts)", () => {
	it("JA1 writes every Japanese string in the archive register, with one spelling per term", () => {
		expect([...SOURCES.flatMap(literals), ...engineText].flatMap(styleProblems)).toEqual([]);
	});

	it("JA1 calibration: catches polite endings, banned variants, bracket and unit slips", () => {
		expect(styleProblems("GitHub で報告してください。")).toHaveLength(1);
		expect(styleProblems("コンロッド長")).toHaveLength(1);
		expect(styleProblems("ステーショナリーギア")).toHaveLength(1);
		expect(styleProblems("トヨタ スープラ（JZA80）")).toHaveLength(1);
		expect(styleProblems("インジェクタ(直噴)")).toHaveLength(2);
		expect(styleProblems("ボア100mm")).toHaveLength(1);
		expect(styleProblems("タイミングチェーン（ミッション側）")).toHaveLength(1);
		expect(styleProblems("下回りを固める。カム山に切り替わる")).toHaveLength(2);
		expect(styleProblems("72° V10、アルミニウム、4.8L")).toHaveLength(3);
		expect(styleProblems("オルタネータ、654 ccの")).toHaveLength(2);
		expect(styleProblems("トヨタ GRカローラ、ローラ")).toHaveLength(1);
		expect(styleProblems("ロッカローラ")).toHaveLength(1);
		expect(styleProblems("カローラ")).toEqual([]);
		expect(
			styleProblems(
				"燃料インジェクター（直噴）、ボア 100 mm。トヨタ スープラ (JZA80)、トランスミッション側、V型10気筒、654 cc の",
			),
		).toEqual([]);
	});

	it("JA3 marks a break in any Japanese trait over 8 characters, so the H1 fits a 320px phone", () => {
		expect(engines.flatMap((e) => longTraitWords(e.ja.name))).toEqual([]);
	});

	it("JA3 calibration: catches an unbroken long trait, passes one with a break mark", () => {
		expect(longTraitWords("スクエア · シーケンシャルツインターボ")).toEqual([
			"シーケンシャルツインターボ",
		]);
		expect(longTraitWords("スクエア · シーケンシャル ツインターボ")).toEqual([]);
	});

	it("JA3 drops a break mark between Japanese words and keeps a space beside Latin", () => {
		expect(tightName("スクエア · シーケンシャル ツインターボ")).toBe(
			"スクエア · シーケンシャルツインターボ",
		);
		expect(tightName("654 cc ローター")).toBe("654 cc ローター");
		expect(joinsTight("シーケンシャル", "ツインターボ")).toBe(true);
		expect(joinsTight("cc", "ローター")).toBe(false);
		expect(joinsTight("ローター", "cc")).toBe(false);
		expect(joinsTight("ローターcc", "ツイン")).toBe(false);
		expect(joinsTight("ローター", "ccツイン")).toBe(false);
	});

	it("JA2 names each part with the glossary's term, the same on every engine", () => {
		expect(
			engines.flatMap((e) => e.parts.flatMap((p) => partTermProblems(p.name, p.ja.name))),
		).toEqual([]);
	});

	it("JA2 calibration: catches a part named off-glossary", () => {
		expect(partTermProblems("Connecting rod, forged", "コンロッド（鍛造）")).toHaveLength(1);
		expect(partTermProblems("Sump", "サンプ")).toHaveLength(1);
		expect(
			partTermProblems("Dry sump and scavenge pumps", "ドライサンプとスカベンジポンプ"),
		).toEqual([]);
	});
});
