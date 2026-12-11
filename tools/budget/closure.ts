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

export type JsCosts = { shared: number; pages: Array<PageCost> };

export const jsCosts = (manifest: Manifest, size: (file: string) => number): JsCosts => {
	const keys = Object.keys(manifest);
	const sum = (set: Iterable<string>) =>
		[...set].reduce((total, k) => {
			const file = manifest[k]?.file;
			return file?.endsWith(".js") === true ? total + size(file) : total;
		}, 0);
	const entries = keys.filter((k) => manifest[k]?.isEntry);
	const shared = new Set(entries.flatMap((k) => [...staticClosure(manifest, k)]));
	const pages = [...new Set(entries.flatMap((k) => manifest[k]?.dynamicImports ?? []))].map(
		(page) => ({
			page,
			bytes: sum([...fullClosure(manifest, page)].filter((k) => !shared.has(k))),
		}),
	);
	return { shared: sum(shared), pages };
};
