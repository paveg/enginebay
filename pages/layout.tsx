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
		<Colophon
			cells={[
				{
					label: "Archive",
					content: "Independent technical archive. Not affiliated with any manufacturer.",
				},
				{
					label: "Units",
					content: "All dimensions in mm. Unpublished figures are marked estimated.",
				},
				{ label: "Drawn by", content: "© 2026 Ryota Ikezawa" },
				{
					label: "Index",
					content: (
						<nav className={styles.links} aria-label="Site">
							<Link href="/privacy">Privacy</Link>
							<Link href="/licenses">Licences</Link>
							<a href={REPO_URL}>GitHub</a>
						</nav>
					),
				},
			]}
		/>
	</div>
);

export default Layout;
