import type { CycleShape, PistonShape, TurboLayout } from "../cycle/pose";
import { pairing, sharesPin } from "../lib/cylinders";
import { formatMm, formatRatio, layoutLabel, spelledCount } from "../lib/engine";
import type { LayoutOf } from "../lib/engine";
import type { Locale } from "./locale";
import type { UNSOURCED_TRAITS } from "../engines/schema";

export type UnsourcedTrait = (typeof UNSOURCED_TRAITS)[number];

type Layout = "flat" | "inline" | "v" | "rotary" | "radial";
type Injection = PistonShape["injection"];
export type SchematicTerm =
	| "bore"
	| "stroke"
	| "rod length"
	| "compression"
	| "valve gear"
	| "ports"
	| "injectors"
	| "turbos"
	| "rotor radius"
	| "eccentricity"
	| "rotor width"
	| "plugs";

const listed = (items: ReadonlyArray<string>): string =>
	items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

const EN_TRAITS: Record<UnsourcedTrait, string> = {
	valvesPerCylinder: "valves per cylinder",
	plugsPerCylinder: "plugs per cylinder",
	lubrication: "lubrication system",
};

const JA_TRAITS: Record<UnsourcedTrait, string> = {
	valvesPerCylinder: "1気筒あたりのバルブ数",
	plugsPerCylinder: "1気筒あたりのプラグ数",
	lubrication: "潤滑方式",
};

const en = {
	site: {
		engines: "Engines",
		nav: "Site",
		archive: {
			label: "Archive",
			value: "Independent technical archive. Not affiliated with any manufacturer.",
		},
		units: {
			label: "Units",
			value: "All dimensions in mm. Unpublished figures are marked estimated.",
		},
		drawnBy: "Drawn by",
		index: "Index",
		privacy: "Privacy",
		licences: "Licences",
	},
	common: {
		sheet: "Sheet",
		present: "present",
		thousands: (n: number): string => n.toLocaleString("en"),
		layout: (e: LayoutOf): string => layoutLabel(e),
		groups: {
			flat: "Flat",
			inline: "Inline",
			v: "V",
			rotary: "Rotary",
			radial: "Radial",
		} satisfies Record<Layout, string>,
	},
	home: {
		title: "Engine specs, section drawings and exploded views",
		description: (listed: ReadonlyArray<string>): string =>
			`Real engines drawn from their published dimensions and taken apart one part at a time: ${listed.join(", ")}.`,
		eyebrow: "Register of drawings",
		display: (n: number): string =>
			`${spelledCount(n)} engines, drawn to scale and stripped down as you scroll.`,
		lead: "One sheet per engine: a dimensional section followed by a 3D assembly. Scroll to separate each component.",
		mark: "Crank, rod and piston, with the stroke and bore dimensioned",
		register: { label: "Register", value: (n: number): string => `${n} engines` },
		layouts: "Layouts",
		units: "Units",
		source: { label: "Source", value: "Published figures" },
		group: (title: string): string => `${title} engines`,
		sheets: (n: number): string => `${n} ${n === 1 ? "sheet" : "sheets"}`,
		card: { layout: "Layout", capacity: "Capacity", built: "Built" },
		halfSection: (code: string): string => `Half section of the ${code}`,
		rotorSection: (code: string): string => `Section of the ${code} rotor housing`,
		drawing: { stroke: "Stroke", bore: "Bore", width: "Width" },
	},
	engine: {
		title: (makerCode: string, name: string): string => `${makerCode} engine: ${name}`,
		about: (makerCode: string): string => `${makerCode} engine`,
		description: (
			makerCode: string,
			specs: {
				layout: string;
				cc: string;
				compression: number;
				piston:
					| { boreMm: number; strokeMm: number; firingOrder: ReadonlyArray<number> }
					| undefined;
			},
			cars: ReadonlyArray<string>,
			summary: string,
		): string =>
			`${makerCode} specs: ${[
				specs.layout,
				`${specs.cc} cc`,
				...(specs.piston === undefined
					? []
					: [`bore ${specs.piston.boreMm} × stroke ${specs.piston.strokeMm} mm`]),
				`${specs.compression}:1`,
				...(specs.piston === undefined
					? []
					: [`firing order ${specs.piston.firingOrder.join("-")}`]),
			].join(", ")}. Fitted to ${cars.join(", ")}. ${summary}`,
		seoLayout: (e: LayoutOf): string =>
			e.layout === "rotary"
				? `${e.rotors}-rotor rotary`
				: e.layout === "radial"
					? layoutLabel(e).toLowerCase()
					: `${e.layout === "v" ? "V" : e.layout}-${e.cylinders}`,
		cooling: { air: "air-cooled", water: "water-cooled" },
		bankAngle: (deg: number): string => ` at ${deg}°`,
		engineRow: (layout: string, cooling: string): string => `${layout}, ${cooling}`,
		estimated: " (estimated)",
		rodNote: (mm: string): string =>
			`Note: connecting rod length is unpublished; drawn at an estimated ${mm} mm.`,
		traitNote: (traits: ReadonlyArray<UnsourcedTrait>): string =>
			`Note: the sources do not give the ${listed(traits.map((t) => EN_TRAITS[t]))}; drawn as estimated.`,
		rows: {
			engine: "Engine",
			type: "Type",
			maker: "Maker",
			years: "Years",
			fitted: "Fitted to",
			compression: "Compression",
			boreStroke: "Bore × stroke",
			firing: "Firing",
			rod: "Rod",
			rotor: "Rotor",
		},
		rotorValue: (r: string, e: string, w: string): string => `R ${r} · e ${e} · ${w} mm wide`,
		section: "01 · Section",
		assembly: "02 · Assembly",
		exploded: "Exploded view",
		assembled: (code: string): string => `Assembled ${code}; scroll to separate its parts`,
		parts: "03 · Parts",
		partsList: "Parts list",
		sources: "Sources",
		references: "References",
		report: {
			before: "Spotted a wrong figure or a drawing error? ",
			link: "Report it on GitHub",
			after: ", with a source if you have one.",
		},
		nav: "More engines",
		prev: "Previous sheet",
		next: "Next sheet",
		pistonFigure: (banks: ReadonlyArray<{ n: number }>, bore: number, stroke: number): string =>
			`Section through ${banks.length === 2 ? `cylinders 1 and ${banks[1]?.n}` : "cylinder 1"}, bore ${formatMm(bore)} mm and stroke ${formatMm(stroke)} mm, turning through intake, compression, power and exhaust`,
		rotaryFigure: (radius: number, eccentricity: number): string =>
			`Section through one rotor housing, rotor radius ${formatMm(radius)} mm and eccentricity ${formatMm(eccentricity)} mm, turning through intake, compression, power and exhaust`,
	},
	partsTable: { item: "Item", part: "Part", qty: "Qty", unseen: "Not drawn in 3D" },
	stage: {
		chapters: [
			{ step: "1 / 3 · Assembled", line: "Every part in place.", moving: " Turning over." },
			{
				step: "2 / 3 · Exploded",
				line: "Each component withdraws along its assembly axis.",
				moving: "",
			},
			{
				step: "3 / 3 · Numbered",
				line: "Balloons carry item numbers; select a row in the parts list to highlight its part.",
				moving: "",
			},
		],
		items: (n: number): string => `${n} items`,
		open: { text: "Open", label: "Open parts list" },
		close: { text: "Close", label: "Close parts list" },
		fallback:
			"This browser cannot show the 3D view (WebGL is off). Every part is still in the parts list.",
	},
	cycle: {
		strokes: ["Intake", "Compression", "Power", "Exhaust"],
		turnOf: (deg: number): string => `${deg}° of 360°`,
		sectionTitle: (shape: CycleShape): string => {
			if (shape.kind === "rotary") {
				return "Section through rotor 1; the hatched chamber is face 1A";
			}
			const [, across] = shape.banks;
			if (across === undefined) {
				return "Section through cylinder 1";
			}
			return `Section through cylinders 1 and ${across.n}, ${pairing(across)}`;
		},
		switched: "; the switched high-lift cam lobes are dashed",
		turbo: {
			single: "",
			"twin-scroll": "; the turbo's twin-scroll housing is split",
			parallel: "; the second of the twin turbos is dashed",
			sequential: "; the secondary turbo is dashed, behind its cut-in valve",
		} satisfies Record<TurboLayout, string>,
		schematic: (
			published: ReadonlyArray<SchematicTerm>,
			drawn: ReadonlyArray<SchematicTerm>,
			rodEstimated: boolean,
		): string =>
			`A schematic, not a factory drawing: ${listed(published)} are the published figures${rodEstimated ? "; the rod length is estimated" : ""}; ${listed(drawn)} show the layout, not their exact shape, size or timing.`,
		pistonDetail: (injection: Injection, plugs: 1 | 2): string =>
			`Detail A, enlarged: chamber, ${plugs === 2 ? "two plugs" : "plug"}, ${
				{
					port: "injector in the inlet port",
					direct: "injector in the chamber",
					dual: "injectors in the port and the chamber",
					carburettor: "mixture from the carburettor through the inlet port",
				}[injection]
			}`,
		rotorDetail: "Detail A, enlarged: leading and trailing plugs",
		indicator: (piston: boolean, compression: number): string =>
			`Indicator diagram, ${piston ? "cylinder 1" : "rotor face 1A"}, log scales: the ideal cycle at ${formatRatio(compression)} compression, not a measurement`,
		readouts: {
			piston: ["Crank", "Cylinder 1", "From TDC", "Volume"],
			rotary: ["Shaft", "Face 1A", "Rotor", "Chamber"],
		},
		chart: (piston: boolean, estimated: boolean): string =>
			`${piston ? "Firing chart, every cylinder" : "Firing chart, every rotor face"}${estimated ? " (firing order estimated)" : ""}`,
		corner: { piston: "Cyl", rotary: "Face" },
		slider: { piston: "Crank angle", rotary: "Shaft angle" },
		stop: "Stop",
		turnOver: "Turn over",
		hint: (piston: boolean): string =>
			`Drag the marker under the chart to turn the ${piston ? "crank" : "shaft"} by hand; let go and it settles on the nearest dead centre.`,
	},
	notFound: "Not found",
};

export type Messages = typeof en;

const JA_TERMS: Record<SchematicTerm, string> = {
	bore: "ボア",
	stroke: "ストローク",
	"rod length": "ロッド長",
	compression: "圧縮比",
	"valve gear": "動弁系",
	ports: "ポート",
	injectors: "インジェクター",
	turbos: "ターボ",
	"rotor radius": "ローター半径",
	eccentricity: "偏心量",
	"rotor width": "ローター幅",
	plugs: "プラグ",
};

const JA_LAYOUT = { flat: "水平対向", inline: "直列" } as const;

const ja: Messages = {
	site: {
		engines: "エンジン一覧",
		nav: "サイト",
		archive: { label: "資料", value: "独立した技術資料集。いずれのメーカーとも関係はない。" },
		units: { label: "単位", value: "寸法はすべて mm。公表されていない数値には推定と記す。" },
		drawnBy: "作図",
		index: "索引",
		privacy: "プライバシー",
		licences: "ライセンス",
	},
	common: {
		sheet: "図番",
		present: "現在",
		thousands: (n: number): string => n.toLocaleString("ja"),
		layout: (e: LayoutOf): string => {
			switch (e.layout) {
				case "flat":
				case "inline":
					return `${JA_LAYOUT[e.layout]}${e.cylinders}気筒`;
				case "v":
					return `V型${e.cylinders}気筒`;
				case "radial":
					return `${e.rows === 2 ? "複列星型" : "星型"}${e.cylinders}気筒`;
				case "rotary":
					return `${e.rotors}ローター`;
			}
		},
		groups: { flat: "水平対向", inline: "直列", v: "V型", rotary: "ロータリー", radial: "星型" },
	},
	home: {
		title: "エンジンの諸元・断面図・分解図",
		description: (listed: ReadonlyArray<string>): string =>
			`実在のエンジンを公表寸法から作図し、部品を1点ずつ分解して見せる技術資料集: ${listed.join("、")}。`,
		eyebrow: "図面台帳",
		display: (n: number): string => `${n}基のエンジンを縮尺どおりに描き、スクロールで分解する。`,
		lead: "1基につき図面1枚。寸法入りの断面図のあとに3Dの組立図が続き、スクロールすると部品が1点ずつ分かれる。",
		mark: "クランク、コネクティングロッド、ピストン。ストロークとボアの寸法入り",
		register: { label: "登録", value: (n: number): string => `${n}基` },
		layouts: "形式",
		units: "単位",
		source: { label: "出典", value: "公表値" },
		group: (title: string): string => `${title}エンジン`,
		sheets: (n: number): string => `${n}枚`,
		card: { layout: "形式", capacity: "排気量", built: "生産" },
		halfSection: (code: string): string => `${code} の半断面図`,
		rotorSection: (code: string): string => `${code} のローターハウジング断面図`,
		drawing: { stroke: "ストローク", bore: "ボア", width: "幅" },
	},
	engine: {
		title: (makerCode: string, name: string): string => `${makerCode} エンジン: ${name}`,
		about: (makerCode: string): string => `${makerCode} エンジン`,
		description: (makerCode, specs, cars, summary) =>
			`${makerCode} の諸元: ${[
				specs.layout,
				`${specs.cc} cc`,
				...(specs.piston === undefined
					? []
					: [`ボア ${specs.piston.boreMm} × ストローク ${specs.piston.strokeMm} mm`]),
				`圧縮比 ${specs.compression}:1`,
				...(specs.piston === undefined ? [] : [`点火順序 ${specs.piston.firingOrder.join("-")}`]),
			].join("、")}。搭載: ${cars.join("、")}。${summary}`,
		seoLayout: (e: LayoutOf): string =>
			e.layout === "rotary" ? `${e.rotors}ローターのロータリー` : ja.common.layout(e),
		cooling: { air: "空冷", water: "水冷" },
		bankAngle: (deg: number): string => `（バンク角 ${deg}°）`,
		engineRow: (layout: string, cooling: string): string => `${layout}・${cooling}`,
		estimated: "（推定）",
		rodNote: (mm: string): string =>
			`注: コネクティングロッドの長さは公表されていないため、推定値 ${mm} mm で作図した。`,
		traitNote: (traits) =>
			`注: ${traits.map((t) => JA_TRAITS[t]).join("・")}は出典にないため、推定で作図した。`,
		rows: {
			engine: "エンジン",
			type: "型式",
			maker: "メーカー",
			years: "生産年",
			fitted: "搭載",
			compression: "圧縮比",
			boreStroke: "ボア × ストローク",
			firing: "点火順序",
			rod: "ロッド長",
			rotor: "ローター",
		},
		rotorValue: (r: string, e: string, w: string): string => `R ${r} · e ${e} · 幅 ${w} mm`,
		section: "01 · 断面",
		assembly: "02 · 組立",
		exploded: "分解図",
		assembled: (code: string): string => `組み立てた状態の ${code}。スクロールすると部品が分かれる`,
		parts: "03 · 部品",
		partsList: "部品表",
		sources: "出典",
		references: "参考文献",
		report: {
			before: "数値や図の誤りに気づいたら、出典とあわせて",
			link: "GitHub で知らせてほしい",
			after: "。",
		},
		nav: "ほかのエンジン",
		prev: "前の図面",
		next: "次の図面",
		pistonFigure: (banks, bore, stroke) =>
			`${banks.length === 2 ? `1番・${banks[1]?.n}番気筒` : "1番気筒"}の断面図。ボア ${formatMm(bore)} mm、ストローク ${formatMm(stroke)} mm。吸気・圧縮・膨張・排気の行程を繰り返す`,
		rotaryFigure: (radius, eccentricity) =>
			`ローターハウジング1室の断面図。ローター半径 ${formatMm(radius)} mm、偏心量 ${formatMm(eccentricity)} mm。吸気・圧縮・膨張・排気の行程を繰り返す`,
	},
	partsTable: { item: "番号", part: "部品", qty: "数量", unseen: "3D では省略" },
	stage: {
		chapters: [
			{
				step: "1 / 3 · 組立",
				line: "すべての部品を組み付けた状態。",
				moving: " エンジンを回して見せている。",
			},
			{ step: "2 / 3 · 分解", line: "各部品が、組み付けた方向に沿って抜けていく。", moving: "" },
			{
				step: "3 / 3 · 番号",
				line: "バルーンの数字は部品番号。部品表の行を選ぶと、その部品が強調される。",
				moving: "",
			},
		],
		items: (n: number): string => `${n}点`,
		open: { text: "開く", label: "部品表を開く" },
		close: { text: "閉じる", label: "部品表を閉じる" },
		fallback:
			"このブラウザでは WebGL が無効なため、3D を表示できない。部品はすべて部品表で確認できる。",
	},
	cycle: {
		strokes: ["吸気", "圧縮", "膨張", "排気"],
		turnOf: (deg: number): string => `${deg}° / 360°`,
		sectionTitle: (shape: CycleShape): string => {
			if (shape.kind === "rotary") {
				return "第1ローターの断面図。ハッチングした作動室が 1A";
			}
			const [, across] = shape.banks;
			if (across === undefined) {
				return "1番気筒の断面図";
			}
			const how =
				across.axisDeg === 180
					? "クランクを挟んで向かい合う"
					: `${sharesPin(across) ? "同じクランクピンを共有し" : "別々のクランクピンに付き"}、${across.axisDeg}° の角度をなす`;
			return `1番・${across.n}番気筒の断面図。2つの気筒は${how}`;
		},
		switched: "。切替式の高リフトカムローブは破線",
		turbo: {
			single: "",
			"twin-scroll": "。ツインスクロールのタービンハウジングは2室に分かれる",
			parallel: "。ツインターボの2基目は破線",
			sequential: "。セカンダリーターボは切替バルブの奥に破線で描く",
		},
		schematic: (published, drawn, rodEstimated) =>
			`模式図であって、メーカーの設計図ではない。${published.map((t) => JA_TERMS[t]).join("・")}は公表値どおり${rodEstimated ? "（ロッド長のみ推定）" : ""}。${drawn.map((t) => JA_TERMS[t]).join("・")}は位置関係を示すだけで、形状・寸法・タイミングは実物と異なる。`,
		pistonDetail: (injection, plugs) =>
			`詳細A（拡大）: 燃焼室、${plugs === 2 ? "プラグ2本" : "プラグ"}、${
				{
					port: "吸気ポートのインジェクター",
					direct: "燃焼室のインジェクター",
					dual: "ポートと燃焼室のインジェクター",
					carburettor: "キャブレターから吸気ポートに入る混合気",
				}[injection]
			}`,
		rotorDetail: "詳細A（拡大）: リーディングプラグとトレーリングプラグ",
		indicator: (piston, compression) =>
			`${piston ? "1番気筒" : "作動室 1A"}の指圧線図（両対数目盛）。圧縮比 ${formatRatio(compression)} の理論サイクルから描いたもので、実測値ではない`,
		readouts: {
			piston: ["クランク角", "1番気筒", "TDC から", "容積"],
			rotary: ["シャフト角", "作動室 1A", "ローター", "容積"],
		},
		chart: (piston, estimated) =>
			`${piston ? "点火チャート（全気筒）" : "点火チャート（全作動室）"}${estimated ? "（点火順序は推定）" : ""}`,
		corner: { piston: "気筒", rotary: "室" },
		slider: { piston: "クランク角", rotary: "シャフト角" },
		stop: "止める",
		turnOver: "回す",
		hint: (piston) =>
			`${piston ? "クランク" : "シャフト"}はチャート下のつまみで手回しできる。つまみを放すと、近いほうの死点で止まる。`,
	},
	notFound: "該当なし",
};

export const MESSAGES: Record<Locale, Messages> = { en, ja };
