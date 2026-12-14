import { SharedContext } from "@void/react";
import { useContext } from "react";
import { localeOf } from "./locale";
import type { Locale } from "./locale";
import { MESSAGES } from "./messages";
import type { Messages } from "./messages";

export type Shared = { locale?: unknown; path?: unknown };

export const sharedLocale = (shared: Shared | null): Locale =>
	shared?.locale === "ja" ? "ja" : "en";

export const useLocale = (): Locale => sharedLocale(useContext(SharedContext));

export const useMessages = (): Messages => MESSAGES[useLocale()];

export const requestLocale = (url: string): Locale => localeOf(new URL(url).pathname);

export const messagesFor = (url: string): Messages => MESSAGES[requestLocale(url)];

export {
	LOCALES,
	LANGUAGE_NAMES,
	PAGES,
	alternateLinks,
	basePath,
	enginePath,
	localeOf,
	localePath,
} from "./locale";
export type { Locale } from "./locale";
export { MESSAGES } from "./messages";
export type { Messages, SchematicTerm } from "./messages";
export { localizeEngine } from "./engine";
