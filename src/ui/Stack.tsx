import type { ReactNode } from "react";
import styles from "./Stack.module.css";

export type StackProps = { gap?: 2 | 4 | 6 | 8; children: ReactNode };

export const Stack = ({ gap = 4, children }: StackProps) => (
	<div className={styles.stack} data-gap={gap}>
		{children}
	</div>
);
