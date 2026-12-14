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
					"enginebay は静的なサイトである。アカウントもフォームもコメント欄も広告もなく、Cookie も使わない。訪問者について何かを尋ねたり保存したりすることはない。"
				}
			</p>
			<h2 className={sheet.heading}>閲覧数</h2>
			<p>
				{
					"訪問数は Cloudflare Web Analytics で数えている。Cookie もローカルストレージも使わず、サイトをまたいで訪問者を追跡しない。集計されるのは、ページの閲覧数、訪問元の国、ブラウザの種類、ページの読み込み時間といった合計値である。数値は集計としてしか見ず、どのエンジンが読まれているかを知るためだけに使う。"
				}
			</p>
			<h2 className={sheet.heading}>ホスティング</h2>
			<p>
				{
					"ページは Cloudflare が配信している。ほかの Web サーバーと同じく、ページを届けるためとサイトを不正利用から守るために IP アドレスとブラウザの情報を扱い、その扱いは "
				}
				<a href="https://www.cloudflare.com/privacypolicy/">Cloudflare のプライバシーポリシー</a>
				{" に従う。enginebay 自身はログを残さない。"}
			</p>
			<h2 className={sheet.heading}>外部サイトへのリンク</h2>
			<p>
				{
					"各エンジンのページには、数値の出典を載せている。リンク先のサイトには、それぞれのプライバシーポリシーがある。"
				}
			</p>
			<h2 className={sheet.heading}>問い合わせ</h2>
			<p>
				<a href={`${REPO_URL}/issues`}>GitHub</a>
				{" で issue を立ててほしい。このページの変更履歴も、そこで公開している。"}
			</p>
		</div>
	</Stack>
);

const PrivacyPage = () => (useLocale() === "ja" ? <Japanese /> : <English />);

export default PrivacyPage;
