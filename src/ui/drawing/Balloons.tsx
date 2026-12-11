import styles from "../SectionDrawing.module.css";

export type Pinned = { item: number; at: readonly [number, number] };

export type BalloonsProps = {
	pinned: ReadonlyArray<Pinned>;
	view: { x: number; y: number; width: number; height: number };
	unit: number;
};

export const Balloons = ({ pinned, view, unit }: BalloonsProps) => {
	const top = view.y + unit * 0.14;
	const bottom = view.y + view.height - unit * 0.14;
	const r = unit * 0.1;
	const sorted = pinned.toSorted((a, b) => a.at[0] - b.at[0]);
	return sorted.map(({ item, at: [ax, ay] }, i) => {
		const by = ay < 0 ? top : bottom;
		const slot = view.x + ((i + 0.5) * view.width) / sorted.length;
		const bx = (slot + ax) / 2;
		return (
			<g key={item}>
				<path className={styles.leader} d={`M${bx} ${by + (ay < 0 ? r : -r)}L${ax} ${ay}`} />
				<circle className={styles.balloon} cx={bx} cy={by} r={r} />
				<text
					className={styles.balloonText}
					x={bx}
					y={by + unit * 0.04}
					textAnchor="middle"
					fontSize={unit * 0.11}
				>
					{item}
				</text>
			</g>
		);
	});
};
