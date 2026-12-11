import { Link } from "@void/react";
import { Stack } from "../src/ui";
import styles from "./errors.module.css";
import sheet from "./sheet.module.css";

const NotFoundPage = () => (
	<Stack gap={4}>
		<p className={sheet.eyebrow}>Sheet 404 · Not on file</p>
		<h1 className={sheet.display}>No drawing at this address</h1>
		<p>The page you asked for is not in the register. Every engine is listed on the index.</p>
		<Link className={styles.back} href="/">
			Back to the register
		</Link>
	</Stack>
);

export default NotFoundPage;
