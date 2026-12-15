import { bindUnits } from "../lib/engine";
import { useSyncExternalStore } from "react";
import { spotlight } from "../stage/spotlight";
import { useMessages } from "../i18n";
import styles from "./PartsList.module.css";

export type PartsListProps = {
	parts: ReadonlyArray<{
		item: number;
		name: string;
		qty: number;
		stage?: string | undefined;
		note?: string | undefined;
	}>;
	notes?: boolean;
};

const pad = (n: number) => String(n).padStart(2, "0");

const nothing = () => null;
const show = (item: number) => () => spotlight.set(item);
const clear = () => spotlight.set(null);
const hover = (item: number | null) => (e: { pointerType: string }) => {
	if (e.pointerType === "mouse") {
		spotlight.set(item);
	}
};

export const PartsList = ({ parts, notes = true }: PartsListProps) => {
	const m = useMessages();
	const lit = useSyncExternalStore(spotlight.subscribe, spotlight.get, nothing);
	const link = (item: number) => ({
		className: styles.linked,
		tabIndex: 0,
		"data-lit": lit === item ? "" : undefined,
		onPointerEnter: hover(item),
		onPointerLeave: hover(null),
		onFocus: show(item),
		onBlur: clear,
	});
	return (
		<table className={styles.table}>
			<thead>
				<tr>
					<th className={styles.num} scope="col">
						{m.partsTable.item}
					</th>
					<th scope="col">{m.partsTable.part}</th>
					<th className={styles.qty} scope="col">
						{m.partsTable.qty}
					</th>
				</tr>
			</thead>
			<tbody>
				{parts.map((p) => (
					<tr key={p.item} {...(p.stage === undefined ? {} : link(p.item))}>
						<td className={styles.num}>{pad(p.item)}</td>
						<td>
							{p.name}
							{p.stage === undefined ? (
								<span className={styles.unseen}>{m.partsTable.unseen}</span>
							) : null}
							{p.note === undefined || !notes ? null : (
								<span className={styles.note}>{bindUnits(p.note)}</span>
							)}
						</td>
						<td className={styles.qty}>{p.qty}</td>
					</tr>
				))}
			</tbody>
		</table>
	);
};
