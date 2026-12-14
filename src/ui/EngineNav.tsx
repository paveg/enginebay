import { bindUnits } from "../lib/engine";
import { Link } from "@void/react";
import type { RouteUrl } from "void/routes";
import { useMessages } from "../i18n";
import styles from "./EngineNav.module.css";

export type EngineNavLink = { href: RouteUrl; name: string; code: string };

export type EngineNavProps = { prev: EngineNavLink; next: EngineNavLink };

export const EngineNav = ({ prev, next }: EngineNavProps) => {
	const m = useMessages();
	return (
		<nav className={styles.nav} aria-label={m.engine.nav}>
			<Link className={styles.link} href={prev.href} rel="prev">
				<span className={styles.label}>{m.engine.prev}</span>
				<span className={styles.name}>{bindUnits(prev.name)}</span>
				<span className={styles.code}>{prev.code}</span>
			</Link>
			<Link className={`${styles.link} ${styles.next}`} href={next.href} rel="next">
				<span className={styles.label}>{m.engine.next}</span>
				<span className={styles.name}>{bindUnits(next.name)}</span>
				<span className={styles.code}>{next.code}</span>
			</Link>
		</nav>
	);
};
