import notices from "../src/licenses/notices.json";
import { REPO_URL } from "../src/lib/site";
import { useLocale } from "../src/i18n";
import { Stack } from "../src/ui";
import styles from "./prose.module.css";
import sheet from "./sheet.module.css";

const TEXT = {
	en: {
		eyebrow: "Sheet L · Licences",
		title: "Licences",
		own: [
			"The site\u2019s code, drawings and engine data are released under the ",
			". Engine figures come from the sources listed on each engine page.",
		],
		builtWith: "Built with",
		shipped: "These open-source packages and fonts ship in the pages you load.",
		columns: ["Package", "Licence"],
	},
	ja: {
		eyebrow: "図番 L · ライセンス",
		title: "ライセンス",
		own: [
			"サイトのコード、図面、エンジンデータは ",
			" で公開している。エンジンの数値は、各エンジンのページに挙げた出典による。",
		],
		builtWith: "使用しているソフトウェア",
		shipped: "ページに組み込んでいるオープンソースのパッケージとフォントは、次のとおり。",
		columns: ["パッケージ", "ライセンス"],
	},
} as const;

const LicensesPage = () => {
	const t = TEXT[useLocale()];
	return (
		<Stack gap={6}>
			<div>
				<p className={sheet.eyebrow}>{t.eyebrow}</p>
				<h1 className={sheet.display}>{t.title}</h1>
			</div>
			<div className={styles.body}>
				<p>
					{t.own[0]}
					<a href={`${REPO_URL}/blob/main/LICENSE`}>MIT License</a>
					{t.own[1]}
				</p>
				<h2 className={sheet.heading}>{t.builtWith}</h2>
				<p>{t.shipped}</p>
				<table className={styles.table}>
					<thead>
						<tr>
							<th scope="col">{t.columns[0]}</th>
							<th scope="col">{t.columns[1]}</th>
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
};

export default LicensesPage;
