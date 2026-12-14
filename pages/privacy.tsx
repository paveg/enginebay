import { Stack } from "../src/ui";
import { useLocale } from "../src/i18n";
import { REPO_URL } from "../src/lib/site";
import sheet from "./sheet.module.css";
import styles from "./prose.module.css";

const English = () => (
	<Stack gap={6}>
		<div>
			<p className={sheet.eyebrow}>Sheet P · Privacy</p>
			<h1 className={sheet.display}>Privacy</h1>
		</div>
		<div className={styles.body}>
			<p>
				enginebay is a static site. It has no accounts, no forms, no comments and no ads, and it
				sets no cookies. It does not ask for or store anything about you.
			</p>
			<h2 className={sheet.heading}>Page counts</h2>
			<p>
				The site counts visits with Cloudflare Web Analytics. It runs without cookies and without
				local storage, and it does not follow you across sites. It reports totals such as page
				views, the countries visits come from, browser types and page load times. The figures are
				only ever seen in aggregate, and are used to learn which engines people read.
			</p>
			<h2 className={sheet.heading}>Hosting</h2>
			<p>
				The pages are served by Cloudflare. Like any web server, it handles your IP address and
				browser details to deliver the pages and to keep the site safe from abuse, under{" "}
				<a href="https://www.cloudflare.com/privacypolicy/">Cloudflare&rsquo;s privacy policy</a>.
				enginebay keeps no logs of its own.
			</p>
			<h2 className={sheet.heading}>Links to other sites</h2>
			<p>
				Each engine page lists the sources its figures come from. Those sites have their own privacy
				policies.
			</p>
			<h2 className={sheet.heading}>Questions</h2>
			<p>
				Open an issue on <a href={`${REPO_URL}/issues`}>GitHub</a>. Changes to this page are in the
				site&rsquo;s public history there.
			</p>
		</div>
	</Stack>
);

const Japanese = () => (
	<Stack gap={6}>
		<div>
			<p className={sheet.eyebrow}>図番 P · プライバシー</p>
			<h1 className={sheet.display}>プライバシー</h1>
		</div>
		<div className={styles.body}>
			<p>
				{
					"enginebay は静的なサイトである。アカウント、フォーム、コメント欄、広告はなく、Cookie も使用しない。訪問者の情報を求めることも、保存することもない。"
				}
			</p>
			<h2 className={sheet.heading}>閲覧数</h2>
			<p>
				{
					"アクセス計測には Cloudflare Web Analytics を使用している。Cookie やローカルストレージは使わず、複数のサイトをまたいで訪問者を追跡することもない。取得するのは、ページ閲覧数、訪問元の国、ブラウザの種類、ページの読み込み時間といった集計値である。データは集計された形でのみ参照し、どのエンジンのページが閲覧されているかを把握する目的だけに使用する。"
				}
			</p>
			<h2 className={sheet.heading}>ホスティング</h2>
			<p>
				{
					"ページの配信は Cloudflare が担っている。Cloudflare は一般的な Web サーバーと同様、ページの配信および不正利用の防止のため、IP アドレスやブラウザ情報を処理する。これらの情報は"
				}
				<a href="https://www.cloudflare.com/privacypolicy/">Cloudflare のプライバシーポリシー</a>
				{"に従って扱われる。enginebay 側でアクセスログを保持することはない。"}
			</p>
			<h2 className={sheet.heading}>外部サイトへのリンク</h2>
			<p>
				{
					"各エンジンのページには、数値の出典として外部サイトへのリンクを掲載している。リンク先のサイトには、それぞれのプライバシーポリシーが適用される。"
				}
			</p>
			<h2 className={sheet.heading}>問い合わせ</h2>
			<p>
				{"連絡は "}
				<a href={`${REPO_URL}/issues`}>GitHub</a>
				{" の issue で受け付けている。本ページの改訂履歴も、同じリポジトリで公開している。"}
			</p>
		</div>
	</Stack>
);

const PrivacyPage = () => (useLocale() === "ja" ? <Japanese /> : <English />);

export default PrivacyPage;
