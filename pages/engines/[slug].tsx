import type { PistonEngine, RotaryEngine, SectionSpot } from "../../src/engines";
import { UNSOURCED_TRAITS } from "../../src/engines/schema";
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
import {
	bindUnits,
	breakOnlyBeforeChassisCode,
	joinsTight,
	formatMm,
	formatRatio,
	yearRange,
} from "../../src/lib/engine";
import { enginePath, useLocale, useMessages } from "../../src/i18n";
import type { Messages } from "../../src/i18n";
import styles from "../sheet.module.css";
import type { Props } from "./[slug].server";

type Pin = { item: number; spot: SectionSpot };

const reach = (e: PistonEngine): number => (e.rodMm + e.strokeMm / 2) / e.boreMm;

const phoneLettering = (e: PistonEngine, base: number, longestReach: number): number =>
	base * Math.max(1, reach(e) / longestReach);

const PHONE_LETTERING = 2.9;
const LONGEST_REACH_AT_BASE_LETTERING = 2.2;
const OPPOSED_PHONE_LETTERING = 4;
const OPPOSED_LONGEST_REACH_AT_BASE_LETTERING = 2.0;
const OPPOSED_WIDE_LETTERING = 1.35;

const PistonFigure = ({ engine, pins }: { engine: PistonEngine; pins: ReadonlyArray<Pin> }) => {
	const m = useMessages();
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
				valvetrain: engine.valvetrain,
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
				narrow: opposed(banks)
					? phoneLettering(engine, OPPOSED_PHONE_LETTERING, OPPOSED_LONGEST_REACH_AT_BASE_LETTERING)
					: phoneLettering(engine, PHONE_LETTERING, LONGEST_REACH_AT_BASE_LETTERING),
			}}
			firingEstimated={engine.estimated.includes("firingOrder")}
			rodEstimated={engine.estimated.includes("rodMm")}
			label={m.engine.pistonFigure(banks, engine.boreMm, engine.strokeMm)}
		/>
	);
};

const RotaryFigure = ({ engine, pins }: { engine: RotaryEngine; pins: ReadonlyArray<Pin> }) => {
	const m = useMessages();
	return (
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
			label={m.engine.rotaryFigure(engine.radiusMm, engine.eccentricityMm)}
		/>
	);
};

const unsourced = (engine: PistonEngine) =>
	UNSOURCED_TRAITS.filter((t) => engine.estimated.includes(t));

const pistonRows = (m: Messages, engine: PistonEngine) => {
	const est = (field: "firingOrder" | "rodMm") =>
		engine.estimated.includes(field) ? m.engine.estimated : "";
	const angle = engine.bankAngleDeg === undefined ? "" : m.engine.bankAngle(engine.bankAngleDeg);
	return {
		layout: `${m.common.layout(engine)}${angle}`,
		rows: [
			{
				label: m.engine.rows.boreStroke,
				value: `${formatMm(engine.boreMm)}\u00a0×\u00a0${formatMm(engine.strokeMm)}\u00a0mm`,
			},
			{
				label: m.engine.rows.firing,
				value: `${engine.firingOrder.join("-")}${est("firingOrder")}`,
			},
			{ label: m.engine.rows.rod, value: `${formatMm(engine.rodMm)} mm${est("rodMm")}` },
		],
	};
};

const rotaryRows = (m: Messages, engine: RotaryEngine) => ({
	layout: m.common.layout(engine),
	rows: [
		{
			label: m.engine.rows.rotor,
			value: m.engine.rotorValue(
				formatMm(engine.radiusMm),
				formatMm(engine.eccentricityMm),
				formatMm(engine.rotorWidthMm),
			),
		},
	],
});

const Traits = ({ name }: { name: string }) => {
	const traits = name.split(" · ");
	return traits.map((trait, i) => (
		<span key={trait}>
			<span className={styles.trait}>
				{trait.split(" ").map((word, w, words) => (
					<span key={word}>
						{w > 0 && joinsTight(words[w - 1] ?? "", word) ? <wbr /> : null}
						{w > 0 && !joinsTight(words[w - 1] ?? "", word) ? " " : ""}
						<span className={styles.word}>{word}</span>
					</span>
				))}
				{i < traits.length - 1 ? "\u00a0·" : ""}
			</span>
			{i < traits.length - 1 ? " " : ""}
		</span>
	));
};

const two = (n: number) => String(n).padStart(2, "0");

const EnginePage = ({ engine, sheet, displacementCc, nav }: Props) => {
	const m = useMessages();
	const locale = useLocale();
	const pins = engine.parts.flatMap((p) =>
		p.section === undefined ? [] : [{ item: p.item, spot: p.section }],
	);
	const legend = engine.parts.filter((p) => p.section !== undefined);
	const kind = engine.layout === "rotary" ? rotaryRows(m, engine) : pistonRows(m, engine);
	return (
		<Stack gap={8}>
			<Sheet>
				<div className={styles.top}>
					<div className={styles.intro}>
						<p className={styles.eyebrow}>
							{m.common.sheet} {two(sheet.number)} / {two(sheet.total)}
						</p>
						<h1 className={styles.display}>
							<span className={styles.title}>
								{engine.maker} <span className={styles.word}>{engine.code}</span>
							</span>{" "}
							<span className={styles.traits}>
								<Traits name={locale === "ja" ? engine.ja.name : engine.name} />
							</span>
						</h1>
					</div>
					<p className={styles.lead}>{bindUnits(engine.summary)}</p>
				</div>
				<p className={styles.eyebrow}>{m.engine.section}</p>
				<figure className={styles.figure}>
					{engine.layout === "rotary" ? (
						<RotaryFigure engine={engine} pins={pins} />
					) : (
						<PistonFigure engine={engine} pins={pins} />
					)}
					{engine.layout !== "rotary" && engine.estimated.includes("rodMm") ? (
						<figcaption className={styles.caption}>
							{m.engine.rodNote(formatMm(engine.rodMm))}
						</figcaption>
					) : null}
					{engine.layout !== "rotary" && unsourced(engine).length > 0 ? (
						<figcaption className={styles.caption}>
							{m.engine.traitNote(unsourced(engine))}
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
							{
								label: m.engine.rows.engine,
								value: m.engine.engineRow(kind.layout, m.engine.cooling[engine.cooling]),
							},
							{
								label: m.engine.rows.type,
								value: `${engine.code} · ${m.common.thousands(displacementCc)} cc`,
							},
							{ label: m.engine.rows.maker, value: engine.maker },
							{ label: m.engine.rows.years, value: yearRange(engine.years, m.common.present) },
							{
								label: m.engine.rows.fitted,
								value: engine.cars.map(breakOnlyBeforeChassisCode).join(", "),
							},
							{ label: m.engine.rows.compression, value: formatRatio(engine.compression) },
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
					label={m.engine.assembled(engine.code)}
				>
					<p className={styles.eyebrow}>{m.engine.assembly}</p>
					<h2 className={styles.heading}>{m.engine.exploded}</h2>
				</EngineStage>
				<section className={styles.parts} aria-labelledby="parts">
					<p className={styles.eyebrow}>{m.engine.parts}</p>
					<h2 id="parts" className={styles.heading}>
						{m.engine.partsList}
					</h2>
					<div className={styles.partsScroll}>
						<PartsList parts={engine.parts} />
					</div>
				</section>
			</div>
			<section className={styles.sources} aria-labelledby="references">
				<p className={styles.eyebrow}>
					<span className={styles.withParts}>04</span>
					<span className={styles.withoutParts}>03</span> · {m.engine.sources}
				</p>
				<h2 id="references" className={styles.heading}>
					{m.engine.references}
				</h2>
				<References
					sources={engine.sources}
					report={`https://github.com/paveg/enginebay/issues/new?template=correction.yml&title=${encodeURIComponent(`${engine.code}: `)}`}
				/>
			</section>
			<EngineNav
				prev={{ ...nav.prev, href: enginePath(locale, nav.prev.slug) }}
				next={{ ...nav.next, href: enginePath(locale, nav.next.slug) }}
			/>
		</Stack>
	);
};

export default EnginePage;
