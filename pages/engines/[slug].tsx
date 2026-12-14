import type { PistonEngine, RotaryEngine, SectionSpot } from "../../src/engines";
import {
	CycleFigure,
	EngineNav,
	EngineStage,
	PartsList,
	References,
	Sheet,
	Stack,
	TitleBlock,
} from "../../src/ui";
import { cylinderPlaces, opposed, sectionBanks } from "../../src/lib/cylinders";
import { bindUnits, formatMm, formatRatio, layoutLabel, yearRange } from "../../src/lib/engine";
import styles from "../sheet.module.css";
import type { Props } from "./[slug].server";

const COOLING = { air: "air-cooled", water: "water-cooled" } as const;

type Pin = { item: number; spot: SectionSpot };

const PHONE_LETTERING = 2.9;
const LONGEST_REACH_AT_BASE_LETTERING = 2.2;

const phoneLettering = (e: PistonEngine): number =>
	PHONE_LETTERING *
	Math.max(1, (e.rodMm + e.strokeMm / 2) / e.boreMm / LONGEST_REACH_AT_BASE_LETTERING);

const OPPOSED_PHONE_LETTERING = 4;
const OPPOSED_WIDE_LETTERING = 1.35;

const PistonFigure = ({ engine, pins }: { engine: PistonEngine; pins: ReadonlyArray<Pin> }) => {
	const banks = sectionBanks(cylinderPlaces(engine));
	return (
		<CycleFigure
			shape={{
				kind: "piston",
				boreMm: engine.boreMm,
				strokeMm: engine.strokeMm,
				rodMm: engine.rodMm,
				compression: engine.compression,
				cooling: engine.cooling,
				follower: engine.follower,
				camsPerHead: engine.camsPerHead,
				camDrive: engine.camDrive,
				firingOrder: engine.firingOrder,
				banks,
				injection: engine.injection,
				plugs: engine.plugsPerCylinder,
				turbo: engine.turbo,
				valveLift: engine.valveLift,
			}}
			callouts={pins}
			lettering={{
				wide: opposed(banks) ? OPPOSED_WIDE_LETTERING : 1,
				narrow: opposed(banks) ? OPPOSED_PHONE_LETTERING : phoneLettering(engine),
			}}
			firingEstimated={engine.estimated.includes("firingOrder")}
			rodEstimated={engine.estimated.includes("rodMm")}
			label={`Section through ${banks.length === 2 ? `cylinders 1 and ${banks[1]?.n}` : "cylinder 1"}, bore ${formatMm(engine.boreMm)} mm and stroke ${formatMm(engine.strokeMm)} mm, turning through intake, compression, power and exhaust`}
		/>
	);
};

const RotaryFigure = ({ engine, pins }: { engine: RotaryEngine; pins: ReadonlyArray<Pin> }) => (
	<CycleFigure
		shape={{
			kind: "rotary",
			radiusMm: engine.radiusMm,
			eccentricityMm: engine.eccentricityMm,
			widthMm: engine.rotorWidthMm,
			rotors: engine.rotors,
			compression: engine.compression,
			turbo: engine.turbo,
		}}
		callouts={pins}
		lettering={{ wide: 1.6, narrow: 1.6 }}
		label={`Section through one rotor housing, rotor radius ${formatMm(engine.radiusMm)} mm and eccentricity ${formatMm(engine.eccentricityMm)} mm, turning through intake, compression, power and exhaust`}
	/>
);

const pistonRows = (engine: PistonEngine) => {
	const est = (field: "firingOrder" | "rodMm") =>
		engine.estimated.includes(field) ? " (estimated)" : "";
	const angle = engine.bankAngleDeg === undefined ? "" : ` at ${engine.bankAngleDeg}°`;
	return {
		layout: `${layoutLabel(engine)}${angle}`,
		rows: [
			{
				label: "Bore\u00a0×\u00a0stroke",
				value: `${formatMm(engine.boreMm)}\u00a0×\u00a0${formatMm(engine.strokeMm)}\u00a0mm`,
			},
			{ label: "Firing", value: `${engine.firingOrder.join("-")}${est("firingOrder")}` },
			{ label: "Rod", value: `${formatMm(engine.rodMm)} mm${est("rodMm")}` },
		],
	};
};

const rotaryRows = (engine: RotaryEngine) => ({
	layout: layoutLabel(engine),
	rows: [
		{
			label: "Rotor",
			value: `R\u00a0${formatMm(engine.radiusMm)}\u00a0· e\u00a0${formatMm(engine.eccentricityMm)}\u00a0· ${formatMm(engine.rotorWidthMm)}\u00a0mm\u00a0wide`,
		},
	],
});

const Traits = ({ name }: { name: string }) => {
	const traits = name.split(" · ");
	return traits.map((trait, i) => (
		<span key={trait}>
			<span className={styles.trait}>
				{trait.split(" ").map((word, w) => (
					<span key={word}>
						{w > 0 ? " " : ""}
						<span className={styles.word}>{word}</span>
					</span>
				))}
				{i < traits.length - 1 ? "\u00a0·" : ""}
			</span>
			{i < traits.length - 1 ? " " : ""}
		</span>
	));
};

const breakOnlyBeforeChassisCode = (car: string) => car.replaceAll(/ (?!\()/g, "\u00a0");

const two = (n: number) => String(n).padStart(2, "0");

const EnginePage = ({ engine, sheet, displacementCc, nav }: Props) => {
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
						<p className={styles.eyebrow}>
							Sheet {two(sheet.number)} / {two(sheet.total)}
						</p>
						<h1 className={styles.display}>
							<span className={styles.title}>
								{engine.maker} <span className={styles.word}>{engine.code}</span>
							</span>{" "}
							<span className={styles.traits}>
								<Traits name={engine.name} />
							</span>
						</h1>
					</div>
					<p className={styles.lead}>{bindUnits(engine.summary)}</p>
				</div>
				<p className={styles.eyebrow}>01 · Section</p>
				<figure className={styles.figure}>
					{engine.layout === "rotary" ? (
						<RotaryFigure engine={engine} pins={pins} />
					) : (
						<PistonFigure engine={engine} pins={pins} />
					)}
					{engine.layout !== "rotary" && engine.estimated.includes("rodMm") ? (
						<figcaption className={styles.caption}>
							Note: connecting rod length is unpublished; drawn at an estimated{" "}
							{`${formatMm(engine.rodMm)}\u00a0mm.`}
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
							{ label: "Maker", value: engine.maker },
							{ label: "Years", value: yearRange(engine.years) },
							{
								label: "Fitted to",
								value: engine.cars.map(breakOnlyBeforeChassisCode).join(", "),
							},
							{ label: "Compression", value: formatRatio(engine.compression) },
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
					label={`Assembled ${engine.code}; scroll to separate its parts`}
				>
					<p className={styles.eyebrow}>02 · Assembly</p>
					<h2 className={styles.heading}>Exploded view</h2>
				</EngineStage>
				<section className={styles.parts} aria-labelledby="parts">
					<p className={styles.eyebrow}>03 · Parts</p>
					<h2 id="parts" className={styles.heading}>
						Parts list
					</h2>
					<div className={styles.partsScroll}>
						<PartsList parts={engine.parts} />
					</div>
				</section>
			</div>
			<section className={styles.sources} aria-labelledby="references">
				<p className={styles.eyebrow}>
					<span className={styles.withParts}>04</span>
					<span className={styles.withoutParts}>03</span> · Sources
				</p>
				<h2 id="references" className={styles.heading}>
					References
				</h2>
				<References
					sources={engine.sources}
					report={`https://github.com/paveg/enginebay/issues/new?template=correction.yml&title=${encodeURIComponent(`${engine.code}: `)}`}
				/>
			</section>
			<EngineNav prev={nav.prev} next={nav.next} />
		</Stack>
	);
};

export default EnginePage;
