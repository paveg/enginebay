import { useMessages } from "../src/i18n";
import { bindUnits } from "../src/lib/engine";
import { EngineIndex, EngineIndexMark, Stack, TitleBlock } from "../src/ui";
import styles from "./index.module.css";
import type { Props } from "./index.server";
import sheet from "./sheet.module.css";

const HomePage = ({ total, groups }: Props) => {
	const m = useMessages().home;
	return (
		<Stack gap={8}>
			<header className={styles.hero}>
				<div className={styles.copy}>
					<p className={sheet.eyebrow}>{m.eyebrow}</p>
					<h1 className={styles.display}>{m.display(total)}</h1>
					<p className={sheet.lead}>{m.lead}</p>
				</div>
				<div className={styles.plate}>
					<EngineIndexMark label={m.mark} />
					<TitleBlock
						rows={[
							{ label: m.register.label, value: m.register.value(total) },
							{ label: m.layouts, value: bindUnits(groups.map((g) => g.title).join(" · ")) },
							{ label: m.units, value: "mm" },
							{ label: m.source.label, value: m.source.value },
						]}
					/>
				</div>
			</header>
			<EngineIndex groups={groups} />
		</Stack>
	);
};

export default HomePage;
