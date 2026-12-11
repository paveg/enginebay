import { bindUnits, spelledCount } from "../src/lib/engine";
import { EngineIndex, EngineIndexMark, Stack, TitleBlock } from "../src/ui";
import styles from "./index.module.css";
import type { Props } from "./index.server";
import sheet from "./sheet.module.css";

const HomePage = ({ total, groups }: Props) => (
	<Stack gap={8}>
		<header className={styles.hero}>
			<div className={styles.copy}>
				<p className={sheet.eyebrow}>Register of drawings</p>
				<h1 className={styles.display}>
					{spelledCount(total)} engines, drawn to scale and stripped down as you scroll.
				</h1>
				<p className={sheet.lead}>
					One sheet per engine: a dimensional section followed by a 3D assembly. Scroll to separate
					each component.
				</p>
			</div>
			<div className={styles.plate}>
				<EngineIndexMark label="Crank, rod and piston, with the stroke and bore dimensioned" />
				<TitleBlock
					rows={[
						{ label: "Register", value: `${total} engines` },
						{ label: "Layouts", value: bindUnits(groups.map((g) => g.title).join(" · ")) },
						{ label: "Units", value: "mm" },
						{ label: "Source", value: "Published figures" },
					]}
				/>
			</div>
		</header>
		<EngineIndex groups={groups} />
	</Stack>
);

export default HomePage;
