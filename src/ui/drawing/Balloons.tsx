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
	topFrom?: number;
};

export const Balloons = ({
	pinned,
	view,
	unit,
	lettering = 1,
	span = view,
	topFrom = -Infinity,
}: BalloonsProps) => {
	const r = unit * 0.105 * lettering;
	const top = view.y + r * 1.4;
	const bottom = view.y + view.height - r * 1.4;
	const sorted = pinned.toSorted((a, b) => a.at[0] - b.at[0]);
	const above = ([x, y]: readonly [number, number]) => y < 0 && x >= topFrom;
	return sorted.map(({ item, at, follows, mark }) => {
		const [ax, ay] = at;
		const up = above(at);
		const by = up ? top : bottom;
		const mates = sorted.filter((p) => above(p.at) === up);
		const i = mates.findIndex((p) => p.item === item);
		const slot = span.x + ((i + 0.5) * span.width) / mates.length;
		const bx = (slot + ax) / 2;
		if (mark !== undefined) {
			return (
				<g key={item}>
					<path
						className={styles.leader}
						d={`M${bx} ${by + (up ? r * 0.7 : -r * 0.7)}L${ax} ${ay}`}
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
					d={`M${bx} ${by + (up ? r : -r)}L${ax} ${ay}`}
					data-follows={follows}
					data-from={follows === undefined ? undefined : `${bx} ${by + (up ? r : -r)}`}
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
