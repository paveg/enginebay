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
	up?: (at: readonly [number, number]) => boolean;
	rightward?: boolean;
};

export const Balloons = ({
	pinned,
	view,
	unit,
	lettering = 1,
	span = view,
	up: above = ([, y]) => y < 0,
	rightward = false,
}: BalloonsProps) => {
	const r = unit * 0.105 * lettering;
	const top = view.y + r * 1.4;
	const bottom = view.y + view.height - r * 1.4;
	const sorted = pinned.toSorted((a, b) => a.at[0] - b.at[0]);
	const apart = r * 2.2;
	const xs = new Map<number, number>();
	for (const up of [true, false]) {
		const mates = sorted.filter((p) => above(p.at) === up);
		const wanted = mates.map((p, i) => {
			const x = (span.x + ((i + 0.5) * span.width) / mates.length + p.at[0]) / 2;
			return rightward ? Math.max(x, p.at[0]) : x;
		});
		const placed: Array<number> = [];
		for (const x of wanted) {
			placed.push(Math.max(x, (placed.at(-1) ?? -Infinity) + apart));
		}
		let limit = view.x + view.width - r;
		for (let i = placed.length - 1; i >= 0; i--) {
			limit = Math.min(placed[i] ?? limit, limit);
			placed[i] = limit;
			limit -= apart;
		}
		mates.forEach((p, i) => xs.set(p.item, placed[i] ?? p.at[0]));
	}
	return sorted.map(({ item, at, follows, mark }) => {
		const [ax, ay] = at;
		const up = above(at);
		const by = up ? top : bottom;
		const bx = xs.get(item) ?? ax;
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
