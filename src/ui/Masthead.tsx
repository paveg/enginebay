import { Link } from "@void/react";
import type { ReactNode } from "react";
import styles from "./Masthead.module.css";

export type MastheadProps = { children?: ReactNode };

export const Masthead = ({ children }: MastheadProps) => (
	<header className={styles.masthead}>
		<Link href="/" className={styles.brand}>
			enginebay
		</Link>
		<nav aria-label="Site" className={styles.nav}>
			{children}
		</nav>
	</header>
);
