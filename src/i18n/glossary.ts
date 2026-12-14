export const JA_PART_TERMS: ReadonlyArray<readonly [english: string, japanese: string]> = [
	["intake plenum", "インテークプレナム"],
	["intake manifold", "インテークマニホールド"],
	["exhaust manifold", "エキゾーストマニホールド"],
	["throttle body", "スロットルボディ"],
	["intercooler", "インタークーラー"],
	["air to air", "空冷式"],
	["fuel injector", "燃料インジェクター"],
	["ignition coil", "イグニッションコイル"],
	["spark plug", "スパークプラグ"],
	["distributor", "ディストリビューター"],
	["timing chain", "タイミングチェーン"],
	["timing belt", "タイミングベルト"],
	["cam chain", "カムチェーン"],
	["cam cover", "カムカバー"],
	["cam carrier", "カムキャリア"],
	["twin cam", "ツインカム"],
	["camshaft", "カムシャフト"],
	["rocker arm", "ロッカーアーム"],
	["roller", "ローラー"],
	["finger follower", "フィンガーフォロワー"],
	["valve", "バルブ"],
	["cylinder head", "シリンダーヘッド"],
	["cylinder bore", "シリンダーボア"],
	["piston", "ピストン"],
	["oil-jet cooled", "オイルジェット冷却"],
	["connecting rod", "コネクティングロッド"],
	["crankshaft", "クランクシャフト"],
	["crankcase", "クランクケース"],
	["seven main bearings", "7メインベアリング"],
	["eight main bearings", "8メインベアリング"],
	["block", "ブロック"],
	["closed-deck", "クローズドデッキ"],
	["open-deck", "オープンデッキ"],
	["iron", "鋳鉄"],
	["aluminium", "アルミ"],
	["titanium", "チタン"],
	["forged", "鍛造"],
	["direct", "直噴"],
	["oil pump", "オイルポンプ"],
	["water pump", "ウォーターポンプ"],
	["dry sump", "ドライサンプ"],
	["scavenge", "スカベンジ"],
	["oil tank", "オイルタンク"],
	["oil cooler", "オイルクーラー"],
	["flywheel", "フライホイール"],
	["equal-length", "等長"],
	["turbocharger", "ターボチャージャー"],
	["sequential", "シーケンシャル"],
	["twin-scroll", "ツインスクロール"],
	["parallel pair", "並列2基"],
	["primary and secondary", "プライマリー・セカンダリー"],
	["rotor housing", "ローターハウジング"],
	["rotor", "ローター"],
	["apex seal", "アペックスシール"],
	["eccentric shaft", "エキセントリックシャフト"],
	["stationary gear", "ステーショナリーギヤ"],
	["heat exchanger", "ヒートエクスチェンジャー"],
	["catalytic converter", "触媒コンバーター"],
	["silencer", "サイレンサー"],
	["airbox", "エアボックス"],
];

export const JA_EXACT_PARTS = new Map([["Sump", "オイルパン"]]);

export const JA_STYLE_RULES: ReadonlyArray<readonly [pattern: RegExp, fix: string]> = [
	[
		/です|ます|ください|でしょう/,
		"write in the archive register: だ・である or a noun ending, never です・ます",
	],
	[/コンロッド/, "write コネクティングロッド (a table label says ロッド長)"],
	[/上死点|下死点/, "write TDC / BDC, as the drawings letter them"],
	[/ギア/, "write ギヤ, the automotive spelling"],
	[/パーツ/, "write 部品"],
	[/(?<!トランス)ミッション/, "write トランスミッション; ミッション is shop slang"],
	[/下回り/, "write 腰下 for the lower engine; 下回り means the car's underside"],
	[/カム山/, "write カムローブ"],
	[/アルミニウム/, "write アルミ, as the glossary does"],
	[/[0-9] ?L(?![a-zA-Z])/, "write the capacity in リッター: 3リッター, not 3L"],
	[/直[0-9]/, "write the layout in full: 直列6気筒, not 直6"],
	[/V[0-9]/, "write the layout in full: V型10気筒, not V10"],
	[
		/(インジェクタ|(?<!(?:^|[^ァ-ヺー])カ)ローラ|ロータ(?![ーリ])|シリンダ|フォロワ|ターボチャージャ|コンバータ|ディストリビュータ|クーラ|エクスチェンジャ|オルタネータ|アジャスタ|リフタ|ライナ)(?!ー)/,
		"end the loanword with ー: インジェクター, ローター, シリンダー",
	],
	[/[０-９Ａ-Ｚａ-ｚ]/, "write digits and Latin letters half-width"],
	[
		/[ぁ-ゖァ-ヺ一-龯][,.]|[,.][ぁ-ゖァ-ヺ一-龯]/,
		"use 、 and 。 in Japanese sentences, not , and .",
	],
	[/（[\u0020-\u007e]*）/, "bracket codes and other ASCII in half-width ( ), as in (JZA80)"],
	[
		/\((?![0-9]+系\))[^)]*[ぁ-ゖァ-ヺ一-龯][^)]*\)/,
		"bracket Japanese in full-width （ ）; only a series code like (80系) stays half-width",
	],
	[/[0-9](mm|cc|rpm)\b/, "put a space between a number and its unit: 100 mm"],
	[
		/\b(mm|cc|rpm)[ぁ-ゖァ-ヺ一-龯]/,
		"put a space between a unit and the Japanese after it: 654 cc の",
	],
];

export const styleProblems = (text: string): ReadonlyArray<string> =>
	JA_STYLE_RULES.flatMap(([pattern, fix]) => (pattern.test(text) ? [`${text}: ${fix}`] : []));

const word = (term: string) => new RegExp(`(^|[^a-z-])${term}([^a-z-]|$)`, "i");

export const partTermProblems = (english: string, japanese: string): ReadonlyArray<string> => {
	const exact = JA_EXACT_PARTS.get(english);
	if (exact !== undefined) {
		return exact === japanese ? [] : [`${english}: write ${exact}, not ${japanese}`];
	}
	return JA_PART_TERMS.flatMap(([term, ja]) =>
		word(term).test(english) && !japanese.includes(ja)
			? [`${english} → ${japanese}: "${term}" is ${ja} (src/i18n/glossary.ts)`]
			: [],
	);
};
