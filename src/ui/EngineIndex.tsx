import { Link } from "@void/react";
import styles from "./EngineIndex.module.css";

export type EngineRow = { slug: string; name: string; layout: string };

export type EngineIndexProps = { engines: ReadonlyArray<EngineRow> };

export const EngineIndex = ({ engines }: EngineIndexProps) => (
	<div className={styles.scroll}>
		<table className={styles.table}>
			<thead>
				<tr>
					<th scope="col">No.</th>
					<th scope="col">Engine</th>
					<th scope="col">Layout</th>
				</tr>
			</thead>
			<tbody>
				{engines.map((e, i) => (
					<tr key={e.slug}>
						<td className={styles.mono}>{String(i + 1).padStart(2, "0")}</td>
						<td>
							<Link href={`/engines/${e.slug}`} className={styles.link}>
								{e.name}
							</Link>
						</td>
						<td className={styles.mono}>{e.layout}</td>
					</tr>
				))}
			</tbody>
		</table>
	</div>
);
