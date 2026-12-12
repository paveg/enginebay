import { useId } from "react";
import type { PistonSpot, RotorSpot, SectionSpot } from "../engines";
import { formatMm } from "../lib/engine";
import { STROKES } from "../lib/cycle";
import { housing, rotorPose } from "../lib/rotary";
import type { Point } from "../lib/rotary";
import {
	camOutline,
	camTransform,
	chartRows,
	cycleOf,
	followerPath,
	pistonFrame,
	pistonPose,
	readoutAt,
	rodPath,
	rotorFrame,
	rotorPoseAt,
	valveTransform,
} from "../cycle/pose";
import type { CycleShape, PistonFrame, PistonShape, ReadoutKey, RotaryShape } from "../cycle/pose";
import { Button } from "./Button";
import styles from "./CycleFigure.module.css";
import drawing from "./SectionDrawing.module.css";
import { Balloons } from "./drawing/Balloons";
import { Block } from "./drawing/Block";
import { flankControl } from "./drawing/flank";

export type CycleCallout = { item: number; spot: SectionSpot };

export type CycleFigureProps = {
	shape: CycleShape;
	label: string;
	callouts?: ReadonlyArray<CycleCallout>;
	lettering?: { wide: number; narrow: number };
	firingEstimated?: boolean;
};

const ARROW = 0.035;
const MOVING: ReadonlySet<SectionSpot> = new Set<SectionSpot>(["rod", "piston", "rotor"]);
const START_FRACTION = 1 / 8;

const startDeg = (shape: CycleShape) => cycleOf(shape) * START_FRACTION;

const pistonSpot = (spot: SectionSpot): spot is PistonSpot =>
	spot !== "housing" && spot !== "rotor" && spot !== "shaft";

const sparkPath = (r: number) =>
	[0, 45, 90, 135]
		.map((a) => {
			const t = (a * Math.PI) / 180;
			return `M${-r * Math.cos(t)} ${-r * Math.sin(t)}L${r * Math.cos(t)} ${r * Math.sin(t)}`;
		})
		.join("");

const Hatches = ({ id, unit }: { id: string; unit: number }) => (
	<defs>
		{[0.09, 0.045, 0.035, 0.07].map((gap, stroke) => (
			<pattern
				key={gap}
				id={`${id}-h${stroke}`}
				patternUnits="userSpaceOnUse"
				width={unit * gap}
				height={unit * gap}
				patternTransform={`rotate(${stroke === 2 ? -45 : 45})`}
			>
				<line className={styles.hatch} data-hatch={stroke} x1={0} y1={0} x2={0} y2={unit * gap} />
			</pattern>
		))}
	</defs>
);

const Ring = ({ radius, unit }: { radius: number; unit: number }) => {
	const ticks = [];
	for (let a = 0; a < 360; a += 10) {
		const t = (a * Math.PI) / 180;
		const long = a % 90 === 0;
		const l = long ? unit * 0.08 : a % 30 === 0 ? unit * 0.05 : unit * 0.025;
		ticks.push(
			<path
				key={a}
				d={`M${radius * Math.cos(t)} ${radius * Math.sin(t)}L${(radius + l) * Math.cos(t)} ${(radius + l) * Math.sin(t)}`}
			/>,
		);
	}
	return (
		<g className={styles.ring}>
			<circle cx={0} cy={0} r={radius} />
			{ticks}
		</g>
	);
};

type DrawingProps = {
	shape: PistonShape;
	lettering: number;
	callouts: ReadonlyArray<CycleCallout>;
	label: string;
};

const PistonDrawing = ({ shape, lettering, callouts, label }: DrawingProps) => {
	const id = useId();
	const f: PistonFrame = pistonFrame(shape, lettering);
	const b = f.bore;
	const s = f.s;
	const half = b / 2;
	const caseH = b * 0.9;
	const p = pistonPose(f, startDeg(shape));
	const arrow = b * ARROW;
	const bd = { x: f.boreDimX, from: -half, to: half };
	const sd = { y: half + s.finDepth + b * 0.3, from: s.crownTravel.from, to: s.crownTravel.to };
	const headH = half + s.finDepth * 0.7;
	const x0 = s.head.from;
	const pinned = callouts.flatMap(({ item, spot }) => {
		if (!pistonSpot(spot)) {
			return [];
		}
		const at = spot === "rod" || spot === "piston" ? p.moving[spot] : f.still[spot];
		return [{ item, at, follows: MOVING.has(spot) ? spot : undefined }];
	});
	return (
		<svg
			className={drawing.drawing}
			viewBox={`${f.view.x} ${f.view.y} ${f.view.width} ${f.view.height}`}
			role="img"
			aria-label={label}
			data-drawing=""
		>
			<Hatches id={id} unit={b} />
			<g className={drawing.centre}>
				<path d={`M${f.view.x + b * 0.2} 0H${f.view.x + f.view.width - b * 0.2}`} />
			</g>
			<rect
				data-charge=""
				data-hatch-id={id}
				x={p.crownX}
				y={-half}
				width={s.head.from - p.crownX}
				height={b}
				fill={`url(#${id}-h${p.stroke})`}
			/>
			<Block s={s} bore={b} water={shape.cooling === "water"} />
			<g className={drawing.part}>
				{f.valves.map((v) => (
					<path
						key={v.key}
						d={`M${x0} ${v.side * b * 0.1}Q${x0 + b * 0.3} ${v.side * b * 0.12} ${x0 + b * 0.36} ${v.side * headH}M${x0} ${v.side * b * 0.4}Q${x0 + b * 0.12} ${v.side * b * 0.45} ${x0 + b * 0.14} ${v.side * headH}`}
					/>
				))}
			</g>
			<rect
				className={drawing.part}
				x={-s.caseHalf}
				y={-caseH}
				width={s.caseHalf * 2}
				height={caseH * 2}
				rx={b * 0.08}
			/>
			<Ring radius={s.crankRadius + b * 0.28} unit={b} />
			<g data-crank="" transform={`rotate(${-p.crankDeg})`}>
				<rect
					className={drawing.part}
					x={-b * 0.34}
					y={-b * 0.26}
					width={s.crankRadius + b * 0.52}
					height={b * 0.52}
					rx={b * 0.24}
				/>
				<path
					className={styles.pointer}
					d={`M${-s.crankRadius * 0.4} 0H${s.crankRadius + b * 0.38}`}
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
				const w = b * 0.15;
				const neck = b * 0.07;
				const lift = p.lift[v.key];
				return (
					<g key={v.key}>
						<g data-valve={v.key} transform={valveTransform(lift)}>
							<path
								className={drawing.solid}
								d={`M${v.seatX} ${v.y - w}V${v.y + w}L${v.seatX + neck} ${v.y + w * 0.25}V${v.y - w * 0.25}Z`}
							/>
							<path className={drawing.part} d={`M${v.seatX + neck} ${v.y}H${v.tipX}`} />
						</g>
						{v.pivot === null ? null : (
							<g className={drawing.part}>
								<circle cx={v.pivot[0] + b * 0.02} cy={v.pivot[1]} r={b * 0.035} />
								<path
									d={`M${v.pivot[0] + b * 0.02} ${v.pivot[1] + v.side * b * 0.035}V${v.pivot[1] + v.side * b * 0.12}`}
								/>
							</g>
						)}
						<path className={drawing.solid} data-follower={v.key} d={followerPath(f, v, lift)} />
						<g data-cam={v.key} transform={camTransform(v, p.camDeg[v.key])}>
							<path className={drawing.part} d={camOutline(f, v)} />
							<circle className={drawing.part} cx={0} cy={0} r={b * 0.025} />
						</g>
					</g>
				);
			})}
			<g transform={`translate(${f.spark[0]} ${f.spark[1]})`}>
				<path className={styles.spark} data-spark="" d={sparkPath(b * 0.07)} />
			</g>
			<g className={drawing.dimension}>
				<path
					d={`M${s.head.to} ${bd.from}H${bd.x + arrow * 2}M${s.head.to} ${bd.to}H${bd.x + arrow * 2}M${bd.x} ${bd.from}V${bd.to}`}
				/>
				<path
					d={`M${bd.x - arrow} ${bd.from + arrow * 2}L${bd.x} ${bd.from}L${bd.x + arrow} ${bd.from + arrow * 2}M${bd.x - arrow} ${bd.to - arrow * 2}L${bd.x} ${bd.to}L${bd.x + arrow} ${bd.to - arrow * 2}`}
				/>
				<path
					d={`M${sd.from} ${half}V${sd.y + arrow * 2}M${sd.to} ${half}V${sd.y + arrow * 2}M${sd.from} ${sd.y}H${sd.to}`}
				/>
				<path
					d={`M${sd.from + arrow * 2} ${sd.y - arrow}L${sd.from} ${sd.y}L${sd.from + arrow * 2} ${sd.y + arrow}M${sd.to - arrow * 2} ${sd.y - arrow}L${sd.to} ${sd.y}L${sd.to - arrow * 2} ${sd.y + arrow}`}
				/>
			</g>
			<g className={drawing.dimensionText} fontSize={b * 0.13 * lettering}>
				<text x={bd.x + arrow * 3} y={b * 0.045}>
					Ø {formatMm(shape.boreMm)}
				</text>
				<text x={(sd.from + sd.to) / 2} y={sd.y + b * 0.2} textAnchor="middle">
					{formatMm(shape.strokeMm)}
				</text>
			</g>
			<Balloons pinned={pinned} view={f.view} unit={b} lettering={lettering} />
		</svg>
	);
};

const flip = ([x, y]: Point): Point => [x, -y];

const outline = (pts: ReadonlyArray<Point>) =>
	`${pts
		.map(flip)
		.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`)
		.join("")}Z`;

const plugMark = ([x, y]: Point, out: number) => {
	const n = Math.hypot(x, y);
	return `M${x} ${y}L${x + (x / n) * out} ${y + (y / n) * out}`;
};

type RotorDrawingProps = {
	shape: RotaryShape;
	lettering: number;
	callouts: ReadonlyArray<CycleCallout>;
	label: string;
};

const RotorCycleDrawing = ({ shape, lettering, callouts, label }: RotorDrawingProps) => {
	const id = useId();
	const f = rotorFrame(shape);
	const R = f.radius;
	const e = f.eccentricity;
	const p = rotorPoseAt(f, startDeg(shape));
	const still = rotorPose({ radiusMm: R, eccentricityMm: 0 }, 0).apexes.map(flip);
	const flanks = still
		.map((a, i) => {
			const next = still[(i + 1) % 3] ?? a;
			const [qx, qy] = flankControl(a, next, [0, 0], R);
			return `${i === 0 ? `M${a[0]} ${a[1]}` : ""}Q${qx} ${qy} ${next[0]} ${next[1]}`;
		})
		.join("");
	const pinned = callouts.flatMap(({ item, spot }) =>
		spot === "housing" || spot === "rotor" || spot === "shaft"
			? [
					{
						item,
						at: spot === "rotor" ? p.moving.rotor : f.still[spot satisfies RotorSpot],
						follows: spot === "rotor" ? spot : undefined,
					},
				]
			: [],
	);
	return (
		<svg
			className={drawing.drawing}
			viewBox={`${f.view.x} ${f.view.y} ${f.view.width} ${f.view.height}`}
			role="img"
			aria-label={label}
			data-drawing=""
		>
			<Hatches id={id} unit={R} />
			<g className={drawing.centre}>
				<path d={`M${f.view.x} 0H${-f.view.x}M0 ${-f.view.x}V${f.view.x}`} />
			</g>
			<path
				className={drawing.part}
				d={outline(housing({ radiusMm: R * 1.28, eccentricityMm: e }, 240))}
			/>
			<path data-charge="" data-hatch-id={id} d={p.chamber} fill={`url(#${id}-h${p.stroke})`} />
			<path
				className={drawing.part}
				d={outline(housing({ radiusMm: R, eccentricityMm: e }, 240))}
			/>
			<g className={drawing.part}>
				{f.plugs.map((at) => (
					<path key={at[0]} d={plugMark(at, R * 0.28)} />
				))}
			</g>
			<g data-rotor="" transform={`translate(${p.centre[0]} ${p.centre[1]}) rotate(${-p.turnDeg})`}>
				<path className={drawing.solid} d={`${flanks}Z`} />
				<circle className={drawing.part} cx={0} cy={0} r={R * 0.42} />
				<circle className={drawing.solid} cx={0} cy={0} r={R * 0.3} />
			</g>
			<g className={styles.hidden}>
				<ellipse cx={f.ports.in[0]} cy={f.ports.in[1]} rx={R * 0.16} ry={R * 0.07} />
				<ellipse cx={f.ports.ex[0]} cy={f.ports.ex[1]} rx={R * 0.16} ry={R * 0.07} />
			</g>
			<circle className={drawing.solid} cx={0} cy={0} r={R * 0.16} />
			<path
				className={styles.pointer}
				data-shaft=""
				transform={`rotate(${-p.shaftDeg})`}
				d={`M0 0L${R * 0.15} 0`}
			/>
			<g transform={`translate(${f.spark[0]} ${f.spark[1]})`}>
				<path className={styles.spark} data-spark="" d={sparkPath(R * 0.07)} />
			</g>
			<Balloons pinned={pinned} view={f.view} unit={R} lettering={lettering} />
		</svg>
	);
};

const SCALE = [0, 1, 2, 3, 4] as const;

const Chart = ({ shape, estimated }: { shape: CycleShape; estimated: boolean }) => {
	const opening = readoutAt(shape, startDeg(shape));
	const cycle = cycleOf(shape);
	const rows = chartRows(shape);
	const piston = shape.kind === "piston";
	return (
		<div className={styles.chart}>
			<p className={styles.chartTitle}>
				{piston ? "Firing chart, every cylinder" : "Firing chart, every rotor face"}
				{estimated ? " (firing order estimated)" : ""}
			</p>
			<div className={styles.grid}>
				<div className={styles.head}>
					<span className={styles.corner}>{piston ? "Cyl" : "Face"}</span>
					<div className={styles.scale} aria-hidden="true">
						{SCALE.map((q) => (
							<span key={q} className={styles.scaleMark} data-at={q}>
								{(q * cycle) / 4}°
							</span>
						))}
					</div>
				</div>
				<div className={styles.lanes}>
					{rows.map((row) => (
						<div key={row.label} className={styles.row}>
							<span className={styles.rowLabel}>{row.label}</span>
							<span className={styles.laneBox}>
								<svg
									className={styles.fill}
									viewBox={`0 0 ${cycle} 1`}
									preserveAspectRatio="none"
									aria-hidden="true"
								>
									{row.segments.map((seg) => (
										<rect
											key={`${seg.stroke}-${seg.from}`}
											className={styles.segment}
											data-stroke={seg.stroke}
											x={seg.from}
											y={0}
											width={seg.to - seg.from}
											height={1}
										/>
									))}
									<path className={styles.fire} d={`M${row.fireAt} 0V1`} />
								</svg>
							</span>
						</div>
					))}
					<div className={styles.cursorLayer}>
						<svg
							className={styles.fill}
							viewBox={`0 0 ${cycle} 1`}
							preserveAspectRatio="none"
							aria-hidden="true"
						>
							<path className={styles.cursor} data-cursor="" d={`M${startDeg(shape)} 0V1`} />
						</svg>
					</div>
				</div>
				<div className={styles.track} data-track="">
					<button
						type="button"
						className={styles.thumb}
						data-thumb=""
						role="slider"
						aria-label={piston ? "Crank angle" : "Shaft angle"}
						aria-valuemin={0}
						aria-valuemax={cycle}
						aria-valuenow={Math.round(startDeg(shape))}
						aria-valuetext={`${opening.angle}, ${opening.stroke}`}
					>
						<span className={styles.grip} />
					</button>
				</div>
			</div>
			<ul className={styles.legend}>
				{STROKES.map((name, i) => (
					<li key={name}>
						<svg className={styles.swatch} viewBox="0 0 4 3" aria-hidden="true">
							<rect className={styles.segment} data-stroke={i} x={0} y={0} width={4} height={3} />
						</svg>
						{name}
					</li>
				))}
			</ul>
		</div>
	);
};

const readouts = (shape: CycleShape): ReadonlyArray<{ key: ReadoutKey; label: string }> =>
	shape.kind === "piston"
		? [
				{ key: "angle", label: "Crank" },
				{ key: "stroke", label: "Cylinder 1" },
				{ key: "travel", label: "From TDC" },
				{ key: "volume", label: "Volume" },
			]
		: [
				{ key: "angle", label: "Shaft" },
				{ key: "stroke", label: "Face 1A" },
				{ key: "travel", label: "Rotor" },
				{ key: "volume", label: "Chamber" },
			];

export const CycleFigure = ({
	shape,
	label,
	callouts = [],
	lettering = { wide: 1, narrow: 1 },
	firingEstimated = false,
}: CycleFigureProps) => {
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
	const start = startDeg(shape);
	const stroke = Math.floor((start * 4) / cycleOf(shape));
	const initial = readoutAt(shape, start);
	return (
		<div ref={attach} className={styles.cycle} data-cycle="" data-stroke={stroke}>
			{shape.kind === "piston" ? (
				<>
					<div className={styles.wide}>
						<PistonDrawing
							shape={shape}
							lettering={lettering.wide}
							callouts={callouts}
							label={label}
						/>
					</div>
					<div className={styles.narrow}>
						<PistonDrawing
							shape={shape}
							lettering={lettering.narrow}
							callouts={callouts}
							label={label}
						/>
					</div>
				</>
			) : (
				<div className={styles.square}>
					<RotorCycleDrawing
						shape={shape}
						lettering={lettering.wide}
						callouts={callouts}
						label={label}
					/>
				</div>
			)}
			<div className={styles.panel}>
				<dl className={styles.readout}>
					{readouts(shape).map((r) => (
						<div key={r.key} className={styles.cell}>
							<dt className={styles.cellLabel}>{r.label}</dt>
							<dd className={styles.cellValue} data-readout={r.key}>
								{initial[r.key]}
							</dd>
						</div>
					))}
				</dl>
				<span className={styles.play} data-cycle-play="">
					<Button variant="secondary">
						<span className={styles.whenPlaying}>Stop</span>
						<span className={styles.whenPaused}>Turn over</span>
					</Button>
				</span>
			</div>
			<Chart shape={shape} estimated={firingEstimated} />
			<p className={styles.hint}>
				Drag the marker under the chart to turn the {shape.kind === "piston" ? "crank" : "shaft"} by
				hand; let go and it settles on the nearest dead centre.
			</p>
		</div>
	);
};
