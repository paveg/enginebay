import { useId } from "react";
import { PISTON_CYCLE_DEG, ROTOR_CYCLE_DEG, STROKES, strokeStart } from "../lib/cycle";
import { housing, rotorPose } from "../lib/rotary";
import type { Point } from "../lib/rotary";
import {
	camTransform,
	pistonFrame,
	pistonPose,
	readoutAt,
	rotorFrame,
	rodPath,
	rotorPoseAt,
	valveTransform,
} from "../cycle/pose";
import type { CycleShape, PistonFrame, RotorFrame } from "../cycle/pose";
import styles from "./CycleFigure.module.css";
import drawing from "./SectionDrawing.module.css";
import { Block } from "./drawing/Block";
import { flankControl } from "./drawing/flank";

export type CycleFigureProps = { shape: CycleShape; label: string };

const camOutline = (f: PistonFrame) => {
	const pts: Array<string> = [];
	for (let a = -180; a < 180; a += 5) {
		const lobe = Math.abs(a) < 60 ? Math.cos((Math.PI * a) / 120) ** 2 : 0;
		const r = f.camRadius + f.maxLift * lobe;
		const t = (a * Math.PI) / 180;
		pts.push(`${pts.length === 0 ? "M" : "L"}${r * Math.cos(t)} ${r * Math.sin(t)}`);
	}
	return `${pts.join("")}Z`;
};

const spark = (r: number) =>
	[0, 45, 90, 135]
		.map((a) => {
			const t = (a * Math.PI) / 180;
			return `M${-r * Math.cos(t)} ${-r * Math.sin(t)}L${r * Math.cos(t)} ${r * Math.sin(t)}`;
		})
		.join("");

const PISTON_START = strokeStart(0, PISTON_CYCLE_DEG) + PISTON_CYCLE_DEG / 8;
const ROTOR_START = strokeStart(0, ROTOR_CYCLE_DEG) + ROTOR_CYCLE_DEG / 8;

const PistonCycle = ({ f, water }: { f: PistonFrame; water: boolean }) => {
	const b = f.bore;
	const s = f.s;
	const p = pistonPose(f, PISTON_START);
	const half = b / 2;
	const caseH = b * 0.9;
	const cam = camOutline(f);
	return (
		<>
			<g className={drawing.centre}>
				<path d={`M${f.view.x + b * 0.1} 0H${f.view.x + f.view.width - b * 0.1}`} />
			</g>
			<rect
				className={styles.charge}
				data-charge=""
				x={p.crownX}
				y={-half}
				width={s.head.from - p.crownX}
				height={b}
			/>
			<Block s={s} bore={b} water={water} />
			<rect
				className={drawing.part}
				x={-s.caseHalf}
				y={-caseH}
				width={s.caseHalf * 2}
				height={caseH * 2}
				rx={b * 0.08}
			/>
			<g data-crank="" transform={`rotate(${-p.crankDeg})`}>
				<rect
					className={drawing.part}
					x={-b * 0.34}
					y={-b * 0.26}
					width={s.crankRadius + b * 0.52}
					height={b * 0.52}
					rx={b * 0.24}
				/>
			</g>
			<circle className={drawing.solid} cx={0} cy={0} r={b * 0.2} />
			<path className={drawing.solid} data-rod="" d={rodPath(b, p.crankPin, p.pinX)} />
			<g data-crank="" transform={`rotate(${-p.crankDeg})`}>
				<circle className={drawing.solid} cx={s.crankRadius} cy={0} r={b * 0.15} />
			</g>
			<g data-piston="" transform={`translate(${p.pinX} 0)`}>
				<rect
					className={drawing.solid}
					x={s.piston.pinOffset - s.piston.length}
					y={-half + b * 0.02}
					width={s.piston.length}
					height={b * 0.96}
					rx={b * 0.03}
				/>
				<path
					className={drawing.part}
					d={`M${s.piston.pinOffset - b * 0.08} ${-half}V${half}M${s.piston.pinOffset - b * 0.14} ${-half}V${half}`}
				/>
				<circle className={drawing.solid} cx={0} cy={0} r={b * 0.09} />
			</g>
			{f.valves.map((v) => {
				const [sx, sy] = v.seat;
				const [ax, ay] = v.along;
				const w = b * 0.15;
				const neck = b * 0.07;
				const headH = half + s.finDepth * 0.7;
				const x0 = s.head.from;
				const side = v.side;
				return (
					<g key={v.key}>
						<path
							className={drawing.part}
							d={`M${x0} ${side * b * 0.1}Q${x0 + b * 0.3} ${side * b * 0.12} ${x0 + b * 0.36} ${side * headH}M${x0} ${side * b * 0.4}Q${x0 + b * 0.12} ${side * b * 0.45} ${x0 + b * 0.14} ${side * headH}`}
						/>
						<g data-valve={v.key} transform={valveTransform(v, p.lift[v.key])}>
							<path
								className={drawing.solid}
								d={`M${sx - ay * w} ${sy + ax * w}L${sx + ay * w} ${sy - ax * w}L${sx + ay * w * 0.25 - ax * neck} ${sy - ax * w * 0.25 - ay * neck}L${sx - ay * w * 0.25 - ax * neck} ${sy + ax * w * 0.25 - ay * neck}Z`}
							/>
							<path
								className={drawing.part}
								d={`M${sx - ax * neck} ${sy - ay * neck}L${v.tip[0]} ${v.tip[1]}`}
							/>
						</g>
						<g data-cam={v.key} transform={camTransform(v, p.camDeg[v.key])}>
							<path className={drawing.part} d={cam} />
							<circle className={drawing.part} cx={0} cy={0} r={b * 0.03} />
						</g>
					</g>
				);
			})}
			<g transform={`translate(${f.spark[0]} ${f.spark[1]})`}>
				<path className={styles.spark} data-spark="" d={spark(b * 0.08)} />
			</g>
		</>
	);
};

const flip = ([x, y]: Point): Point => [x, -y];

const outline = (pts: ReadonlyArray<Point>) =>
	`${pts
		.map(flip)
		.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`)
		.join("")}Z`;

const mark = (at: Point, out: number) => {
	const [x, y] = at;
	const n = Math.hypot(x, y);
	return `M${x} ${y}L${x + (x / n) * out} ${y + (y / n) * out}`;
};

const RotorCycle = ({ f }: { f: RotorFrame }) => {
	const R = f.radius;
	const e = f.eccentricity;
	const p = rotorPoseAt(f, ROTOR_START);
	const still = rotorPose({ radiusMm: R, eccentricityMm: 0 }, 0).apexes.map(flip);
	const flanks = still
		.map((a, i) => {
			const next = still[(i + 1) % 3] ?? a;
			const [qx, qy] = flankControl(a, next, [0, 0], R);
			return `${i === 0 ? `M${a[0]} ${a[1]}` : ""}Q${qx} ${qy} ${next[0]} ${next[1]}`;
		})
		.join("");
	return (
		<>
			<g className={drawing.centre}>
				<path d={`M${f.view.x} 0H${-f.view.x}M0 ${f.view.y}V${-f.view.y}`} />
			</g>
			<path
				className={drawing.part}
				d={outline(housing({ radiusMm: R * 1.28, eccentricityMm: e }, 240))}
			/>
			<path className={styles.charge} data-charge="" d={p.chamber} />
			<path
				className={drawing.part}
				d={outline(housing({ radiusMm: R, eccentricityMm: e }, 240))}
			/>
			<g className={drawing.part}>
				{f.plugs.map((at) => (
					<path key={at[0]} d={mark(at, R * 0.28)} />
				))}
			</g>
			<g data-rotor="" transform={`translate(${p.centre[0]} ${p.centre[1]}) rotate(${-p.turnDeg})`}>
				<path className={drawing.solid} d={`${flanks}Z`} />
				<circle className={drawing.part} cx={0} cy={0} r={R * 0.42} />
				<circle className={drawing.solid} cx={0} cy={0} r={R * 0.3} />
			</g>
			<g className={styles.port}>
				<ellipse cx={f.ports.in[0]} cy={f.ports.in[1]} rx={R * 0.16} ry={R * 0.07} />
				<ellipse cx={f.ports.ex[0]} cy={f.ports.ex[1]} rx={R * 0.16} ry={R * 0.07} />
			</g>
			<circle className={drawing.solid} cx={0} cy={0} r={R * 0.16} />
			<path
				className={drawing.part}
				data-shaft=""
				transform={`rotate(${-p.shaftDeg})`}
				d={`M0 0L${R * 0.14} 0`}
			/>
			<g transform={`translate(${f.spark[0]} ${f.spark[1]})`}>
				<path className={styles.spark} data-spark="" d={spark(R * 0.07)} />
			</g>
		</>
	);
};

const NOTES = {
	piston: "Inlet valve above the bore, exhaust below.",
	rotary:
		"Side ports dashed (hidden): inlet left, exhaust right. Spark plugs below. One chamber is shaded.",
} as const;

export const CycleFigure = ({ shape, label }: CycleFigureProps) => {
	const id = useId();
	const attach = (root: HTMLDivElement | null) => {
		if (root === null) {
			return undefined;
		}
		let stop: (() => void) | null = null;
		let live = true;
		const near = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting)) {
					return;
				}
				near.disconnect();
				void import("../cycle/play")
					.then(({ playCycle }) => {
						if (live) {
							stop = playCycle(root, shape);
						}
					})
					.catch(() => {
						root.dataset.fallback = "";
					});
			},
			{ rootMargin: "50% 0px" },
		);
		near.observe(root);
		return () => {
			live = false;
			near.disconnect();
			stop?.();
		};
	};
	const piston = shape.kind === "piston";
	const pf = piston ? pistonFrame(shape.boreMm, shape.strokeMm, shape.rodMm) : null;
	const rf = piston ? null : rotorFrame(shape.radiusMm, shape.eccentricityMm);
	const view = pf?.view ?? rf?.view ?? { x: 0, y: 0, width: 1, height: 1 };
	const start = piston ? PISTON_START : ROTOR_START;
	const cycle = piston ? PISTON_CYCLE_DEG : ROTOR_CYCLE_DEG;
	const stroke = Math.floor((start * STROKES.length) / cycle);
	return (
		<div ref={attach} className={styles.cycle} data-cycle={shape.kind} data-stroke={stroke}>
			<svg
				className={piston ? styles.piston : styles.rotor}
				viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
				role="img"
				aria-label={label}
			>
				{pf === null ? null : (
					<PistonCycle f={pf} water={shape.kind === "piston" && shape.cooling === "water"} />
				)}
				{rf === null ? null : <RotorCycle f={rf} />}
			</svg>
			<p className={styles.note}>{NOTES[shape.kind]}</p>
			<div className={styles.controls}>
				<button type="button" className={styles.play} data-cycle-play="" aria-controls={id}>
					<span className={styles.whenPlaying}>Pause</span>
					<span className={styles.whenPaused}>Play</span>
				</button>
				<ol id={id} className={styles.strokes}>
					{STROKES.map((name, i) => (
						<li key={name}>
							<button
								type="button"
								className={styles.stroke}
								data-cycle-seek={i}
								aria-pressed={i === stroke}
							>
								<span className={styles.number}>{String(i + 1).padStart(2, "0")}</span>
								{name}
							</button>
						</li>
					))}
				</ol>
				<p className={styles.readout} data-cycle-readout="">
					{readoutAt(shape.kind, start)}
				</p>
			</div>
		</div>
	);
};
