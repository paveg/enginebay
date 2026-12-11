import { describe, expect, it } from "vite-plus/test";
import { summarize } from "../src/lib/summarize";

describe("summarize", () => {
	it("S1 keeps text that fits", () => expect(summarize("short text", 10)).toBe("short text"));
	it("S2 collapses whitespace runs and trims", () =>
		expect(summarize("  a \n\t b  ", 10)).toBe("a b"));
	it("S3 cuts at the last word boundary and adds an ellipsis", () =>
		expect(summarize("hello brave new world", 12)).toBe("hello brave…"));
	it("S4 cuts inside a word when the kept part has no space", () =>
		expect(summarize("abcdefghij", 5)).toBe("abcd…"));
	it("S5 counts an emoji as one character", () => expect(summarize("😀😀😀", 2)).toBe("😀…"));
	it("S10 keeps a family emoji, a flag and an accented letter whole", () => {
		expect(summarize("👨‍👩‍👧 family", 3)).toBe("👨‍👩‍👧…");
		expect(summarize("🇯🇵🇺🇸🇫🇷", 2)).toBe("🇯🇵…");
		expect(summarize("e\u0301e\u0301e\u0301", 2)).toBe("e\u0301…");
	});
	it("S6 returns nothing for a zero budget", () => expect(summarize("abc", 0)).toBe(""));
	it("S7 keeps exactly max characters without cutting", () =>
		expect(summarize("abcde", 5)).toBe("abcde"));
	it("S9 keeps a word that ends right at the cut", () =>
		expect(summarize("ab cd ef", 6)).toBe("ab cd…"));
	it("S8 ignores a leading space as a boundary", () =>
		expect(summarize("x abcdefgh", 4)).toBe("x…"));
});
