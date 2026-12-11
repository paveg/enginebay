export type ManifestChunk = {
	file: string;
	isEntry?: boolean;
	isDynamicEntry?: boolean;
	imports?: ReadonlyArray<string>;
	dynamicImports?: ReadonlyArray<string>;
};

export type Manifest = Readonly<Record<string, ManifestChunk>>;

const closure =
	(follow: (chunk: ManifestChunk) => ReadonlyArray<string>) =>
	(manifest: Manifest, key: string): Set<string> => {
		const seen = new Set<string>();
		const stack = [key];
		while (stack.length > 0) {
			const next = stack.pop();
			if (next === undefined || seen.has(next)) {
				continue;
			}
			seen.add(next);
			const chunk = manifest[next];
			stack.push(...(chunk === undefined ? [] : follow(chunk)));
		}
		return seen;
	};

export const staticClosure = closure((chunk) => chunk.imports ?? []);

export const fullClosure = closure((chunk) => [
	...(chunk.imports ?? []),
	...(chunk.dynamicImports ?? []),
]);

export type PageCost = { page: string; bytes: number };

export type LazyCost = { chunk: string; bytes: number };

export type JsCosts = { shared: number; pages: Array<PageCost>; lazy: Array<LazyCost> };

export const jsCosts = (manifest: Manifest, size: (file: string) => number): JsCosts => {
	const keys = Object.keys(manifest);
	const sum = (set: Iterable<string>) =>
		[...set].reduce((total, k) => {
			const file = manifest[k]?.file;
			return file?.endsWith(".js") === true ? total + size(file) : total;
		}, 0);
	const entries = keys.filter((k) => manifest[k]?.isEntry);
	const shared = new Set(entries.flatMap((k) => [...staticClosure(manifest, k)]));
	const own = (key: string) => [...staticClosure(manifest, key)].filter((k) => !shared.has(k));
	const pageKeys = [...new Set(entries.flatMap((k) => manifest[k]?.dynamicImports ?? []))];
	const pageSet = new Set(pageKeys);
	const reached = [...shared, ...pageKeys.flatMap(own)];
	const lazyKeys = [...new Set(reached.flatMap((k) => manifest[k]?.dynamicImports ?? []))].filter(
		(k) => !pageSet.has(k),
	);
	return {
		shared: sum(shared),
		pages: pageKeys.map((page) => ({ page, bytes: sum(own(page)) })),
		lazy: lazyKeys.map((chunk) => ({ chunk, bytes: sum(own(chunk)) })),
	};
};
