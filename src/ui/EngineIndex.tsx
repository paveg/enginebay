import { Link } from "@void/react";
import { bindUnits, formatMm, yearRange } from "../lib/engine";
import { enginePath, useLocale, useMessages } from "../i18n";
import styles from "./EngineIndex.module.css";
import { RotorDrawing } from "./RotorDrawing";
import { SectionDrawing } from "./SectionDrawing";

export type CardDrawing =
	| { kind: "piston"; boreMm: number; strokeMm: number; rodMm: number; cooling: "air" | "water" }
	| { kind: "rotor"; radiusMm: number; eccentricityMm: number; widthMm: number };

export type EngineCard = {
	slug: string;
	sheet: number;
	code: string;
	name: string;
	layout: string;
	displacementCc: number;
	years: { from: number; to?: number };
	drawing: CardDrawing;
};

export type EngineGroup = { title: string; engines: ReadonlyArray<EngineCard> };

export type EngineIndexProps = { groups: ReadonlyArray<EngineGroup> };

const two = (n: number) => String(n).padStart(2, "0");

const Drawing = ({ drawing, code }: { drawing: CardDrawing; code: string }) => {
	const m = useMessages();
	return drawing.kind === "piston" ? (
		<SectionDrawing
			boreMm={drawing.boreMm}
			strokeMm={drawing.strokeMm}
			rodMm={drawing.rodMm}
			cooling={drawing.cooling}
			label={m.home.halfSection(code)}
			half
			dimensions={false}
		/>
	) : (
		<RotorDrawing
			radiusMm={drawing.radiusMm}
			eccentricityMm={drawing.eccentricityMm}
			widthMm={drawing.widthMm}
			label={m.home.rotorSection(code)}
			dimensions={false}
		/>
	);
};

const figures = (d: CardDrawing) =>
	d.kind === "piston"
		? `Ø ${formatMm(d.boreMm)} × ${formatMm(d.strokeMm)}`
		: `R ${formatMm(d.radiusMm)} · e ${formatMm(d.eccentricityMm)}`;

const Card = ({ engine, total }: { engine: EngineCard; total: number }) => {
	const m = useMessages();
	const locale = useLocale();
	return (
		<Link href={enginePath(locale, engine.slug)} className={styles.card}>
			<span className={styles.strip}>
				<span>
					{m.common.sheet} {two(engine.sheet)} / {two(total)}
				</span>
				<span className={styles.figures}>{figures(engine.drawing)}</span>
			</span>
			<span className={styles.figure} aria-hidden="true">
				<Drawing drawing={engine.drawing} code={engine.code} />
			</span>
			<span className={styles.title}>
				<span className={styles.code}>{engine.code}</span>
				<span className={styles.name}>{bindUnits(engine.name)}</span>
			</span>
			<span className={styles.specs}>
				<span className={styles.spec}>
					<span className={styles.label}>{m.home.card.layout}</span>
					{engine.layout}
				</span>
				<span className={styles.spec}>
					<span className={styles.label}>{m.home.card.capacity}</span>
					{bindUnits(`${m.common.thousands(engine.displacementCc)} cc`)}
				</span>
				<span className={styles.spec}>
					<span className={styles.label}>{m.home.card.built}</span>
					{yearRange(engine.years, m.common.present)}
				</span>
			</span>
		</Link>
	);
};

export const EngineIndex = ({ groups }: EngineIndexProps) => {
	const m = useMessages();
	const total = groups.reduce((n, g) => n + g.engines.length, 0);
	return (
		<div className={styles.register}>
			{groups.map((group) => (
				<section key={group.title} className={styles.group} aria-label={m.home.group(group.title)}>
					<h2 className={styles.groupHead}>
						<span>{group.title}</span>
						<span className={styles.count}>{m.home.sheets(group.engines.length)}</span>
					</h2>
					<ol className={styles.grid}>
						{group.engines.map((engine) => (
							<li key={engine.slug}>
								<Card engine={engine} total={total} />
							</li>
						))}
					</ol>
				</section>
			))}
		</div>
	);
};
