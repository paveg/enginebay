import styles from "./TitleBlock.module.css";

export type TitleBlockProps = { rows: ReadonlyArray<{ label: string; value: string }> };

const breakable = (value: string) =>
	value.split("-").flatMap((piece, i) => (i === 0 ? [piece] : ["-", <wbr key={i} />, piece]));

export const TitleBlock = ({ rows }: TitleBlockProps) => (
	<dl className={styles.block}>
		{rows.map(({ label, value }) => (
			<div key={label} className={styles.row}>
				<dt className={styles.label}>{label}</dt>
				<dd className={styles.value}>{breakable(value)}</dd>
			</div>
		))}
	</dl>
);
