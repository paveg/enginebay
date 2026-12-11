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
					Real engines, drawn from published dimensions and taken apart as you scroll.
				</h1>
				<p className={sheet.lead}>
					Each sheet is one engine: a section drawn to scale from its published figures, then the
					engine in 3D. Scroll, and it comes apart one part at a time.
				</p>
			</div>
			<div className={styles.plate}>
				<EngineIndexMark label="Crank, rod and piston, with the stroke and bore dimensioned" />
				<TitleBlock
					rows={[
						{ label: "Register", value: `${total} engines` },
						{ label: "Layouts", value: groups.map((g) => g.title).join(" · ") },
						{ label: "Source", value: "Published dimensions" },
					]}
				/>
			</div>
		</header>
		<EngineIndex groups={groups} />
	</Stack>
);

export default HomePage;
