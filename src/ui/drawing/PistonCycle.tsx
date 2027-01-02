import { useId } from "react";
import type { ReactNode } from "react";
import type { PistonSpot, SectionSpot } from "../../engines";
import { formatMm } from "../../lib/engine";
import { opposed } from "../../lib/cylinders";
import type { SectionBank } from "../../lib/cylinders";
import type { Point } from "../../lib/rotary";
import {
	bankPin,
	bankPose,
	bankTransform,
	camOutline,
	camTransform,
	followerPath,
	pistonFrame,
	rodPath,
	valveTransform,
} from "../../cycle/pose";
import type { Injector, PistonFrame, PistonPose, PistonShape, Turbo, View } from "../../cycle/pose";
import styles from "../CycleFigure.module.css";
import drawing from "../SectionDrawing.module.css";
import { Balloons } from "./Balloons";
import type { Pinned } from "./Balloons";
import { Block } from "./Block";
import { Charger } from "./Charger";
import { Hatches, Ring, sparkPath } from "./cycleParts";

export type CycleCallout = { item: number; spot: SectionSpot };

const ARROW = 0.035;
const MOVING: ReadonlySet<SectionSpot> = new Set<SectionSpot>(["rod", "piston"]);
const SWITCHED_LOBE = 1.45;

const pistonSpot = (spot: SectionSpot): spot is PistonSpot =>
	spot !== "housing" && spot !== "rotor" && spot !== "shaft";

type Placed = { bank: SectionBank; i: number; pose: PistonPose };

const Bank = ({ at, children }: { at: Placed; children: ReactNode }) => (
	<g data-bank={at.i} transform={bankTransform(at.bank, at.i)}>
		{children}
	</g>
);

const Ports = ({ f }: { f: PistonFrame }) => {
	const b = f.bore;
	const x0 = f.s.head.from;
	const headH = b / 2 + f.s.finDepth * 0.7;
	return (
		<g className={drawing.part}>
			{f.valves.map((v) => (
				<path
					key={v.key}
					d={`M${x0} ${v.side * b * 0.1}Q${x0 + b * 0.3} ${v.side * b * 0.12} ${x0 + b * 0.36} ${v.side * headH}M${x0} ${v.side * b * 0.4}Q${x0 + b * 0.12} ${v.side * b * 0.45} ${x0 + b * 0.14} ${v.side * headH}`}
				/>
			))}
		</g>
	);
};

const Piston = ({ f, at }: { f: PistonFrame; at: Placed }) => {
	const b = f.bore;
	const half = b / 2;
	const s = f.s;
	return (
		<g data-piston={at.i} transform={`translate(${at.pose.pinX} 0)`}>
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
				d={`M${s.piston.pinOffset - b * 0.05} ${-half + b * 0.02}V${half - b * 0.02}M${s.piston.pinOffset - b * 0.09} ${-half + b * 0.02}V${half - b * 0.02}M${s.piston.pinOffset - b * 0.13} ${-half + b * 0.02}V${half - b * 0.02}`}
			/>
			<circle className={drawing.solid} cx={0} cy={0} r={b * 0.09} />
		</g>
	);
};

const Valves = ({ f, at, switched }: { f: PistonFrame; at: Placed; switched: boolean }) => {
	const b = f.bore;
	const shared = f.shape.camsPerHead === 1;
	return f.valves.map((v) => {
		const w = b * 0.15;
		const neck = b * 0.07;
		const lift = at.pose.lift[v.key];
		const behind = shared && v.key === "ex";
		return (
			<g key={v.key} data-press={`${at.i}-${v.key}`} data-on={lift > 0 ? "" : undefined}>
				<g data-valve={`${at.i}-${v.key}`} transform={valveTransform(lift)}>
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
							d={
								v.pushrod === null
									? `M${v.pivot[0] + b * 0.02} ${v.pivot[1] + v.side * b * 0.035}V${v.pivot[1] + v.side * b * 0.12}`
									: `M${v.pivot[0] + b * 0.055} ${v.pivot[1]}H${v.pivot[0] + b * 0.14}`
							}
						/>
					</g>
				)}
				<path
					className={drawing.solid}
					data-follower={`${at.i}-${v.key}`}
					d={followerPath(f, v, lift)}
				/>
				<g data-cam={`${at.i}-${v.key}`} transform={camTransform(v, at.pose.camDeg[v.key])}>
					{switched ? <path className={styles.hidden} d={camOutline(f, v, SWITCHED_LOBE)} /> : null}
					<path
						className={behind ? `${drawing.part} ${styles.behind}` : drawing.part}
						d={camOutline(f, v)}
					/>
					<circle className={drawing.part} cx={0} cy={0} r={b * 0.025} />
				</g>
			</g>
		);
	});
};

export const Plug = ({ at, b, turnDeg = 0 }: { at: Point; b: number; turnDeg?: number }) => (
	<g transform={`translate(${at[0]} ${at[1]})${turnDeg === 0 ? "" : ` rotate(${-turnDeg})`}`}>
		<path
			className={drawing.solid}
			d={`M${b * 0.03} ${-b * 0.025}H${b * 0.17}V${-b * 0.045}H${b * 0.25}V${-b * 0.025}H${b * 0.44}V${b * 0.025}H${b * 0.25}V${b * 0.045}H${b * 0.17}V${b * 0.025}H${b * 0.03}Z`}
		/>
		<path className={drawing.part} d={`M${b * 0.03} 0H${-b * 0.015}V${b * 0.02}`} />
		<path
			className={drawing.part}
			d={`M${b * 0.3} ${-b * 0.025}V${b * 0.025}M${b * 0.35} ${-b * 0.025}V${b * 0.025}`}
		/>
	</g>
);

const Nozzle = ({ injector, b, bank }: { injector: Injector; b: number; bank: number }) => (
	<g transform={`translate(${injector.tip[0]} ${injector.tip[1]}) rotate(${-injector.angleDeg})`}>
		<g className={styles.spray} data-spray={bank} data-kind={injector.kind}>
			{[-14, 0, 14].map((a) => {
				const t = (a * Math.PI) / 180;
				const l = b * (injector.kind === "port" ? 0.2 : 0.26);
				return <path key={a} d={`M0 0L${-l * Math.cos(t)} ${l * Math.sin(t)}`} />;
			})}
		</g>
		<path
			className={drawing.solid}
			d={`M0 ${-b * 0.012}L${b * 0.04} ${-b * 0.03}H${b * 0.3}V${b * 0.03}H${b * 0.04}L0 ${b * 0.012}Z`}
		/>
		<path className={drawing.part} d={`M${b * 0.2} ${-b * 0.03}V${b * 0.03}`} />
	</g>
);

const chargerFeed = (f: PistonFrame, turbo: Turbo): string => {
	const b = f.bore;
	const [cx, cy] = turbo.centre;
	const headH = b / 2 + f.s.finDepth * 0.7;
	const R = turbo.radius;
	return `M${f.s.head.from + b * 0.2} ${headH}V${cy + b * 0.06}H${cx - R * 0.95}M${f.s.head.from + b * 0.3} ${headH}V${cy - b * 0.06}H${cx - R * 0.95}`;
};

export type PistonDrawingProps = {
	shape: PistonShape;
	lettering: number;
	callouts: ReadonlyArray<CycleCallout>;
	label: string;
	startDeg: number;
	detail?: boolean;
};

const inside = (outline: ReadonlyArray<Point>, [x, y]: Point): boolean => {
	const sides = outline.map((a, i) => {
		const b = outline[(i + 1) % outline.length] ?? a;
		return Math.sign((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]));
	});
	return sides.every((d) => d >= 0) || sides.every((d) => d <= 0);
};

const under = (outline: ReadonlyArray<Point>, [x, y]: Point, top: number): boolean =>
	Array.from({ length: 24 }, (_, k) => y + ((top - y) * k) / 23).some((ry) =>
		inside(outline, [x, ry]),
	);

const viewBox = (v: View) => `${v.x} ${v.y} ${v.width} ${v.height}`;

export const PistonDrawing = ({
	shape,
	lettering,
	callouts,
	label,
	startDeg,
	detail = false,
}: PistonDrawingProps) => {
	const id = useId();
	const f = pistonFrame(shape, lettering);
	const b = f.bore;
	const s = f.s;
	const half = b / 2;
	const caseH = b * 0.9;
	const placed: ReadonlyArray<Placed> = shape.banks.map((bank, i) => ({
		bank,
		i,
		pose: bankPose(f, bank, i, startDeg),
	}));
	const first = placed[0];
	if (first === undefined) {
		return null;
	}
	const p = first.pose;
	const arrow = b * ARROW;
	const bd = { x: f.boreDimX, from: -half, to: half };
	const vee = f.acrossOutline.length > 0 && !opposed(shape.banks);
	const side = vee ? -1 : 1;
	const sd = {
		y: side * (half + s.finDepth + b * 0.3),
		from: s.crownTravel.from,
		to: s.crownTravel.to,
	};
	const pins = [...new Set(shape.banks.map(bankPin))];
	const zoom = f.detail;
	const letter = b * 0.13 * lettering;
	const band = b * 0.105 * lettering * 2.8;
	const view: View = detail
		? { x: zoom.cx - zoom.r, y: zoom.cy - zoom.r, width: zoom.r * 2, height: zoom.r * 2 }
		: { ...f.view, y: f.view.y - band, height: f.view.height + band * 2 };
	const boreText = `Ø ${formatMm(shape.boreMm)}`;
	const strokeText = formatMm(shape.strokeMm);
	const strokeMid = (sd.from + sd.to) / 2;
	const labels: ReadonlyArray<{ text: string; x: number; y: number; anchor: "start" | "middle" }> =
		[
			{ text: boreText, x: bd.x + arrow * 3, y: b * 0.045, anchor: "start" },
			vee
				? {
						text: strokeText,
						x: strokeMid,
						y: sd.y - Math.max(b * 0.08, letter * 0.3),
						anchor: "middle",
					}
				: {
						text: strokeText,
						x: strokeMid,
						y: sd.y + Math.max(b * 0.2, letter * 1.05),
						anchor: "middle",
					},
		];

	const pinned: ReadonlyArray<Pinned> = detail
		? []
		: [
				...callouts.flatMap(({ item, spot }) => {
					if (!pistonSpot(spot)) {
						return [];
					}
					const spotAt = spot === "rod" || spot === "piston" ? p.moving[spot] : f.still[spot];
					return [{ item, at: spotAt, follows: MOVING.has(spot) ? spot : undefined }];
				}),
				{ item: 0, at: [zoom.cx, zoom.cy - zoom.r], mark: "A" },
			];
	return (
		<svg
			className={drawing.drawing}
			viewBox={viewBox(view)}
			role={detail ? undefined : "img"}
			aria-label={detail ? undefined : label}
			aria-hidden={detail ? "true" : undefined}
			data-drawing=""
		>
			<Hatches id={id} unit={b} />
			{detail ? (
				<clipPath id={`${id}-clip`}>
					<circle cx={zoom.cx} cy={zoom.cy} r={zoom.r} />
				</clipPath>
			) : null}
			<g clipPath={detail ? `url(#${id}-clip)` : undefined}>
				{placed.map((at) => (
					<Bank key={at.i} at={at}>
						<g className={drawing.centre}>
							<path d={`M${s.cylinder.from} 0H${s.head.to + b * 0.3}`} />
						</g>
						<rect
							data-charge={at.i}
							data-hatch-id={id}
							x={at.pose.crownX}
							y={-half}
							width={s.head.from - at.pose.crownX}
							height={b}
							fill={`url(#${id}-h${at.pose.stroke})`}
						/>
						<Block s={s} bore={b} water={shape.cooling === "water"} />
						<Ports f={f} />
					</Bank>
				))}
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
					{pins.map((pin) => (
						<rect
							key={pin}
							className={drawing.part}
							transform={pin === 0 ? undefined : `rotate(${-pin})`}
							x={-b * 0.34}
							y={-b * 0.26}
							width={s.crankRadius + b * 0.52}
							height={b * 0.52}
							rx={b * 0.24}
						/>
					))}
					<path
						className={styles.pointer}
						d={`M${-s.crankRadius * 0.4} 0H${s.crankRadius + b * 0.38}`}
					/>
				</g>
				<circle className={drawing.solid} cx={0} cy={0} r={b * 0.2} />
				{placed.map((at) => (
					<Bank key={at.i} at={at}>
						<path
							className={drawing.solid}
							data-rod={at.i}
							d={rodPath(b, at.pose.crankPin, at.pose.pinX)}
						/>
					</Bank>
				))}
				<g data-crank="" transform={`rotate(${-p.crankDeg})`}>
					{pins.map((pin) => {
						const t = (pin * Math.PI) / 180;
						return (
							<circle
								key={pin}
								className={drawing.solid}
								cx={s.crankRadius * Math.cos(t)}
								cy={-s.crankRadius * Math.sin(t)}
								r={b * 0.15}
							/>
						);
					})}
				</g>
				{placed.map((at) => (
					<Bank key={at.i} at={at}>
						<Piston f={f} at={at} />
						<Valves f={f} at={at} switched={shape.valveLift === "switched"} />
						{f.injectors.map((inj) => (
							<Nozzle key={inj.kind} injector={inj} b={b} bank={at.i} />
						))}
						{f.plugs.map(({ tip, turnDeg }) => (
							<Plug key={tip[1]} at={tip} b={b} turnDeg={turnDeg} />
						))}
						<g data-spark={at.i} className={styles.spark}>
							{f.plugs.map(({ tip }) => (
								<path
									key={tip[1]}
									transform={`translate(${tip[0] - b * 0.04} ${tip[1]})`}
									d={sparkPath(b * 0.07)}
								/>
							))}
						</g>
						{f.turbo === null || at.i !== 0 ? null : (
							<Charger
								turbo={f.turbo}
								feed={chargerFeed(f, f.turbo)}
								spinDeg={at.pose.crankDeg}
								bank={String(at.i)}
							/>
						)}
					</Bank>
				))}
			</g>
			{detail ? (
				<circle className={drawing.part} cx={zoom.cx} cy={zoom.cy} r={zoom.r} />
			) : (
				<>
					<g className={drawing.dimension}>
						<path
							d={`M${s.head.to} ${bd.from}H${bd.x + arrow * 2}M${s.head.to} ${bd.to}H${bd.x + arrow * 2}M${bd.x} ${bd.from}V${bd.to}`}
						/>
						<path
							d={`M${bd.x - arrow} ${bd.from + arrow * 2}L${bd.x} ${bd.from}L${bd.x + arrow} ${bd.from + arrow * 2}M${bd.x - arrow} ${bd.to - arrow * 2}L${bd.x} ${bd.to}L${bd.x + arrow} ${bd.to - arrow * 2}`}
						/>
						<path
							d={`M${sd.from} ${side * half}V${sd.y + side * arrow * 2}M${sd.to} ${side * half}V${sd.y + side * arrow * 2}M${sd.from} ${sd.y}H${sd.to}`}
						/>
						<path
							d={`M${sd.from + arrow * 2} ${sd.y - arrow}L${sd.from} ${sd.y}L${sd.from + arrow * 2} ${sd.y + arrow}M${sd.to - arrow * 2} ${sd.y - arrow}L${sd.to} ${sd.y}L${sd.to - arrow * 2} ${sd.y + arrow}`}
						/>
					</g>
					<circle className={styles.detailMark} cx={zoom.cx} cy={zoom.cy} r={zoom.r} />
					<Balloons
						pinned={pinned}
						view={view}
						span={opposed(shape.banks) ? f.view : f.own}
						up={([x, y]) => y < 0 && !f.acrossOutline.some((o) => under(o, [x, y], view.y))}
						rightward={shape.banks.length > 1}
						unit={b}
						lettering={lettering}
					/>
					<g className={`${drawing.dimensionText} ${drawing.knockout}`} fontSize={letter}>
						{labels.map((l) => (
							<text key={l.text} x={l.x} y={l.y} textAnchor={l.anchor}>
								{l.text}
							</text>
						))}
					</g>
				</>
			)}
		</svg>
	);
};
