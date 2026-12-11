import { createTimeline } from "animejs/timeline";
import { PISTON_CYCLE_DEG, ROTOR_CYCLE_DEG, STROKES } from "../lib/cycle";
import {
	camTransform,
	pistonFrame,
	pistonPose,
	readoutAt,
	rodPath,
	rotorFrame,
	rotorPoseAt,
	valveTransform,
} from "./pose";
import type { CycleShape } from "./pose";

const MS_PER_STROKE = { piston: 900, rotary: 1100 } as const;
const START_FRACTION = 1 / 8;

type Draw = (deg: number) => number;

const pistonDraw = (root: HTMLElement, shape: Extract<CycleShape, { kind: "piston" }>): Draw => {
	const f = pistonFrame(shape.boreMm, shape.strokeMm, shape.rodMm);
	const cranks = [...root.querySelectorAll("[data-crank]")];
	const rod = root.querySelector("[data-rod]");
	const piston = root.querySelector("[data-piston]");
	const charge = root.querySelector("[data-charge]");
	const parts = f.valves.map((v) => ({
		v,
		valve: root.querySelector(`[data-valve="${v.key}"]`),
		cam: root.querySelector(`[data-cam="${v.key}"]`),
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
		for (const { v, valve, cam } of parts) {
			valve?.setAttribute("transform", valveTransform(v, p.lift[v.key]));
			cam?.setAttribute("transform", camTransform(v, p.camDeg[v.key]));
		}
		return p.stroke;
	};
};

const rotorDraw = (root: HTMLElement, shape: Extract<CycleShape, { kind: "rotary" }>): Draw => {
	const f = rotorFrame(shape.radiusMm, shape.eccentricityMm);
	const rotor = root.querySelector("[data-rotor]");
	const shaft = root.querySelector("[data-shaft]");
	const charge = root.querySelector("[data-charge]");
	return (deg) => {
		const p = rotorPoseAt(f, deg);
		rotor?.setAttribute(
			"transform",
			`translate(${p.centre[0]} ${p.centre[1]}) rotate(${-p.turnDeg})`,
		);
		shaft?.setAttribute("transform", `rotate(${-p.shaftDeg})`);
		charge?.setAttribute("d", p.chamber);
		return p.stroke;
	};
};

export const playCycle = (root: HTMLElement, shape: CycleShape): (() => void) => {
	const cycle = shape.kind === "piston" ? PISTON_CYCLE_DEG : ROTOR_CYCLE_DEG;
	const perStroke = MS_PER_STROKE[shape.kind];
	const draw = shape.kind === "piston" ? pistonDraw(root, shape) : rotorDraw(root, shape);
	const seeks = [...root.querySelectorAll<HTMLButtonElement>("[data-cycle-seek]")];
	const play = root.querySelector<HTMLButtonElement>("[data-cycle-play]");
	const readout = root.querySelector("[data-cycle-readout]");
	const charge = root.querySelector("[data-charge]");
	const spark = root.querySelector("[data-spark]");
	const state = { deg: 0 };
	let shown = -1;
	const render = () => {
		const stroke = draw(state.deg);
		if (readout !== null) {
			readout.textContent = readoutAt(shape.kind, state.deg);
		}
		if (stroke !== shown) {
			shown = stroke;
			root.dataset.stroke = String(stroke);
			seeks.forEach((b, i) => b.setAttribute("aria-pressed", String(i === stroke)));
		}
	};
	const firing = 2 * perStroke;
	const tl = createTimeline({ loop: true, autoplay: false, onUpdate: render })
		.add(state, { deg: [0, cycle], duration: perStroke * STROKES.length, ease: "linear" }, 0)
		.add(charge ?? [], { opacity: [0.06, 0.2], duration: perStroke, ease: "linear" }, 0)
		.add(charge ?? [], { opacity: [0.2, 0.36], duration: perStroke, ease: "inQuad" }, perStroke)
		.add(charge ?? [], { opacity: [0.7, 0.18], duration: perStroke, ease: "outCubic" }, firing)
		.add(
			charge ?? [],
			{ opacity: [0.18, 0.04], duration: perStroke, ease: "linear" },
			3 * perStroke,
		)
		.add(
			spark ?? [],
			{ opacity: [0, 1], scale: [0.3, 1.25], duration: 80, ease: "outQuad" },
			firing - 60,
		)
		.add(
			spark ?? [],
			{ opacity: [1, 0], scale: [1.25, 0.8], duration: 320, ease: "inQuad" },
			firing + 20,
		);
	for (const [i, name] of STROKES.entries()) {
		tl.label(name, i * perStroke);
	}

	const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	let wanted = !reduced;
	let visible = false;
	const sync = () => {
		root.toggleAttribute("data-playing", wanted);
		play?.setAttribute("aria-pressed", String(wanted));
		if (wanted && visible) {
			tl.play();
		} else {
			tl.pause();
		}
	};
	const seekTo = (ms: number) => {
		tl.seek(ms);
		state.deg = (ms / (perStroke * STROKES.length)) * cycle;
		render();
	};
	const onPlay = () => {
		wanted = !wanted;
		sync();
	};
	const onSeeks = seeks.map((button, i) => ({
		button,
		on: () => {
			wanted = false;
			seekTo((i + 0.5) * perStroke);
			sync();
		},
	}));
	play?.addEventListener("click", onPlay);
	for (const { button, on } of onSeeks) {
		button.addEventListener("click", on);
	}
	const seen = new IntersectionObserver(
		(entries) => {
			visible = entries.some((e) => e.isIntersecting);
			sync();
		},
		{ threshold: 0.25 },
	);
	seen.observe(root);
	seekTo(START_FRACTION * perStroke * STROKES.length);
	root.dataset.ready = "";
	sync();
	return () => {
		seen.disconnect();
		play?.removeEventListener("click", onPlay);
		for (const { button, on } of onSeeks) {
			button.removeEventListener("click", on);
		}
		tl.revert();
	};
};
