import type { SectionLayout } from "../../lib/section";
import styles from "../SectionDrawing.module.css";

export type BlockProps = { s: SectionLayout; bore: number; water: boolean };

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

export const Block = ({ s, bore, water }: BlockProps) => {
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
	const headH = half + s.finDepth * 0.7;
	const headFins = [];
	for (let y = -headH + bore * 0.08; !water && y < headH; y += bore * 0.1) {
		headFins.push(<path key={y} d={`M${s.head.to - bore * 0.12} ${y}H${s.head.to}`} />);
	}
	return (
		<>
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
			<g className={styles.part}>{headFins}</g>
		</>
	);
};
