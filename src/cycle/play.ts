import { createDraggable } from "animejs/draggable";
import { spring } from "animejs/easings";
import { createTimeline } from "animejs/timeline";
import { STROKES } from "../lib/cycle";
import type { Point } from "../lib/rotary";
import {
	camTransform,
	cycleOf,
	followerPath,
	pistonFrame,
	pistonPose,
	readoutAt,
	rodPath,
	rotorFrame,
	rotorPoseAt,
	valveTransform,
} from "./pose";
import type { CycleShape, PistonShape, RotaryShape } from "./pose";

const MS_PER_STROKE = { piston: 1100, rotary: 1300 } as const;
const START_FRACTION = 1 / 8;
const KEY_STEP = 5;
const FIRING_WINDOW = 18;
const IDLE_WAIT_MS = 2000;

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

const pistonDraw = (svg: SVGSVGElement, shape: PistonShape): Draw => {
	const f = pistonFrame(shape);
	const cranks = [...svg.querySelectorAll("[data-crank]")];
	const rod = svg.querySelector("[data-rod]");
	const piston = svg.querySelector("[data-piston]");
	const charge = svg.querySelector<SVGElement>("[data-charge]");
	const hatch = charge?.dataset.hatchId ?? "";
	const lines = leaders(svg);
	const parts = f.valves.map((v) => ({
		v,
		valve: svg.querySelector(`[data-valve="${v.key}"]`),
		follower: svg.querySelector(`[data-follower="${v.key}"]`),
		cam: svg.querySelector(`[data-cam="${v.key}"]`),
	}));
	return (deg) => {
		const p = pistonPose(f, deg);
		for (const crank of cranks) {
			crank.setAttribute("transform", `rotate(${-p.crankDeg})`);
		}
		rod?.setAttribute("d", rodPath(f.bore, p.crankPin, p.pinX));
		piston?.setAttribute("transform", `translate(${p.pinX} 0)`);
		charge?.setAttribute("x", String(p.crownX));
		charge?.setAttribute("width", String(f.s.head.from - p.crownX));
		charge?.setAttribute("fill", `url(#${hatch}-h${p.stroke})`);
		for (const { v, valve, follower, cam } of parts) {
			valve?.setAttribute("transform", valveTransform(p.lift[v.key]));
			follower?.setAttribute("d", followerPath(f, v, p.lift[v.key]));
			cam?.setAttribute("transform", camTransform(v, p.camDeg[v.key]));
		}
		follow(lines, p.moving);
		return p.stroke;
	};
};

const rotorDraw = (svg: SVGSVGElement, shape: RotaryShape): Draw => {
	const f = rotorFrame(shape);
	const rotor = svg.querySelector("[data-rotor]");
	const shaft = svg.querySelector("[data-shaft]");
	const charge = svg.querySelector<SVGElement>("[data-charge]");
	const hatch = charge?.dataset.hatchId ?? "";
	const lines = leaders(svg);
	return (deg) => {
		const p = rotorPoseAt(f, deg);
		rotor?.setAttribute(
			"transform",
			`translate(${p.centre[0]} ${p.centre[1]}) rotate(${-p.turnDeg})`,
		);
		shaft?.setAttribute("transform", `rotate(${-p.shaftDeg})`);
		charge?.setAttribute("d", p.chamber);
		charge?.setAttribute("fill", `url(#${hatch}-h${p.stroke})`);
		follow(lines, p.moving);
		return p.stroke;
	};
};

export const playCycle = (root: HTMLElement, shape: CycleShape): (() => void) => {
	const cycle = cycleOf(shape);
	const duration = MS_PER_STROKE[shape.kind] * STROKES.length;
	const firingAt = cycle / 2;
	const drawers = [...root.querySelectorAll<SVGSVGElement>("[data-drawing]")].map((svg) =>
		shape.kind === "piston" ? pistonDraw(svg, shape) : rotorDraw(svg, shape),
	);
	const cursor = root.querySelector("[data-cursor]");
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
		const values = readoutAt(shape, deg);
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
