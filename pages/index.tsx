import { EngineIndex, Stack } from "../src/ui";
import type { Props } from "./index.server";
import styles from "./sheet.module.css";

const HomePage = ({ engines }: Props) => (
	<Stack gap={8}>
		<div className={styles.intro}>
			<p className={styles.eyebrow}>Index of engines</p>
			<h1 className={styles.display}>Engines, drawn to scale and taken apart.</h1>
		</div>
		<EngineIndex engines={engines} />
	</Stack>
);

export default HomePage;
