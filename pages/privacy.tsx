import { Stack } from "../src/ui";
import { REPO_URL } from "../src/lib/site";
import sheet from "./sheet.module.css";
import styles from "./prose.module.css";

const PrivacyPage = () => (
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

export default PrivacyPage;
