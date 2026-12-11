type Listener = (item: number | null) => void;

const listeners = new Set<Listener>();
let current: number | null = null;

export const spotlight = {
	get: (): number | null => current,
	set: (item: number | null) => {
		if (item === current) {
			return;
		}
		current = item;
		for (const listen of listeners) {
			listen(item);
		}
	},
	subscribe: (listen: Listener) => {
		listeners.add(listen);
		return () => {
			listeners.delete(listen);
		};
	},
};
