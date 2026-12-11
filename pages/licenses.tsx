import notices from "../src/licenses/notices.json";
import { REPO_URL } from "../src/lib/site";
import { Stack } from "../src/ui";
import styles from "./prose.module.css";
import sheet from "./sheet.module.css";

const LicensesPage = () => (
	<Stack gap={6}>
		<div>
			<p className={sheet.eyebrow}>Sheet L · Licences</p>
			<h1 className={sheet.display}>Licences</h1>
		</div>
		<div className={styles.body}>
			<p>
				The site&rsquo;s code, drawings and engine data are released under the{" "}
				<a href={`${REPO_URL}/blob/main/LICENSE`}>MIT License</a>. Engine figures come from the
				sources listed on each engine page.
			</p>
			<h2 className={sheet.heading}>Built with</h2>
			<p>These open-source packages and fonts ship in the pages you load.</p>
			<table className={styles.table}>
				<thead>
					<tr>
						<th scope="col">Package</th>
						<th scope="col">Licence</th>
					</tr>
				</thead>
				<tbody>
					{notices.map((n) => (
						<tr key={n.name}>
							<td>
								<a href={n.url}>{n.name}</a>
							</td>
							<td>{n.license}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	</Stack>
);

export default LicensesPage;
