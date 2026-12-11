import styles from "./PartsList.module.css";

export type PartsListProps = {
	parts: ReadonlyArray<{ item: number; name: string; qty: number }>;
};

const pad = (n: number) => String(n).padStart(2, "0");

export const PartsList = ({ parts }: PartsListProps) => (
	<table className={styles.table}>
		<thead>
			<tr>
				<th className={styles.num} scope="col">
					Item
				</th>
				<th scope="col">Part</th>
				<th className={styles.qty} scope="col">
					Qty
				</th>
			</tr>
		</thead>
		<tbody>
			{parts.map((p) => (
				<tr key={p.item}>
					<td className={styles.num}>{pad(p.item)}</td>
					<td>{p.name}</td>
					<td className={styles.qty}>{p.qty}</td>
				</tr>
			))}
		</tbody>
	</table>
);
