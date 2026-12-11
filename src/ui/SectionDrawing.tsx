import type { SectionSpot } from "../engines";
import { formatMm } from "../lib/engine";
import { sectionLayout } from "../lib/section";
import type { SectionLayout } from "../lib/section";
import styles from "./SectionDrawing.module.css";

export type Callout = { item: number; spot: SectionSpot };

export type SectionDrawingProps = {
	boreMm: number;
	strokeMm: number;
	rodMm: number;
	crankDegrees?: number;
	callouts?: ReadonlyArray<Callout>;
	label: string;
	half?: boolean;
	cooling?: "air" | "water";
};

const ARROW = 0.035;

type BankProps = { s: SectionLayout; bore: number; water: boolean };

const jacket = (s: SectionLayout, half: number) => {
	const outer = half + s.finDepth;
	const inner = half + s.finDepth * 0.3;
	const wall = half + s.finDepth * 0.75;
	const from = s.cylinder.from;
	const to = s.cylinder.to;
	const gap = s.finDepth * 0.35;
	return [1, -1].map((side) => (
		<path
			key={side}
			d={`M${from} ${side * half}V${side * outer}H${to}V${side * half}M${from + gap} ${side * inner}H${to - gap}V${side * wall}H${from + gap}Z`}
		/>
	));
};

const Bank = ({ s, bore, water }: BankProps) => {
	const half = bore / 2;
	const fins = [];
	const pitch = bore * 0.07;
	for (
		let x = s.cylinder.from + pitch / 2, i = 0;
		!water && x < s.cylinder.to;
		x += pitch, i += 1
	) {
		const depth = i % 2 === 0 ? s.finDepth : s.finDepth * 0.85;
		fins.push(<path key={x} d={`M${x} ${-half}V${-half - depth}M${x} ${half}V${half + depth}`} />);
	}
	const crownX = s.crownX;
	const skirtX = crownX - s.piston.length;
	const headH = half + s.finDepth * 0.7;
	const valves = [-1, 1].map((side) => (
		<path
			key={side}
			d={`M${s.head.from} ${side * bore * 0.26}L${s.head.from + bore * 0.4} ${side * bore * 0.4}`}
		/>
	));
	const headFins = [];
	for (let y = -headH + bore * 0.08; !water && y < headH; y += bore * 0.1) {
		headFins.push(<path key={y} d={`M${s.head.to - bore * 0.12} ${y}H${s.head.to}`} />);
	}
	return (
		<g>
			<g className={styles.part}>{water ? jacket(s, half) : fins}</g>
			<path
				className={styles.part}
				d={`M${s.cylinder.from} ${-half}H${s.cylinder.to}M${s.cylinder.from} ${half}H${s.cylinder.to}`}
			/>
			<rect
				className={styles.part}
				x={s.head.from}
				y={-headH}
				width={s.head.to - s.head.from}
				height={headH * 2}
				rx={bore * 0.12}
			/>
			<g className={styles.part}>
				{valves}
				{headFins}
			</g>
			<circle className={styles.part} cx={s.camX} cy={0} r={bore * 0.13} />
			<circle className={styles.part} cx={s.camX} cy={0} r={bore * 0.04} />
			<path
				className={styles.solid}
				d={`M${s.crankPin.x} ${s.crankPin.y - bore * 0.12}L${s.pinX} ${-bore * 0.07}V${bore * 0.07}L${s.crankPin.x} ${s.crankPin.y + bore * 0.12}Z`}
			/>
			<rect
				className={styles.solid}
				x={skirtX}
				y={-half + bore * 0.02}
				width={s.piston.length}
				height={bore * 0.96}
				rx={bore * 0.03}
			/>
			<path
				className={styles.part}
				d={`M${crownX - bore * 0.08} ${-half}V${half}M${crownX - bore * 0.14} ${-half}V${half}`}
			/>
			<circle className={styles.solid} cx={s.pinX} cy={0} r={bore * 0.09} />
			<circle className={styles.solid} cx={s.crankPin.x} cy={s.crankPin.y} r={bore * 0.15} />
		</g>
	);
};

const anchors = (
	s: SectionLayout,
	bore: number,
	far: 1 | -1,
): Record<SectionSpot, [number, number]> => ({
	case: [-s.caseHalf * 0.5, -bore * 0.9],
	crank: [0, bore * 0.24],
	rod: [(s.crankPin.x + s.pinX) / 2, -bore * 0.1],
	piston: [s.crownX - s.piston.length * 0.5, -bore * 0.3],
	cylinder: [(far * (s.cylinder.from + s.cylinder.to)) / 2, -bore / 2 - s.finDepth * 0.5],
	head: [(far * (s.head.from + s.head.to)) / 2, bore * 0.5],
	cam: [s.camX, bore * 0.13],
});

export const SectionDrawing = ({
	boreMm,
	strokeMm,
	rodMm,
	crankDegrees = 60,
	callouts = [],
	label,
	half = false,
	cooling = "air",
}: SectionDrawingProps) => {
	const angle = (crankDegrees * Math.PI) / 180;
	const right = sectionLayout(boreMm, strokeMm, rodMm, angle);
	const left = sectionLayout(boreMm, strokeMm, rodMm, -angle);
	const full = right.view;
	const fromX = half ? -right.caseHalf - boreMm * 0.15 : full.x;
	const view = { ...full, x: fromX, width: full.x + full.width - fromX };
	const caseH = boreMm * 0.9;
	const arrow = boreMm * ARROW;
	const at = anchors(right, boreMm, half ? 1 : -1);
	const top = view.y + boreMm * 0.14;
	const bottom = view.y + view.height - boreMm * 0.14;
	const balloonR = boreMm * 0.1;
	const sorted = callouts.toSorted((a, b) => at[a.spot][0] - at[b.spot][0]);
	const bd = right.boreDim;
	const sd = right.strokeDim;
	return (
		<svg
			className={styles.drawing}
			viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
			role="img"
			aria-label={label}
		>
			<g className={styles.centre}>
				<path
					d={`M${view.x + boreMm * 0.2} 0H${view.x + view.width - boreMm * 0.2}M0 ${-caseH - boreMm * 0.2}V${caseH + boreMm * 0.2}`}
				/>
				<circle cx={0} cy={0} r={right.crankRadius} />
			</g>
			<Bank s={right} bore={boreMm} water={cooling === "water"} />
			{half ? null : (
				<g transform="scale(-1 1)">
					<Bank s={left} bore={boreMm} water={cooling === "water"} />
				</g>
			)}
			<rect
				className={styles.part}
				x={-right.caseHalf}
				y={-caseH}
				width={right.caseHalf * 2}
				height={caseH * 2}
				rx={boreMm * 0.08}
			/>
			<path className={styles.part} d={`M0 ${-caseH}V${caseH}`} />
			<circle className={styles.solid} cx={0} cy={0} r={boreMm * 0.24} />
			<g className={styles.dimension}>
				<path
					d={`M${right.cylinder.to} ${bd.y.from}H${bd.x + arrow * 2}M${right.cylinder.to} ${bd.y.to}H${bd.x + arrow * 2}M${bd.x} ${bd.y.from}V${bd.y.to}`}
				/>
				<path
					d={`M${bd.x - arrow} ${bd.y.from + arrow * 2}L${bd.x} ${bd.y.from}L${bd.x + arrow} ${bd.y.from + arrow * 2}M${bd.x - arrow} ${bd.y.to - arrow * 2}L${bd.x} ${bd.y.to}L${bd.x + arrow} ${bd.y.to - arrow * 2}`}
				/>
				<path
					d={`M${sd.x.from} ${boreMm / 2}V${sd.y + arrow * 2}M${sd.x.to} ${boreMm / 2}V${sd.y + arrow * 2}M${sd.x.from} ${sd.y}H${sd.x.to}`}
				/>
				<path
					d={`M${sd.x.from + arrow * 2} ${sd.y - arrow}L${sd.x.from} ${sd.y}L${sd.x.from + arrow * 2} ${sd.y + arrow}M${sd.x.to - arrow * 2} ${sd.y - arrow}L${sd.x.to} ${sd.y}L${sd.x.to - arrow * 2} ${sd.y + arrow}`}
				/>
			</g>
			<g className={styles.dimensionText} fontSize={boreMm * 0.13}>
				<text x={bd.x + arrow * 3} y={boreMm * 0.045}>
					Ø {formatMm(boreMm)}
				</text>
				<text x={(sd.x.from + sd.x.to) / 2} y={sd.y + boreMm * 0.2} textAnchor="middle">
					{formatMm(strokeMm)}
				</text>
			</g>
			{sorted.map(({ item, spot }, i) => {
				const [ax, ay] = at[spot];
				const by = ay < 0 ? top : bottom;
				const slot = view.x + ((i + 0.5) * view.width) / sorted.length;
				const bx = (slot + ax) / 2;
				return (
					<g key={item}>
						<path
							className={styles.leader}
							d={`M${bx} ${by + (ay < 0 ? balloonR : -balloonR)}L${ax} ${ay}`}
						/>
						<circle className={styles.balloon} cx={bx} cy={by} r={balloonR} />
						<text
							className={styles.balloonText}
							x={bx}
							y={by + boreMm * 0.04}
							textAnchor="middle"
							fontSize={boreMm * 0.11}
						>
							{item}
						</text>
					</g>
				);
			})}
		</svg>
	);
};
