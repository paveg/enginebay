import { readdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import { chromium, devices } from "playwright";
import type { Browser, BrowserContextOptions, Page } from "playwright";
import { startPreview } from "./preview.ts";

type Viewport = { name: string; options: BrowserContextOptions; minTarget: number };

const PORT = 4174;
const WORKERS = Math.min(2, availableParallelism());
const MIN_TEXT_PX = 13;
const VIEWPORTS: ReadonlyArray<Viewport> = [
	{ name: "phone", options: { ...devices["Pixel 7"], deviceScaleFactor: 1 }, minTarget: 44 },
	{
		name: "small phone",
		options: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 },
		minTarget: 44,
	},
	{
		name: "smallest phone",
		options: { ...devices["Pixel 7"], viewport: { width: 320, height: 640 }, deviceScaleFactor: 1 },
		minTarget: 44,
	},
	{
		name: "landscape phone",
		options: { ...devices["Pixel 7 landscape"], deviceScaleFactor: 1 },
		minTarget: 44,
	},
	{ name: "desktop", options: { viewport: { width: 1280, height: 900 } }, minTarget: 24 },
];
const IGNORED_CONSOLE = /GPU stall|WebGL|GL Driver Message/;

const slugs = readdirSync("engines")
	.filter((f) => f.endsWith(".json"))
	.map((f) => f.replace(/\.json$/, ""))
	.toSorted();
const ENGLISH = ["/", ...slugs.map((s) => `/engines/${s}`), "/privacy", "/licenses"];
const PATHS = [...ENGLISH, ...ENGLISH.map((p) => (p === "/" ? "/ja" : `/ja${p}`)), "/no-such-page"];
const SAMPLES = new Set([
	"/engines/2jz-gte",
	"/engines/flat-six-993",
	"/engines/1lr-gue",
	"/engines/13b-rew",
	"/ja/engines/13b-rew",
]);
const EXTREMES = new Set(["smallest phone", "desktop"]);

const layoutProblems = (page: Page, minTarget: number) =>
	page.evaluate(
		({ minText, minTarget }) => {
			const problems: Array<string> = [];
			for (const svg of document.querySelectorAll("svg")) {
				const chargers = svg.querySelectorAll("[data-turbo]").length;
				if (chargers > 1) {
					problems.push(`one section draws ${chargers} turbochargers: draw them on one bank only`);
				}
			}
			const doc = document.documentElement;
			if (doc.scrollWidth > doc.clientWidth) {
				problems.push(`page is ${doc.scrollWidth}px wide in a ${doc.clientWidth}px view`);
			}
			for (const el of document.querySelectorAll("body *")) {
				const box = el.getBoundingClientRect();
				const style = getComputedStyle(el);
				const shown =
					box.width > 0 &&
					box.height > 0 &&
					style.visibility !== "hidden" &&
					el.closest("[aria-hidden='true'], [visibility='hidden']") === null;
				if (!shown) {
					continue;
				}
				const label = (el.textContent ?? "").trim().slice(0, 40);
				const text = [...el.childNodes].some(
					(n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
				);
				const ctm = el.closest("svg")?.getScreenCTM() ?? null;
				const size =
					Number.parseFloat(style.fontSize) * (ctm === null ? 1 : Math.hypot(ctm.a, ctm.b));
				if (text && ctm === null && el.scrollWidth > el.clientWidth + 1) {
					problems.push(
						`text runs ${el.scrollWidth - el.clientWidth}px out of its box: "${label}"`,
					);
				}
				if (text && size < minText) {
					problems.push(`${size.toFixed(1)}px text: "${label}"`);
				}
				const target = el.matches("a[href], button, [tabindex='0']") && el.closest("p") === null;
				if (target && (box.height < minTarget || box.width < minTarget)) {
					problems.push(`${Math.round(box.width)}x${Math.round(box.height)} target: "${label}"`);
				}
			}
			return problems;
		},
		{ minText: MIN_TEXT_PX, minTarget },
	);

const focusProblems = async (page: Page) => {
	const problems: Array<string> = [];
	for (let i = 0; i < 6; i++) {
		await page.keyboard.press("Tab");
		const seen = await page.evaluate(() => {
			const el = document.activeElement;
			if (el === null || el === document.body) {
				return null;
			}
			const style = getComputedStyle(el);
			const ring = style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0;
			return { ring, label: (el.textContent ?? "").trim().slice(0, 40) };
		});
		if (seen !== null && !seen.ring) {
			problems.push(`no focus ring on "${seen.label}"`);
		}
	}
	return problems;
};

const stageProblems = async (page: Page) => {
	const problems: Array<string> = [];
	const stage = page.locator("section[data-chapter]");
	await stage.scrollIntoViewIfNeeded();
	const canvas = page.locator("section[data-chapter] canvas");
	await page
		.waitForFunction(() => document.querySelector("[data-balloons][style]") !== null, null, {
			timeout: 15_000,
		})
		.catch((error: unknown) =>
			problems.push(`stage drew no frame: ${String(error).split("\n")[0] ?? ""}`),
		);
	const box = await canvas.boundingBox();
	if (box === null || box.width < 100 || box.height < 100) {
		problems.push("3D canvas is missing or tiny");
	}
	const open = page.getByRole("button", { name: /^(Open parts list|部品表を開く)$/ });
	const drawer = await open.isVisible();
	if (drawer) {
		await open.tap();
	}
	const crossed = await page.evaluate(() => {
		const stage = document.querySelector("section[data-chapter]");
		const list = stage?.querySelector("table");
		if (stage === null || list === null || list === undefined) {
			return [];
		}
		const area = list.getBoundingClientRect();
		return [...stage.querySelectorAll<HTMLElement>("h2, p")].flatMap((el) => {
			const r = el.getBoundingClientRect();
			const outside = !el.contains(list) && el.closest("table") === null;
			const seen = el.checkVisibility() && r.height > 0;
			const hit =
				r.bottom > area.top && r.top < area.bottom && r.right > area.left && r.left < area.right;
			return outside && seen && hit ? [el.textContent?.trim() ?? ""] : [];
		});
	});
	for (const text of crossed) {
		problems.push(`the open parts list overlaps "${text}"`);
	}
	const lists = await page.locator("table:has(tbody tr[tabindex='0']):visible").count();
	if (lists !== 1) {
		problems.push(`${lists} parts lists on screen, expected 1`);
	}
	const row = page.locator("tbody tr[tabindex='0']:visible").nth(1);
	await row.focus();
	const litOnceMounted = await page
		.waitForFunction(
			() => document.querySelectorAll("[data-balloon][data-lit]").length === 1,
			null,
			{
				timeout: 15_000,
			},
		)
		.then(() => 1)
		.catch(() => page.locator("[data-balloon][data-lit]").count());
	if (litOnceMounted !== 1) {
		problems.push(`focusing a parts row lit ${litOnceMounted} balloons, expected 1`);
	}
	await page.keyboard.press("Tab");
	if (drawer) {
		await page.getByRole("button", { name: /^(Close parts list|部品表を閉じる)$/ }).tap();
	}
	return problems;
};

const assemblyProblems = async (page: Page) => {
	await page.evaluate(() => {
		const stage = document.querySelector("section[data-chapter]");
		if (stage !== null) {
			scrollTo(0, stage.getBoundingClientRect().top + scrollY + 1);
		}
	});
	const settled = await page
		.waitForFunction(
			() =>
				document.querySelector<HTMLElement>("section[data-chapter]")?.dataset["chapter"] === "0",
			null,
			{ timeout: 15_000 },
		)
		.then(() => true)
		.catch(() => false);
	if (!settled) {
		return ["the engine did not reassemble after scrolling back to the stage"];
	}
	const toggle = page.getByRole("button", { name: /^(Open parts list|部品表を開く)$/ });
	const panel = await toggle.isVisible();
	const canvasHeight = () =>
		page.evaluate(
			() =>
				document.querySelector("section[data-chapter] canvas")?.getBoundingClientRect().height ?? 0,
		);
	const closedHeight = panel ? await canvasHeight() : 0;
	if (panel) {
		await toggle.tap();
	}
	const scope = panel ? "section[data-chapter]" : "section[aria-labelledby='parts']";
	await page.locator(`${scope} tbody tr[tabindex='0']`).last().focus();
	await page.waitForTimeout(600);
	const seen = await page.evaluate(() => {
		const stage = document.querySelector<HTMLElement>("section[data-chapter]");
		const box = stage?.querySelector("canvas")?.getBoundingClientRect();
		const shown = box === undefined ? 0 : Math.min(innerHeight, box.bottom) - Math.max(0, box.top);
		return { chapter: stage?.dataset["chapter"], shown };
	});
	const problems: Array<string> = [];
	if (seen.chapter !== "0") {
		problems.push(`reaching the last parts row took the engine apart (chapter ${seen.chapter})`);
	}
	if (seen.shown < 100) {
		problems.push(
			`the engine is off screen (${Math.round(seen.shown)}px) beside the last parts row`,
		);
	}
	if (panel) {
		await page.getByRole("button", { name: /^(Close parts list|部品表を閉じる)$/ }).tap();
		await page.waitForTimeout(300);
		const rows = await page.locator("section[data-chapter] tbody tr").count();
		const reopened = await canvasHeight();
		if (rows > 0) {
			problems.push(`closing the parts list left ${rows} rows on screen`);
		}
		if (Math.abs(reopened - closedHeight) > 1) {
			problems.push(
				`closing the parts list did not give the engine its height back (${Math.round(closedHeight)}px -> ${Math.round(reopened)}px)`,
			);
		}
	}
	return problems;
};

const navProblems = async (page: Page) => {
	await page.locator("section[data-chapter]").scrollIntoViewIfNeeded();
	await page.mouse.wheel(0, 2000);
	const next = page.locator("a[rel='next']").first();
	const href = await next.getAttribute("href");
	await next.click();
	await page.waitForURL(`**${href ?? ""}`);
	const chapter = await page.locator("section[data-chapter]").getAttribute("data-chapter");
	return chapter === "0" ? [] : [`chapter ${chapter} carried over to ${href}`];
};

const languageProblems = async (page: Page) => {
	const boxes = () =>
		page.locator("header nav a").evaluateAll((links) =>
			links.map((a) => {
				const r = a.getBoundingClientRect();
				return [Math.round(r.x), Math.round(r.width)];
			}),
		);
	const before = await boxes();
	const link = page.locator("header nav a[hreflang]");
	const href = await link.getAttribute("href");
	await link.click();
	await page.waitForURL(`**${href ?? ""}`);
	const after = await boxes();
	return JSON.stringify(before) === JSON.stringify(after)
		? []
		: [
				`switching language moved the masthead links ${JSON.stringify(before)} -> ${JSON.stringify(after)}`,
			];
};

const visit = async (browser: Browser, base: string, v: Viewport, path: string) => {
	const context = await browser.newContext(v.options);
	const page = await context.newPage();
	const errors: Array<string> = [];
	page.on("pageerror", (e) => errors.push(`page error: ${e.message}`));
	page.on("console", (m) => {
		const own = m.location().url === page.url() && m.text().includes("404");
		if (m.type() === "error" && !own && !IGNORED_CONSOLE.test(m.text())) {
			errors.push(`console: ${m.text()}`);
		}
	});
	try {
		await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
		const problems = [...(await layoutProblems(page, v.minTarget)), ...(await focusProblems(page))];
		if (SAMPLES.has(path)) {
			problems.push(
				...(await stageProblems(page)),
				...(await assemblyProblems(page)),
				...(await navProblems(page)),
				...(await languageProblems(page)),
			);
		}
		return [...problems, ...errors].map((p) => `${v.name} ${path}: ${p}`);
	} finally {
		await context.close();
	}
};

const { base, stop } = await startPreview(PORT);
const withBrowser = async (run: (browser: Browser) => Promise<void>) => {
	const browser = await chromium.launch({
		executablePath: globalThis.process.env["UX_CHROMIUM"],
		args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
	});
	try {
		await run(browser);
	} finally {
		await browser.close();
	}
};
try {
	const views = VIEWPORTS.flatMap((v) =>
		PATHS.flatMap((path) => (SAMPLES.has(path) || EXTREMES.has(v.name) ? [{ v, path }] : [])),
	);
	const found: Array<ReadonlyArray<string>> = [];
	let next = 0;
	const worker = async (browser: Browser) => {
		for (let at = next++; at < views.length; at = next++) {
			const view = views[at];
			if (view !== undefined) {
				found[at] = await visit(browser, base, view.v, view.path);
			}
		}
	};
	await Promise.all(Array.from({ length: WORKERS }, () => withBrowser(worker)));
	const failures = found.flat();
	const runs = views.length;
	console.log(
		`ux: ${runs} page views (every page at 320px and on desktop; the 3D stage, parts list and sheet links on ${SAMPLES.size} sample sheets at every size), ${failures.length} problems`,
	);
	if (failures.length > 0) {
		throw new Error(`UX check failed:\n- ${failures.join("\n- ")}`);
	}
} finally {
	await stop();
}
