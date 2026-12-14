import { createDraggable } from "animejs/draggable";
import { spring } from "animejs/easings";
import { createTimeline } from "animejs/timeline";
import { PISTON_CYCLE_DEG, STROKES } from "../lib/cycle";
import type { Point } from "../lib/rotary";
import {
	INDICATOR_STEP,
	camTransform,
	cycleOf,
	followerPath,
	impellerTransform,
	indicatorTable,
	pistonFrame,
	bankPose,
	readoutAt,
	rodPath,
	rotorFrame,
	rotorPoseAt,
	tracePath,
	valveTransform,
} from "./pose";
import type { CycleShape, PistonPose, PistonShape, ReadoutWords, RotaryShape } from "./pose";

const MS_PER_STROKE = { piston: 1100, rotary: 1300 } as const;
const START_FRACTION = 1 / 8;
const KEY_STEP = 5;
const FIRING_WINDOW = 18;
const IDLE_WAIT_MS = 2000;
const FIRE_FROM = 345;
const FIRE_TO = 365;
const INJECT = { direct: [25, 160], port: [560, 700] } as const;

type Draw = (deg: number) => number;

const leaders = (svg: SVGSVGElement) =>
	[...svg.querySelectorAll<SVGPathElement>("[data-follows]")].map((el) => ({
		el,
		spot: el.dataset.follows,
		from: el.dataset.from ?? "0 0",
	}));

const follow = (list: ReturnType<typeof leaders>, at: Record<string, Point>) => {
	for (const { el, spot, from } of list) {
		const point = spot === undefined ? undefined : at[spot];
		if (point !== undefined) {
			el.setAttribute("d", `M${from}L${point[0]} ${point[1]}`);
		}
	}
};

const within = (deg: number, from: number, to: number) => {
	const d = ((deg % PISTON_CYCLE_DEG) + PISTON_CYCLE_DEG) % PISTON_CYCLE_DEG;
	return d >= from && d < to;
};

const pistonDraw = (svg: SVGSVGElement, shape: PistonShape): Draw => {
	const f = pistonFrame(shape);
	const cranks = [...svg.querySelectorAll("[data-crank]")];
	const lines = leaders(svg);
	const banks = shape.banks.map((bank, i) => {
		const one = (name: string, key = String(i)) => svg.querySelector(`[data-${name}="${key}"]`);
		const charge = svg.querySelector<SVGElement>(`[data-charge="${i}"]`);
		return {
			bank,
			rod: one("rod"),
			piston: one("piston"),
			charge,
			hatch: charge?.dataset.hatchId ?? "",
			spark: one("spark"),
			impeller: one("impeller"),
			sprays: [...svg.querySelectorAll<SVGElement>(`[data-spray="${i}"]`)].map((el) => ({
				el,
				kind: el.dataset.kind === "port" ? ("port" as const) : ("direct" as const),
			})),
			parts: f.valves.map((v) => ({
				v,
				valve: one("valve", `${i}-${v.key}`),
				follower: one("follower", `${i}-${v.key}`),
				cam: one("cam", `${i}-${v.key}`),
				press: one("press", `${i}-${v.key}`),
			})),
		};
	});
	return (deg) => {
		let first: PistonPose | null = null;
		for (const [i, b] of banks.entries()) {
			const local = deg - b.bank.offsetDeg;
			const p = bankPose(f, b.bank, i, deg);
			first ??= p;
			b.rod?.setAttribute("d", rodPath(f.bore, p.crankPin, p.pinX));
			b.piston?.setAttribute("transform", `translate(${p.pinX} 0)`);
			b.charge?.setAttribute("x", String(p.crownX));
			b.charge?.setAttribute("width", String(f.s.head.from - p.crownX));
			b.charge?.setAttribute("fill", `url(#${b.hatch}-h${p.stroke})`);
			b.spark?.toggleAttribute("data-on", within(local, FIRE_FROM, FIRE_TO));
			for (const spray of b.sprays) {
				const [from, to] = INJECT[spray.kind];
				spray.el.toggleAttribute("data-on", within(local, from, to));
			}
			if (f.turbo !== null) {
				b.impeller?.setAttribute("transform", impellerTransform(f.turbo, p.crankDeg));
			}
			for (const { v, valve, follower, cam, press } of b.parts) {
				press?.toggleAttribute("data-on", p.lift[v.key] > 0);
				valve?.setAttribute("transform", valveTransform(p.lift[v.key]));
				follower?.setAttribute("d", followerPath(f, v, p.lift[v.key]));
				cam?.setAttribute("transform", camTransform(v, p.camDeg[v.key]));
			}
		}
		if (first === null) {
			return 0;
		}
		for (const crank of cranks) {
			crank.setAttribute("transform", `rotate(${-first.crankDeg})`);
		}
		follow(lines, {
			rod: first.moving.rod,
			piston: first.moving.piston,
		});
		return first.stroke;
	};
};

const rotorDraw = (svg: SVGSVGElement, shape: RotaryShape): Draw => {
	const f = rotorFrame(shape);
	const rotor = svg.querySelector("[data-rotor]");
	const shaft = svg.querySelector("[data-shaft]");
	const charge = svg.querySelector<SVGElement>("[data-charge]");
	const hatch = charge?.dataset.hatchId ?? "";
	const impeller = svg.querySelector("[data-impeller]");
	const lines = leaders(svg);
	return (deg) => {
		const p = rotorPoseAt(f, deg);
		rotor?.setAttribute(
			"transform",
			`translate(${p.centre[0]} ${p.centre[1]}) rotate(${-p.turnDeg})`,
		);
		shaft?.setAttribute("transform", `rotate(${-p.shaftDeg})`);
		if (f.turbo !== null) {
			impeller?.setAttribute("transform", impellerTransform(f.turbo, p.shaftDeg));
		}
		charge?.setAttribute("d", p.chamber);
		charge?.setAttribute("fill", `url(#${hatch}-h${p.stroke})`);
		follow(lines, p.moving);
		return p.stroke;
	};
};

export const playCycle = (
	root: HTMLElement,
	shape: CycleShape,
	words: ReadoutWords,
): (() => void) => {
	const cycle = cycleOf(shape);
	const duration = MS_PER_STROKE[shape.kind] * STROKES.length;
	const firingAt = cycle / 2;
	const drawers = [...root.querySelectorAll<SVGSVGElement>("[data-drawing]")].map((svg) =>
		shape.kind === "piston" ? pistonDraw(svg, shape) : rotorDraw(svg, shape),
	);
	const cursor = root.querySelector("[data-cursor]");
	const trace = root.querySelector("[data-trace]");
	const pen = root.querySelector("[data-pen]");
	const card = indicatorTable(shape);
	const track = root.querySelector<HTMLElement>("[data-track]");
	const thumb = root.querySelector<HTMLElement>("[data-thumb]");
	const button = root.querySelector<HTMLButtonElement>("[data-cycle-play] button");
	const cells = [...root.querySelectorAll<HTMLElement>("[data-readout]")];
	if (track === null || thumb === null) {
		return () => undefined;
	}
	const clock = { deg: cycle * START_FRACTION };
	let value = clock.deg;
	let shown = -1;
	let dragging = false;
	const travel = () => Math.max(0, track.clientWidth - thumb.offsetWidth);

	const render = (at: number) => {
		value = Math.min(cycle, Math.max(0, at));
		const deg = value % cycle;
		let stroke = 0;
		for (const draw of drawers) {
			stroke = draw(deg);
		}
		cursor?.setAttribute("d", `M${deg} 0V1`);
		trace?.setAttribute("d", tracePath(card, deg));
		const [px, py] = card[Math.floor(deg / INDICATOR_STEP)] ?? [0, 0];
		pen?.setAttribute("cx", String(px));
		pen?.setAttribute("cy", String(py));
		const values = readoutAt(shape, deg, words);
		for (const cell of cells) {
			const key = cell.dataset.readout;
			if (key === "angle" || key === "stroke" || key === "travel" || key === "volume") {
				cell.textContent = values[key];
			}
		}
		root.toggleAttribute("data-firing", deg >= firingAt - 4 && deg < firingAt + FIRING_WINDOW);
		thumb.setAttribute("aria-valuenow", String(Math.round(value)));
		thumb.setAttribute("aria-valuetext", `${values.angle}, ${values.stroke}`);
		if (stroke !== shown) {
			shown = stroke;
			root.dataset.stroke = String(stroke);
		}
	};

	const drag = createDraggable(thumb, {
		container: track,
		y: false,
		snap: () => travel() / 4,
		releaseEase: spring({ stiffness: 80, damping: 11 }),
		velocityMultiplier: 0,
		cursor: false,
		onGrab: () => {
			dragging = true;
			tl.pause();
		},
		onUpdate: (d) => {
			if (dragging) {
				render(d.progressX * cycle);
			}
		},
		onSettle: (d) => {
			if (!dragging) {
				return;
			}
			dragging = false;
			settle((Math.round(d.progressX * 4) / 4) * cycle);
			sync();
		},
	});

	const place = () => drag.setX((value / cycle) * travel(), true);
	const settle = (at: number) => {
		const to = Math.min(cycle, Math.max(0, at));
		clock.deg = to;
		tl.seek((to / cycle) * duration);
		render(to);
		place();
	};

	const tl = createTimeline({
		loop: true,
		autoplay: false,
		onUpdate: () => {
			if (!dragging) {
				render(clock.deg);
				place();
			}
		},
	}).add(clock, { deg: [0, cycle], duration, ease: "linear" }, 0);
	for (const [i, name] of STROKES.entries()) {
		tl.label(name, (i * duration) / STROKES.length);
	}

	const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	let wanted = !reduced;
	let visible = false;
	const sync = () => {
		root.toggleAttribute("data-playing", wanted);
		button?.setAttribute("aria-pressed", String(wanted));
		if (wanted && visible && !dragging) {
			tl.play();
		} else {
			tl.pause();
		}
	};
	const jump = (deg: number) => {
		wanted = false;
		settle(deg);
		sync();
	};
	const onPlay = () => {
		wanted = !wanted;
		sync();
	};
	const onKey = (event: KeyboardEvent) => {
		const now = value;
		const moves = new Map([
			["ArrowRight", now + KEY_STEP],
			["ArrowUp", now + KEY_STEP],
			["ArrowLeft", now - KEY_STEP],
			["ArrowDown", now - KEY_STEP],
			["PageUp", now + cycle / 4],
			["PageDown", now - cycle / 4],
			["Home", 0],
			["End", cycle],
		]);
		const next = moves.get(event.key);
		if (next !== undefined) {
			event.preventDefault();
			jump(next);
		}
	};
	const onResize = () => place();
	button?.addEventListener("click", onPlay);
	thumb.addEventListener("keydown", onKey);
	const resized = new ResizeObserver(onResize);
	resized.observe(track);
	const seen = new IntersectionObserver(
		(entries) => {
			visible = entries.some((e) => e.isIntersecting);
			sync();
		},
		{ threshold: 0.2 },
	);
	let live = true;
	const watch = () => {
		if (live) {
			seen.observe(root);
		}
	};
	if ("requestIdleCallback" in window) {
		window.requestIdleCallback(watch, { timeout: IDLE_WAIT_MS });
	} else {
		globalThis.setTimeout(watch, IDLE_WAIT_MS / 4);
	}
	settle(value);
	root.dataset.ready = "";
	sync();
	return () => {
		live = false;
		seen.disconnect();
		resized.disconnect();
		button?.removeEventListener("click", onPlay);
		thumb.removeEventListener("keydown", onKey);
		drag.revert();
		tl.revert();
	};
};
