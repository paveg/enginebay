import styles from "../CycleFigure.module.css";

export const sparkPath = (r: number) =>
	[0, 45, 90, 135]
		.map((a) => {
			const t = (a * Math.PI) / 180;
			return `M${-r * Math.cos(t)} ${-r * Math.sin(t)}L${r * Math.cos(t)} ${r * Math.sin(t)}`;
		})
		.join("");

export const Hatches = ({ id, unit }: { id: string; unit: number }) => (
	<defs>
		{[0.09, 0.045, 0.03, 0.07].map((gap, stroke) => (
			<pattern
				key={gap}
				id={`${id}-h${stroke}`}
				patternUnits="userSpaceOnUse"
				width={unit * gap}
				height={unit * gap}
				patternTransform={`rotate(${stroke < 2 ? 45 : -45})`}
			>
				<line className={styles.hatch} data-hatch={stroke} x1={0} y1={0} x2={0} y2={unit * gap} />
			</pattern>
		))}
	</defs>
);

export const Ring = ({ radius, unit }: { radius: number; unit: number }) => {
	const ticks = [];
	for (let a = 0; a < 360; a += 10) {
		const t = (a * Math.PI) / 180;
		const long = a % 90 === 0;
		const l = long ? unit * 0.08 : a % 30 === 0 ? unit * 0.05 : unit * 0.025;
		ticks.push(
			<path
				key={a}
				d={`M${radius * Math.cos(t)} ${radius * Math.sin(t)}L${(radius + l) * Math.cos(t)} ${(radius + l) * Math.sin(t)}`}
			/>,
		);
	}
	return (
		<g className={styles.ring}>
			<circle cx={0} cy={0} r={radius} />
			{ticks}
		</g>
	);
};
