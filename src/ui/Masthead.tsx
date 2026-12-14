import { Link } from "@void/react";
import type { RouteUrl } from "void/routes";
import type { ReactNode } from "react";
import { useMessages } from "../i18n";
import styles from "./Masthead.module.css";

export type MastheadProps = { home?: RouteUrl; children?: ReactNode };

export const Masthead = ({ home = "/", children }: MastheadProps) => (
	<header className={styles.masthead}>
		<Link href={home} className={styles.brand}>
			enginebay
		</Link>
		<nav aria-label={useMessages().site.nav} className={styles.nav}>
			{children}
		</nav>
	</header>
);
