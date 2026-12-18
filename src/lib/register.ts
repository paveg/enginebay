export const LAYOUT_ORDER = ["flat", "inline", "v", "rotary", "radial"] as const;

export type Layout = (typeof LAYOUT_ORDER)[number];

export type Registrable = { layout: Layout; years: { from: number } };

export type Entry<E> = { sheet: number; engine: E };

export type Group<E> = { layout: Layout; entries: ReadonlyArray<Entry<E>> };

const byYear = (a: Registrable, b: Registrable): number => a.years.from - b.years.from;

export const register = <E extends Registrable>(
	engines: ReadonlyArray<E>,
): ReadonlyArray<Group<E>> => {
	let sheet = 0;
	return LAYOUT_ORDER.flatMap((layout) => {
		const members = engines.filter((e) => e.layout === layout).toSorted(byYear);
		if (members.length === 0) {
			return [];
		}
		return [
			{
				layout,
				entries: members.map((engine) => {
					sheet += 1;
					return { sheet, engine };
				}),
			},
		];
	});
};

export const sheetOrder = <E extends Registrable>(engines: ReadonlyArray<E>): ReadonlyArray<E> =>
	register(engines).flatMap((g) => g.entries.map((e) => e.engine));
