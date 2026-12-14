import type { Engine } from "../engines";
import { tightName } from "../lib/engine";
import type { Locale } from "./locale";

export const localizeEngine = <E extends Engine>(e: E, locale: Locale): E =>
	locale === "en"
		? e
		: {
				...e,
				maker: e.ja.maker,
				name: tightName(e.ja.name),
				summary: e.ja.summary,
				cars: e.ja.cars,
				parts: e.parts.map((p) => ({ ...p, name: p.ja.name, note: p.ja.note })),
			};
