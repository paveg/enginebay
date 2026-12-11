import type { ReactNode } from "react";
import styles from "./Colophon.module.css";

export type ColophonProps = { cells: ReadonlyArray<{ label: string; content: ReactNode }> };

export const Colophon = ({ cells }: ColophonProps) => (
	<footer className={styles.colophon}>
		<dl className={styles.block}>
			{cells.map(({ label, content }) => (
				<div key={label} className={styles.cell}>
					<dt className={styles.label}>{label}</dt>
					<dd className={styles.value}>{content}</dd>
				</div>
			))}
		</dl>
	</footer>
);
