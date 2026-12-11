const ELLIPSIS = "…";
const graphemes = new Intl.Segmenter();

export const summarize = (text: string, max: number): string => {
	const chars = Array.from(
		graphemes.segment(text.replaceAll(/\s+/g, " ").trim()),
		(part) => part.segment,
	);
	if (chars.length <= max) {
		return chars.join("");
	}
	if (max < 1) {
		return "";
	}
	const kept = chars.slice(0, max - 1).join("");
	if (chars[max - 1] === " ") {
		return kept + ELLIPSIS;
	}
	const space = kept.lastIndexOf(" ");
	return (space === -1 ? kept : kept.slice(0, space)) + ELLIPSIS;
};
