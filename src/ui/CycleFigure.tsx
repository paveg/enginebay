import { useId } from "react";
import type { RotorSpot } from "../engines";
import { STROKES } from "../lib/cycle";
import { housing, rotorPose } from "../lib/rotary";
import type { Point } from "../lib/rotary";
import {
	INDICATOR_BOX,
	INDICATOR_STEP,
	chartRows,
	cycleOf,
	indicatorTable,
	readoutAt,
	rotorFrame,
	rotorPoseAt,
	tracePath,
} from "../cycle/pose";
import type { CycleShape, PistonShape, ReadoutKey, RotaryShape, RotorFrame } from "../cycle/pose";
import { formatRatio } from "../lib/engine";
import { Button } from "./Button";
import styles from "./CycleFigure.module.css";
import drawing from "./SectionDrawing.module.css";
import { Balloons } from "./drawing/Balloons";
import { Charger } from "./drawing/Charger";
import { PistonDrawing, Plug } from "./drawing/PistonCycle";
import type { CycleCallout } from "./drawing/PistonCycle";
import { Hatches, sparkPath } from "./drawing/cycleParts";
import { flankControl } from "./drawing/flank";

export type { CycleCallout } from "./drawing/PistonCycle";

const TURBO_NOTE = {
	single: "",
	"twin-scroll": "; the turbo's twin-scroll housing is split",
	parallel: "; the second of the twin turbos is dashed",
	sequential: "; the secondary turbo is dashed, behind its cut-in valve",
} as const;

const sectionTitle = (shape: CycleShape): string => {
	if (shape.kind === "rotary") {
		return "Section through rotor 1; the hatched chamber is face 1A";
	}
	const [, across] = shape.banks;
	if (across === undefined) {
		return "Section through cylinder 1";
	}
	const how =
		across.axisDeg === 180
			? "opposed across the crank"
			: `${across.axisDeg}° apart on one crank pin`;
	return `Section through cylinders 1 and ${across.n}, ${how}`;
};

const listed = (items: ReadonlyArray<string>): string =>
	items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

const schematicNote = (shape: CycleShape, rodEstimated: boolean): string => {
	const turbos = shape.turbo === undefined ? [] : ["turbos"];
	const [published, drawn] =
		shape.kind === "rotary"
			? [
					["rotor radius", "eccentricity", "rotor width", "compression"],
					["ports", "plugs", ...turbos],
				]
			: [
					["bore", "stroke", ...(rodEstimated ? [] : ["rod length"]), "compression"],
					["valve gear", "ports", "injectors", ...turbos],
				];
	const rod = shape.kind === "piston" && rodEstimated ? "; the rod length is estimated" : "";
	return `A schematic, not a factory drawing: ${listed(published)} are the published figures${rod}; ${listed(drawn)} show the layout, not their exact shape, size or timing.`;
};

const sectionCaption = (shape: CycleShape): string =>
	`${sectionTitle(shape)}${shape.kind === "piston" && shape.valveLift === "switched" ? "; the switched high-lift cam lobes are dashed" : ""}${shape.turbo === undefined ? "" : TURBO_NOTE[shape.turbo]}`;

export type CycleFigureProps = {
	shape: CycleShape;
	label: string;
	callouts?: ReadonlyArray<CycleCallout>;
	lettering?: { wide: number; narrow: number };
	firingEstimated?: boolean;
	rodEstimated?: boolean;
};

const START_FRACTION = 1 / 8;

const startDeg = (shape: CycleShape) => cycleOf(shape) * START_FRACTION;

const flip = ([x, y]: Point): Point => [x, -y];

const outline = (pts: ReadonlyArray<Point>) =>
	`${pts
		.map(flip)
		.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`)
		.join("")}Z`;

const outwardDeg = ([x, y]: Point) => (Math.atan2(-y, x) * 180) / Math.PI;

type RotorDrawingProps = {
	shape: RotaryShape;
	lettering: number;
	callouts: ReadonlyArray<CycleCallout>;
	label: string;
	detail?: boolean;
};

const rotorDetail = (f: RotorFrame) => {
	const [a, b] = f.plugs;
	return { cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 - f.radius * 0.08, r: f.radius * 0.42 };
};

const RotorCycleDrawing = ({
	shape,
	lettering,
	callouts,
	label,
	detail = false,
}: RotorDrawingProps) => {
	const id = useId();
	const f = rotorFrame(shape);
	const zoom = rotorDetail(f);
	const view = detail
		? { x: zoom.cx - zoom.r, y: zoom.cy - zoom.r, width: zoom.r * 2, height: zoom.r * 2 }
		: f.view;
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
		!detail && (spot === "housing" || spot === "rotor" || spot === "shaft")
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
			viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
			role={detail ? undefined : "img"}
			aria-label={detail ? undefined : label}
			aria-hidden={detail ? "true" : undefined}
			data-drawing=""
		>
			<Hatches id={id} unit={R} />
			{detail ? (
				<clipPath id={`${id}-clip`}>
					<circle cx={zoom.cx} cy={zoom.cy} r={zoom.r} />
				</clipPath>
			) : null}
			<g clipPath={detail ? `url(#${id}-clip)` : undefined}>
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
				{f.plugs.map((at) => (
					<Plug key={at[0]} at={at} b={R * 0.55} turnDeg={outwardDeg(at)} />
				))}
				<g
					data-rotor=""
					transform={`translate(${p.centre[0]} ${p.centre[1]}) rotate(${-p.turnDeg})`}
				>
					<path className={drawing.solid} d={`${flanks}Z`} />
					<circle className={drawing.part} cx={0} cy={0} r={R * 0.42} />
					<circle className={drawing.solid} cx={0} cy={0} r={R * 0.3} />
				</g>
				<g className={styles.hidden}>
					<ellipse cx={f.ports.in[0]} cy={f.ports.in[1]} rx={R * 0.16} ry={R * 0.07} />
				</g>
				<path
					className={drawing.part}
					d={f.ports.ex
						.map(([x, y], i) => `M${x} ${y}L${f.exhaustOut[i]?.[0]} ${f.exhaustOut[i]?.[1]}`)
						.join("")}
				/>
				{f.turbo === null ? null : (
					<Charger
						turbo={f.turbo}
						feed={`M${(f.exhaustOut[0][0] + f.exhaustOut[1][0]) / 2} ${(f.exhaustOut[0][1] + f.exhaustOut[1][1]) / 2}V${f.turbo.centre[1]}H${f.turbo.centre[0] - f.turbo.radius * 0.95}`}
						spinDeg={p.shaftDeg}
						bank="0"
					/>
				)}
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
			</g>
			{detail ? (
				<circle className={drawing.part} cx={zoom.cx} cy={zoom.cy} r={zoom.r} />
			) : (
				<>
					<circle className={styles.detailMark} cx={zoom.cx} cy={zoom.cy} r={zoom.r} />
					<Balloons
						pinned={[...pinned, { item: 0, at: [zoom.cx, zoom.cy + zoom.r], mark: "A" }]}
						view={f.view}
						unit={R}
						lettering={lettering}
					/>
				</>
			)}
		</svg>
	);
};

const SCALE = [0, 1, 2, 3, 4] as const;

const Indicator = ({ shape, start }: { shape: CycleShape; start: number }) => {
	const points = indicatorTable(shape);
	const loop = tracePath(points, cycleOf(shape));
	const { left, right, top, bottom } = INDICATOR_BOX;
	const pen = points[Math.floor(start / INDICATOR_STEP)] ?? [left, bottom];
	return (
		<svg className={styles.indicator} viewBox="0 0 120 100" aria-hidden="true">
			<path className={styles.axis} d={`M${left} ${top - 4}V${bottom}H${right + 4}`} />
			<path className={styles.loop} d={loop} />
			<path className={styles.trace} data-trace="" d={tracePath(points, start)} />
			<circle className={styles.pen} data-pen="" cx={pen[0]} cy={pen[1]} r={1.6} />
			<g className={styles.axisText} fontSize={6.5}>
				<text x={left + 2} y={top - 1} textAnchor="start">
					log p
				</text>
				<text x={(left + right) / 2} y={bottom + 9} textAnchor="middle">
					log V
				</text>
				<text x={left} y={bottom + 9} textAnchor="middle">
					TDC
				</text>
				<text x={right} y={bottom + 9} textAnchor="middle">
					BDC
				</text>
			</g>
		</svg>
	);
};

const drawnRows = (shape: CycleShape): ReadonlyArray<string> =>
	shape.kind === "piston" ? shape.banks.map((b) => String(b.n)) : ["1A"];

const Chart = ({ shape, estimated }: { shape: CycleShape; estimated: boolean }) => {
	const drawn = drawnRows(shape);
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
							<span
								className={styles.rowLabel}
								data-drawn={drawn.includes(row.label) ? "" : undefined}
							>
								{row.label}
							</span>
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

const detailCaption = (shape: PistonShape): string => {
	const fuel = {
		port: "injector in the inlet port",
		direct: "injector in the chamber",
		dual: "injectors in the port and the chamber",
	}[shape.injection];
	const plugs = shape.plugs === 2 ? "two plugs" : "plug";
	return `Detail A, enlarged: chamber, ${plugs}, ${fuel}`;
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
	rodEstimated = false,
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
							startDeg={start}
						/>
					</div>
					<div className={styles.narrow}>
						<PistonDrawing
							shape={shape}
							lettering={lettering.narrow}
							callouts={callouts}
							label={label}
							startDeg={start}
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
			<p className={styles.caption}>{sectionCaption(shape)}</p>
			<p className={styles.caption}>{schematicNote(shape, rodEstimated)}</p>
			<div className={styles.plates}>
				{shape.kind === "piston" ? (
					<figure className={styles.plate}>
						<div className={styles.detail}>
							<PistonDrawing
								shape={shape}
								lettering={1}
								callouts={[]}
								label={label}
								startDeg={start}
								detail
							/>
						</div>
						<figcaption className={styles.caption}>{detailCaption(shape)}</figcaption>
					</figure>
				) : (
					<figure className={styles.plate}>
						<div className={styles.detail}>
							<RotorCycleDrawing shape={shape} lettering={1} callouts={[]} label={label} detail />
						</div>
						<figcaption className={styles.caption}>
							Detail A, enlarged: leading and trailing plugs
						</figcaption>
					</figure>
				)}
				<figure className={styles.plate}>
					<Indicator shape={shape} start={start} />
					<figcaption className={styles.caption}>
						{`Indicator diagram, ${shape.kind === "piston" ? "cylinder 1" : "rotor face 1A"}, log scales: the ideal cycle at ${formatRatio(shape.compression)} compression, not a measurement`}
					</figcaption>
				</figure>
			</div>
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
