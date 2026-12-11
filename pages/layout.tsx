import { Link } from "@void/react";
import type { ReactNode } from "react";
import "../src/styles/global.css";
import { REPO_URL } from "../src/lib/site";
import { Colophon, Masthead } from "../src/ui";
import styles from "./layout.module.css";

const Layout = ({ children }: { children: ReactNode }) => (
	<div className={styles.shell}>
		<Masthead>
			<Link href="/">Engines</Link>
		</Masthead>
		<main className={styles.main}>{children}</main>
		<Colophon>
			<span>Unofficial fan site. Not affiliated with any manufacturer.</span>
			<span>
				Drawn from published dimensions; values the sources do not give are marked estimated.
			</span>
			<span>© 2026 Ryota Ikezawa</span>
			<nav className={styles.links} aria-label="Site">
				<Link href="/privacy">Privacy</Link>
				<Link href="/licenses">Licenses</Link>
				<a href={REPO_URL}>GitHub</a>
			</nav>
		</Colophon>
	</div>
);

export default Layout;
