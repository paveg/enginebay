import { impellerTransform, voluteOutline } from "../../cycle/pose";
import type { Turbo } from "../../cycle/pose";
import styles from "../CycleFigure.module.css";
import drawing from "../SectionDrawing.module.css";

const BLADES = [0, 60, 120, 180, 240, 300];

const second = (turbo: Turbo) => {
	const R = turbo.radius;
	return turbo.layout === "sequential"
		? { radius: R, dx: R * 1.3, dy: R * 0.65 }
		: { radius: R, dx: R * 0.94, dy: R * 0.47 };
};

export const Charger = ({
	turbo,
	feed,
	spinDeg,
	bank,
}: {
	turbo: Turbo;
	feed: string;
	spinDeg: number;
	bank: string;
}) => {
	const [cx, cy] = turbo.centre;
	const R = turbo.radius;
	const pair = turbo.layout === "parallel" || turbo.layout === "sequential";
	const other = second(turbo);
	const reach = (R * 1.2) / Math.hypot(other.dx, other.dy);
	return (
		<g data-turbo={turbo.layout}>
			{pair ? (
				<path
					className={styles.hidden}
					transform={`translate(${cx + other.dx} ${cy + other.dy})`}
					d={voluteOutline(other.radius)}
				/>
			) : null}
			<path className={drawing.part} d={feed} />
			<path className={drawing.solid} transform={`translate(${cx} ${cy})`} d={voluteOutline(R)} />
			{turbo.layout === "twin-scroll" ? (
				<path
					className={drawing.part}
					transform={`translate(${cx} ${cy})`}
					d={`M${-R * 0.25} ${-R * 0.9}A${R * 0.86} ${R * 0.86} 0 0 0 ${-R * 0.86} ${R * 0.1}`}
				/>
			) : null}
			{turbo.layout === "sequential" ? (
				<g
					className={drawing.part}
					transform={`translate(${cx + other.dx * reach} ${cy + other.dy * reach})`}
				>
					<circle cx={0} cy={0} r={R * 0.2} />
					<path d={`M${-R * 0.2} ${R * 0.2}L${R * 0.2} ${-R * 0.2}`} />
				</g>
			) : null}
			<g data-impeller={bank} transform={impellerTransform(turbo, spinDeg)}>
				<circle className={drawing.part} cx={0} cy={0} r={R * 0.5} />
				<path
					className={drawing.part}
					d={BLADES.map((a) => {
						const t = (a * Math.PI) / 180;
						return `M${R * 0.12 * Math.cos(t)} ${R * 0.12 * Math.sin(t)}Q${R * 0.38 * Math.cos(t + 0.5)} ${R * 0.38 * Math.sin(t + 0.5)} ${R * 0.5 * Math.cos(t + 0.2)} ${R * 0.5 * Math.sin(t + 0.2)}`;
					}).join("")}
				/>
			</g>
		</g>
	);
};
