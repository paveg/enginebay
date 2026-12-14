import { Link, SharedContext } from "@void/react";
import { useContext } from "react";
import type { ReactNode } from "react";
import "../src/styles/global.css";
import { LANGUAGE_NAMES, MESSAGES, PAGES, localePath, sharedLocale } from "../src/i18n";
import { REPO_URL } from "../src/lib/site";
import { Colophon, Masthead } from "../src/ui";
import styles from "./layout.module.css";

const Layout = ({ children }: { children: ReactNode }) => {
	const shared = useContext(SharedContext);
	const locale = sharedLocale(shared);
	const other = locale === "en" ? "ja" : "en";
	const path = typeof shared?.path === "string" ? shared.path : "/";
	const m = MESSAGES[locale];
	return (
		<div className={styles.shell}>
			<Masthead home={PAGES[locale].home}>
				<Link href={PAGES[locale].home} className={styles.home}>
					{m.site.engines}
				</Link>
				<a href={localePath(other, path)} hrefLang={other} lang={other} className={styles.language}>
					{LANGUAGE_NAMES[other]}
				</a>
			</Masthead>
			<main className={styles.main}>{children}</main>
			<Colophon
				cells={[
					{ label: m.site.archive.label, content: m.site.archive.value },
					{ label: m.site.units.label, content: m.site.units.value },
					{ label: m.site.drawnBy, content: "© 2026 Ryota Ikezawa" },
					{
						label: m.site.index,
						content: (
							<nav className={styles.links} aria-label={m.site.nav}>
								<Link href={PAGES[locale].privacy}>{m.site.privacy}</Link>
								<Link href={PAGES[locale].licenses}>{m.site.licences}</Link>
								<a href={REPO_URL}>GitHub</a>
							</nav>
						),
					},
				]}
			/>
		</div>
	);
};

export default Layout;
