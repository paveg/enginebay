import { Link } from "@void/react";
import { bindUnits, formatMm, yearRange } from "../lib/engine";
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

const Drawing = ({ drawing, code }: { drawing: CardDrawing; code: string }) =>
	drawing.kind === "piston" ? (
		<SectionDrawing
			boreMm={drawing.boreMm}
			strokeMm={drawing.strokeMm}
			rodMm={drawing.rodMm}
			cooling={drawing.cooling}
			label={`Half section of the ${code}`}
			half
			dimensions={false}
		/>
	) : (
		<RotorDrawing
			radiusMm={drawing.radiusMm}
			eccentricityMm={drawing.eccentricityMm}
			widthMm={drawing.widthMm}
			label={`Section of the ${code} rotor housing`}
			dimensions={false}
		/>
	);

const figures = (d: CardDrawing) =>
	d.kind === "piston"
		? `Ø ${formatMm(d.boreMm)} × ${formatMm(d.strokeMm)}`
		: `R ${formatMm(d.radiusMm)} · e ${formatMm(d.eccentricityMm)}`;

const Card = ({ engine, total }: { engine: EngineCard; total: number }) => (
	<Link href={`/engines/${engine.slug}`} className={styles.card}>
		<span className={styles.strip}>
			<span>
				Sheet {two(engine.sheet)} / {two(total)}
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
				<span className={styles.label}>Layout</span>
				{engine.layout}
			</span>
			<span className={styles.spec}>
				<span className={styles.label}>Capacity</span>
				{engine.displacementCc.toLocaleString("en")} cc
			</span>
			<span className={styles.spec}>
				<span className={styles.label}>Built</span>
				{yearRange(engine.years)}
			</span>
		</span>
	</Link>
);

export const EngineIndex = ({ groups }: EngineIndexProps) => {
	const total = groups.reduce((n, g) => n + g.engines.length, 0);
	return (
		<div className={styles.register}>
			{groups.map((group) => (
				<section key={group.title} className={styles.group} aria-label={`${group.title} engines`}>
					<h2 className={styles.groupHead}>
						<span>{group.title}</span>
						<span className={styles.count}>
							{group.engines.length} {group.engines.length === 1 ? "sheet" : "sheets"}
						</span>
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
