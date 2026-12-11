import { Link } from "@void/react";
import type { ReactNode } from "react";
import "../src/styles/global.css";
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
		</Colophon>
	</div>
);

export default Layout;
