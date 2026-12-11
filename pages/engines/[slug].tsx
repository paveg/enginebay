import type {
	PistonEngine,
	PistonSpot,
	RotaryEngine,
	RotorSpot,
	SectionSpot,
} from "../../src/engines";
import {
	EngineNav,
	EngineStage,
	PartsList,
	References,
	RotorDrawing,
	SectionDrawing,
	Sheet,
	Stack,
	TitleBlock,
} from "../../src/ui";
import { yearRange } from "../../src/lib/engine";
import styles from "../sheet.module.css";
import type { Props } from "./[slug].server";

const LAYOUT = { flat: "Flat", inline: "Inline", v: "V", rotary: "Rotary" } as const;
const COOLING = { air: "air-cooled", water: "water-cooled" } as const;
const ROTOR_SPOTS: ReadonlySet<SectionSpot> = new Set<SectionSpot>(["housing", "rotor", "shaft"]);

const isRotorSpot = (spot: SectionSpot): spot is RotorSpot => ROTOR_SPOTS.has(spot);
const isPistonSpot = (spot: SectionSpot): spot is PistonSpot => !isRotorSpot(spot);

type Pin = { item: number; spot: SectionSpot };

const PHONE_LETTERING = 2.6;
const LONGEST_REACH_AT_BASE_LETTERING = 2.2;

const phoneLettering = (e: PistonEngine): number =>
	PHONE_LETTERING *
	Math.max(1, (e.rodMm + e.strokeMm / 2) / e.boreMm / LONGEST_REACH_AT_BASE_LETTERING);

const PistonFigure = ({ engine, pins }: { engine: PistonEngine; pins: ReadonlyArray<Pin> }) => {
	const callouts = pins.flatMap((p) =>
		isPistonSpot(p.spot) ? [{ item: p.item, spot: p.spot }] : [],
	);
	const single = engine.layout !== "flat";
	const label = `Section through ${single ? "one cylinder" : "one opposed pair of cylinders"}, bore ${engine.boreMm} mm and stroke ${engine.strokeMm} mm`;
	return (
		<>
			<div className={styles.wide}>
				<SectionDrawing
					boreMm={engine.boreMm}
					strokeMm={engine.strokeMm}
					rodMm={engine.rodMm}
					callouts={callouts}
					label={label}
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
					label={`${label}, half section`}
					half
					lettering={phoneLettering(engine)}
					cooling={engine.cooling}
				/>
			</div>
		</>
	);
};

const RotaryFigure = ({ engine, pins }: { engine: RotaryEngine; pins: ReadonlyArray<Pin> }) => (
	<div className={styles.square}>
		<RotorDrawing
			radiusMm={engine.radiusMm}
			eccentricityMm={engine.eccentricityMm}
			widthMm={engine.rotorWidthMm}
			callouts={pins.flatMap((p) => (isRotorSpot(p.spot) ? [{ item: p.item, spot: p.spot }] : []))}
			lettering={1.6}
			label={`Section through one rotor housing, rotor radius ${engine.radiusMm} mm and eccentricity ${engine.eccentricityMm} mm`}
		/>
	</div>
);

const pistonRows = (engine: PistonEngine) => {
	const est = (field: "firingOrder" | "rodMm") =>
		engine.estimated.includes(field) ? " (estimated)" : "";
	const angle = engine.bankAngleDeg === undefined ? "" : ` at ${engine.bankAngleDeg}°`;
	return {
		layout: `${LAYOUT[engine.layout]} ${engine.cylinders}${angle}`,
		rows: [
			{ label: "Bore × stroke", value: `${engine.boreMm} × ${engine.strokeMm} mm` },
			{ label: "Firing", value: `${engine.firingOrder.join("-")}${est("firingOrder")}` },
			{ label: "Rod", value: `${engine.rodMm} mm${est("rodMm")}` },
		],
	};
};

const rotaryRows = (engine: RotaryEngine) => ({
	layout: `${LAYOUT.rotary} ${engine.rotors}`,
	rows: [
		{
			label: "Rotor",
			value: `R ${engine.radiusMm} · e ${engine.eccentricityMm} · ${engine.rotorWidthMm} mm wide`,
		},
	],
});

const EnginePage = ({ engine, displacementCc, nav }: Props) => {
	const pins = engine.parts.flatMap((p) =>
		p.section === undefined ? [] : [{ item: p.item, spot: p.section }],
	);
	const legend = engine.parts.filter((p) => p.section !== undefined);
	const kind = engine.layout === "rotary" ? rotaryRows(engine) : pistonRows(engine);
	return (
		<Stack gap={8}>
			<Sheet>
				<div className={styles.top}>
					<div className={styles.intro}>
						<p className={styles.eyebrow}>Sheet 01 · {engine.code}</p>
						<h1 className={styles.display}>{engine.name}</h1>
					</div>
					<p className={styles.lead}>{engine.summary}</p>
				</div>
				<figure className={styles.figure}>
					{engine.layout === "rotary" ? (
						<RotaryFigure engine={engine} pins={pins} />
					) : (
						<PistonFigure engine={engine} pins={pins} />
					)}
					{engine.layout !== "rotary" && engine.estimated.includes("rodMm") ? (
						<figcaption className={styles.caption}>
							Rod length estimated: the sources do not give it, so the rod is drawn at{" "}
							{engine.rodMm} mm.
						</figcaption>
					) : null}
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
							{ label: "Engine", value: `${kind.layout}, ${COOLING[engine.cooling]}` },
							{
								label: "Type",
								value: `${engine.code} · ${displacementCc.toLocaleString("en")} cc`,
							},
							{ label: "Years", value: yearRange(engine.years) },
							{ label: "Compression", value: `${engine.compression} : 1` },
							...kind.rows,
						]}
					/>
				</div>
			</Sheet>
			<div className={styles.assembly}>
				<EngineStage
					key={engine.slug}
					spec={engine}
					parts={engine.parts}
					label={`Assembled ${engine.name.toLowerCase()}; scroll to take it apart`}
				>
					<p className={styles.eyebrow}>Sheet 02 · Assembly</p>
					<h2 className={styles.heading}>Exploded view</h2>
				</EngineStage>
				<section className={styles.parts} aria-labelledby="parts">
					<p className={styles.eyebrow}>Sheet 03 · Parts</p>
					<h2 id="parts" className={styles.heading}>
						Parts list
					</h2>
					<div className={styles.partsScroll}>
						<PartsList parts={engine.parts} />
					</div>
				</section>
			</div>
			<section className={styles.sources} aria-labelledby="references">
				<p className={styles.eyebrow}>Sheet 04 · Sources</p>
				<h2 id="references" className={styles.heading}>
					References
				</h2>
				<References sources={engine.sources} />
			</section>
			<EngineNav prev={nav.prev} next={nav.next} />
		</Stack>
	);
};

export default EnginePage;
