import styles from "./References.module.css";

export type ReferencesProps = {
	sources: ReadonlyArray<{
		publisher: string;
		title: string;
		url: string;
		lang?: string | undefined;
	}>;
	report?: string | undefined;
};

const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

export const References = ({ sources, report }: ReferencesProps) => (
	<>
		<ol className={styles.list}>
			{sources.map((s, i) => (
				<li key={s.url} className={styles.item}>
					<span className={styles.num}>{String(i + 1).padStart(2, "0")}</span>
					<a
						className={styles.link}
						href={s.url}
						hrefLang={s.lang}
						rel="noopener noreferrer"
						target="_blank"
					>
						<span className={styles.title}>{s.title}</span>
						<span className={styles.meta}>
							{[s.publisher, host(s.url), s.lang?.toUpperCase()].filter(Boolean).join(" · ")}
						</span>
					</a>
				</li>
			))}
		</ol>
		{report === undefined ? null : (
			<p className={styles.report}>
				Spotted a wrong figure or a drawing error?{" "}
				<a href={report} rel="noopener noreferrer" target="_blank">
					Report it on GitHub
				</a>
				, with a source if you have one.
			</p>
		)}
	</>
);
