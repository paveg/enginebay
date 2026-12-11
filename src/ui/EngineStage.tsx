import type { EngineSpec } from "../stage/engine";
import styles from "./EngineStage.module.css";

export type EngineStageProps = { spec: EngineSpec; label: string };

export const EngineStage = ({ spec, label }: EngineStageProps) => {
	const attach = (canvas: HTMLCanvasElement | null) => {
		const host = canvas?.parentElement?.parentElement;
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
				void import("../stage/mount").then(({ mountStage }) => {
					if (live) {
						stop = mountStage(host, canvas, spec);
					}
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
		<section className={styles.stage} aria-label={label}>
			<div className={styles.view}>
				<canvas ref={attach} className={styles.canvas} role="img" aria-label={label} />
			</div>
		</section>
	);
};
