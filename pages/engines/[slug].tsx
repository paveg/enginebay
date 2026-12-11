import { EngineStage, PartsList, SectionDrawing, Sheet, Stack, TitleBlock } from "../../src/ui";
import styles from "../sheet.module.css";
import type { Props } from "./[slug].server";

const LAYOUT = { flat: "Flat", inline: "Inline", v: "V" } as const;
const COOLING = { air: "air-cooled", water: "water-cooled" } as const;

const EnginePage = ({ engine, displacementCc }: Props) => {
	const callouts = engine.parts.flatMap((p) =>
		p.section === undefined ? [] : [{ item: p.item, spot: p.section }],
	);
	const legend = engine.parts.filter((p) => p.section !== undefined);
	const single = engine.layout !== "flat";
	const est = (field: "firingOrder" | "rodMm") =>
		engine.estimated.includes(field) ? " (estimated)" : "";
	const angle = engine.bankAngleDeg === undefined ? "" : ` at ${engine.bankAngleDeg}°`;
	const drawingLabel = `Section through ${single ? "one cylinder" : "one opposed pair of cylinders"}, bore ${engine.boreMm} mm and stroke ${engine.strokeMm} mm`;
	return (
		<Stack gap={8}>
			<Sheet>
				<div className={styles.top}>
					<div className={styles.intro}>
						<p className={styles.eyebrow}>Sheet 01 · Overview</p>
						<h1 className={styles.display}>{engine.name}</h1>
					</div>
					<p className={styles.lead}>{engine.summary}</p>
				</div>
				<figure className={styles.figure}>
					<div className={styles.wide}>
						<SectionDrawing
							boreMm={engine.boreMm}
							strokeMm={engine.strokeMm}
							rodMm={engine.rodMm}
							callouts={callouts}
							label={drawingLabel}
							cooling={engine.cooling}
							half={single}
						/>
					</div>
					<div className={styles.narrow}>
						<SectionDrawing
							boreMm={engine.boreMm}
							strokeMm={engine.strokeMm}
							rodMm={engine.rodMm}
							callouts={callouts}
							label={`${drawingLabel}, half section`}
							half
							cooling={engine.cooling}
						/>
					</div>
				</figure>
				<div className={styles.foot}>
					<ol className={styles.legend}>
						{legend.map((p) => (
							<li key={p.item}>
								<span className={styles.legendItem}>{p.item}</span>
								{p.name}
							</li>
						))}
					</ol>
					<TitleBlock
						rows={[
							{
								label: "Engine",
								value: `${LAYOUT[engine.layout]} ${engine.cylinders}${angle}, ${COOLING[engine.cooling]}`,
							},
							{
								label: "Type",
								value: `${engine.code} · ${displacementCc.toLocaleString("en")} cc`,
							},
							{ label: "Years", value: `${engine.years.from}–${engine.years.to}` },
							{ label: "Compression", value: `${engine.compression} : 1` },
							{ label: "Firing", value: `${engine.firingOrder.join("-")}${est("firingOrder")}` },
							{ label: "Rod", value: `${engine.rodMm} mm${est("rodMm")}` },
						]}
					/>
				</div>
			</Sheet>
			<EngineStage
				spec={engine}
				label={`Assembled ${engine.name.toLowerCase()} turning over; scroll to take it apart`}
			/>
			<section className={styles.parts} aria-labelledby="parts">
				<p className={styles.eyebrow}>Sheet 04 · Parts</p>
				<h2 id="parts" className={styles.heading}>
					Parts list
				</h2>
				<PartsList parts={engine.parts} />
			</section>
		</Stack>
	);
};

export default EnginePage;
