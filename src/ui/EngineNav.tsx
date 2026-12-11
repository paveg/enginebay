import { bindUnits } from "../lib/engine";
import { Link } from "@void/react";
import styles from "./EngineNav.module.css";

export type EngineNavLink = { slug: string; name: string; code: string };

export type EngineNavProps = { prev: EngineNavLink; next: EngineNavLink };

export const EngineNav = ({ prev, next }: EngineNavProps) => (
	<nav className={styles.nav} aria-label="More engines">
		<Link className={styles.link} href={`/engines/${prev.slug}`} rel="prev">
			<span className={styles.label}>Previous sheet</span>
			<span className={styles.name}>{bindUnits(prev.name)}</span>
			<span className={styles.code}>{prev.code}</span>
		</Link>
		<Link className={`${styles.link} ${styles.next}`} href={`/engines/${next.slug}`} rel="next">
			<span className={styles.label}>Next sheet</span>
			<span className={styles.name}>{bindUnits(next.name)}</span>
			<span className={styles.code}>{next.code}</span>
		</Link>
	</nav>
);
