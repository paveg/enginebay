import { useMessages } from "../i18n";
import styles from "./SectionDrawing.module.css";

export type EngineIndexMarkProps = { label: string };

export const EngineIndexMark = ({ label }: EngineIndexMarkProps) => {
	const words = useMessages().home.drawing;
	return (
		<svg className={styles.drawing} viewBox="0 0 320 164" role="img" aria-label={label}>
			<g className={styles.centre}>
				<path d="M6 80H300M56 30V130" />
				<circle cx={56} cy={80} r={24} />
			</g>
			<rect className={styles.part} x={18} y={42} width={76} height={76} rx={6} />
			<path className={styles.part} d="M110 57H250M110 103H250" />
			<rect className={styles.part} x={250} y={46} width={18} height={68} rx={5} />
			<path className={styles.part} d="M250 70L262 64M250 90L262 96" />
			<path className={styles.solid} d="M69.8 52.3L163.7 76.5V83.5L69.8 68.3Z" />
			<rect className={styles.solid} x={142} y={59} width={44} height={42} rx={2} />
			<path className={styles.part} d="M180 57V103M175 57V103" />
			<circle className={styles.solid} cx={163.7} cy={80} r={5} />
			<circle className={styles.solid} cx={69.8} cy={60.3} r={8} />
			<circle className={styles.solid} cx={56} cy={80} r={11} />
			<g className={styles.dimension}>
				<path d="M150 106V140M198 106V140M150 134H198" />
				<path d="M156 131L150 134L156 137M192 131L198 134L192 137" />
				<path d="M268 57H292M268 103H292M286 57V103" />
				<path d="M283 63L286 57L289 63M283 97L286 103L289 97" />
			</g>
			<g className={styles.dimensionText} fontSize={15}>
				<text x={174} y={156} textAnchor="middle">
					{words.stroke}
				</text>
				<text x={292} y={122} textAnchor="end">
					{words.bore}
				</text>
			</g>
		</svg>
	);
};
