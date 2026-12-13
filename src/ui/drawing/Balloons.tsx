import styles from "../SectionDrawing.module.css";

export type Pinned = {
	item: number;
	at: readonly [number, number];
	follows?: string;
	mark?: string;
};

export type BalloonsProps = {
	pinned: ReadonlyArray<Pinned>;
	view: { x: number; y: number; width: number; height: number };
	unit: number;
	lettering?: number;
	span?: { x: number; width: number };
};

export const Balloons = ({ pinned, view, unit, lettering = 1, span = view }: BalloonsProps) => {
	const r = unit * 0.105 * lettering;
	const top = view.y + r * 1.4;
	const bottom = view.y + view.height - r * 1.4;
	const sorted = pinned.toSorted((a, b) => a.at[0] - b.at[0]);
	const row = (ay: number) => sorted.filter((p) => p.at[1] < 0 === ay < 0);
	return sorted.map(({ item, at: [ax, ay], follows, mark }) => {
		const by = ay < 0 ? top : bottom;
		const mates = row(ay);
		const i = mates.findIndex((p) => p.item === item);
		const slot = span.x + ((i + 0.5) * span.width) / mates.length;
		const bx = (slot + ax) / 2;
		if (mark !== undefined) {
			return (
				<g key={item}>
					<path
						className={styles.leader}
						d={`M${bx} ${by + (ay < 0 ? r * 0.7 : -r * 0.7)}L${ax} ${ay}`}
					/>
					<text
						className={styles.markText}
						x={bx}
						y={by + r * 0.45}
						textAnchor="middle"
						fontSize={r * 1.3}
					>
						{mark}
					</text>
				</g>
			);
		}
		return (
			<g key={item}>
				<path
					className={styles.leader}
					d={`M${bx} ${by + (ay < 0 ? r : -r)}L${ax} ${ay}`}
					data-follows={follows}
					data-from={follows === undefined ? undefined : `${bx} ${by + (ay < 0 ? r : -r)}`}
				/>
				<circle className={styles.balloon} cx={bx} cy={by} r={r} />
				<text
					className={styles.balloonText}
					x={bx}
					y={by + r * 0.45}
					textAnchor="middle"
					fontSize={r * 1.3}
				>
					{item}
				</text>
			</g>
		);
	});
};
