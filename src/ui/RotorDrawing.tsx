import type { RotorSpot } from "../engines";
import { formatMm } from "../lib/engine";
import { housing, housingPoint, rotorPose } from "../lib/rotary";
import type { Point } from "../lib/rotary";
import { useMessages } from "../i18n";
import styles from "./SectionDrawing.module.css";
import { Balloons } from "./drawing/Balloons";
import { flankControl } from "./drawing/flank";

export type RotorCallout = { item: number; spot: RotorSpot };

export type RotorDrawingProps = {
	radiusMm: number;
	eccentricityMm: number;
	widthMm: number;
	shaftDegrees?: number;
	callouts?: ReadonlyArray<RotorCallout>;
	label: string;
	dimensions?: boolean;
	lettering?: number;
};

const WALL = 1.28;
const ARROW = 0.035;

const flip = ([x, y]: Point): Point => [x, -y];

const outline = (pts: ReadonlyArray<Point>) =>
	`${pts
		.map(flip)
		.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`)
		.join("")}Z`;

export const RotorDrawing = ({
	radiusMm,
	eccentricityMm,
	widthMm,
	shaftDegrees = 60,
	callouts = [],
	label,
	dimensions = true,
	lettering = 1,
}: RotorDrawingProps) => {
	const { width } = useMessages().home.drawing;
	const rotor = { radiusMm, eccentricityMm };
	const pose = rotorPose(rotor, shaftDegrees);
	const [cx, cy] = flip(pose.centre);
	const apexes = pose.apexes.map(flip);
	const flanks = apexes
		.map(([ax, ay], i) => {
			const [bx, by] = apexes[(i + 1) % 3] ?? [ax, ay];
			const [qx, qy] = flankControl([ax, ay], [bx, by], [cx, cy], radiusMm);
			return `${i === 0 ? `M${ax} ${ay}` : ""}Q${qx} ${qy} ${bx} ${by}`;
		})
		.join("");
	const outer = housing({ radiusMm: radiusMm * WALL, eccentricityMm }, 240);
	const reach = (radiusMm * WALL + eccentricityMm) * 1.12;
	const view = {
		x: -reach,
		y: -reach - radiusMm * 0.35,
		width: reach * 2,
		height: reach * 2 + radiusMm * 0.7,
	};
	const [tx, ty] = apexes[0] ?? [cx, cy];
	const arrow = radiusMm * ARROW;
	const along = Math.atan2(ty - cy, tx - cx);
	const head = (x: number, y: number, a: number) =>
		`M${x - arrow * 2 * Math.cos(a - 0.35)} ${y - arrow * 2 * Math.sin(a - 0.35)}L${x} ${y}L${x - arrow * 2 * Math.cos(a + 0.35)} ${y - arrow * 2 * Math.sin(a + 0.35)}`;
	const [hx, hy] = flip(housingPoint({ radiusMm: radiusMm * 1.14, eccentricityMm }, Math.PI / 2));
	const anchors: Record<RotorSpot, readonly [number, number]> = {
		housing: [hx, hy],
		rotor: [(cx + tx) / 2 + radiusMm * 0.1, (cy + ty) / 2 + radiusMm * 0.18],
		shaft: [0, radiusMm * 0.12],
	};
	return (
		<svg
			className={styles.drawing}
			viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
			role="img"
			aria-label={label}
		>
			<g className={styles.centre}>
				<path d={`M${-reach} 0H${reach}M0 ${-reach}V${reach}`} />
			</g>
			<path className={styles.part} d={outline(outer)} />
			<path className={styles.part} d={outline(housing(rotor, 240))} />
			<path className={styles.solid} d={`${flanks}Z`} />
			<circle className={styles.part} cx={cx} cy={cy} r={radiusMm * 0.42} />
			<circle className={styles.part} cx={0} cy={0} r={radiusMm * 0.28} />
			<circle className={styles.solid} cx={cx} cy={cy} r={radiusMm * 0.3} />
			<circle className={styles.solid} cx={0} cy={0} r={radiusMm * 0.16} />
			{dimensions ? (
				<>
					<g className={styles.dimension}>
						<path d={`M${cx} ${cy}L${tx} ${ty}${head(tx, ty, along)}`} />
						<path d={`M0 0L${cx} ${cy}`} />
					</g>
					<g className={styles.dimensionText} fontSize={radiusMm * 0.11 * lettering}>
						<text x={(cx + tx) / 2} y={(cy + ty) / 2 - radiusMm * 0.06} textAnchor="middle">
							R {formatMm(radiusMm)}
						</text>
						<text x={cx + radiusMm * 0.06} y={cy + radiusMm * 0.26}>
							e {formatMm(eccentricityMm)}
						</text>
						<text x={view.x + radiusMm * 0.12} y={reach - radiusMm * 0.05}>
							{width} {formatMm(widthMm)}
						</text>
					</g>
				</>
			) : null}
			<Balloons
				pinned={callouts.map(({ item, spot }) => ({ item, at: anchors[spot] }))}
				view={view}
				unit={radiusMm}
				lettering={lettering}
			/>
		</svg>
	);
};
