import { useId, useState } from "react";
import type { ReactNode } from "react";
import type { StagePart } from "../engines";
import { HIT_RADIUS } from "../lib/balloons";
import type { EngineSpec } from "../stage/engine";
import type { Pin } from "../stage/mount";
import { Button } from "./Button";
import styles from "./EngineStage.module.css";
import { PartsList } from "./PartsList";

export type EngineStageProps = {
	spec: EngineSpec;
	label: string;
	parts: ReadonlyArray<{
		item: number;
		name: string;
		qty: number;
		stage?: StagePart | undefined;
		section?: string | undefined;
	}>;
	children: ReactNode;
};

const CHAPTERS = [
	{ step: "1 / 3 · Assembled", line: "Every part in place.", moving: " Turning over." },
	{
		step: "2 / 3 · Exploded",
		line: "Each component withdraws along its assembly axis.",
		moving: "",
	},
	{
		step: "3 / 3 · Numbered",
		line: "Balloons carry item numbers; select a row in the parts list to highlight its part.",
		moving: "",
	},
] as const;

const PartsPanelOwnState = ({ parts }: { parts: EngineStageProps["parts"] }) => {
	const [open, setOpen] = useState(false);
	const id = useId();
	return (
		<div className={styles.drawer} data-open={open ? "" : undefined}>
			<div className={styles.bar}>
				<p className={styles.count}>
					Parts list <span className={styles.items}>{parts.length} items</span>
				</p>
				<Button
					variant="secondary"
					expanded={open}
					controls={id}
					label={open ? "Close parts list" : "Open parts list"}
					onClick={() => setOpen((was) => !was)}
				>
					{open ? "Close" : "Open"}
				</Button>
			</div>
			<div id={id} className={styles.list}>
				{open ? <PartsList parts={parts} /> : null}
			</div>
		</div>
	);
};

export const EngineStage = ({ spec, label, parts, children }: EngineStageProps) => {
	const pins = parts.flatMap((p): Array<Pin> =>
		p.stage === undefined ? [] : [{ item: p.item, name: p.name, stage: p.stage }],
	);
	const drawn = new Set(parts.flatMap((p) => (p.section === undefined ? [] : [p.item])));
	const anchor = (stage: StagePart) =>
		pins.find((q) => q.stage === stage && drawn.has(q.item)) ?? pins.find((q) => q.stage === stage);
	const balloons = pins.filter((p) => anchor(p.stage) === p);
	const attach = (canvas: HTMLCanvasElement | null) => {
		const host = canvas?.closest("section");
		if (canvas === null || host === null || host === undefined) {
			return undefined;
		}
		let stop: (() => void) | null = null;
		let live = true;
		const near = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting)) {
					return;
				}
				near.disconnect();
				void import("../stage/mount")
					.then(({ mountStage }) => {
						if (live) {
							stop = mountStage(host, canvas, spec, pins);
						}
					})
					.catch(() => {
						host.dataset.fallback = "";
					});
			},
			{ rootMargin: "100% 0px" },
		);
		near.observe(host);
		return () => {
			live = false;
			near.disconnect();
			stop?.();
		};
	};
	return (
		<section className={styles.stage} aria-label={label} data-chapter="0">
			<div className={styles.view}>
				<div className={styles.head}>
					<div className={styles.title}>{children}</div>
					<ol className={styles.chapters}>
						{CHAPTERS.map((c, i) => (
							<li key={c.step} className={styles.chapter} data-step={i}>
								<p className={styles.step}>{c.step}</p>
								<p className={styles.line}>
									{c.line}
									{c.moving === "" ? null : <span className={styles.moving}>{c.moving}</span>}
								</p>
							</li>
						))}
					</ol>
				</div>
				<div className={styles.frame}>
					<canvas ref={attach} className={styles.canvas} role="img" aria-label={label} />
					<svg className={styles.balloons} aria-hidden="true" data-balloons>
						{balloons.map((p) => (
							<g key={p.item} className={styles.pin} data-balloon={p.item} visibility="hidden">
								<line className={styles.leader} />
								<circle className={styles.dot} r={2} />
								<circle className={styles.balloon} r={15} />
								<text className={styles.number} textAnchor="middle" dominantBaseline="central">
									{p.item}
								</text>
								<circle className={styles.hit} r={HIT_RADIUS} />
							</g>
						))}
					</svg>
					<p className={styles.readout} aria-hidden="true" data-readout />
					<p className={styles.fallback}>
						This browser cannot show the 3D view (WebGL is off). Every part is still in the parts
						list.
					</p>
				</div>
				<PartsPanelOwnState parts={parts} />
				<div className={styles.track}>
					<span className={styles.rule} data-rule />
				</div>
			</div>
		</section>
	);
};
