import { BufferAttribute, BufferGeometry } from "three";

const PRECISION = 1e4;
const EMPTY = -1;

const tableSize = (entries: number) => 2 ** Math.ceil(Math.log2(Math.max(2, entries * 2)));

const cornerIds = (
	position: ArrayLike<number>,
	corners: ArrayLike<number> | null,
	count: number,
) => {
	const ids = new Int32Array(count);
	const q = new Float64Array(count * 3);
	const mask = tableSize(count) - 1;
	const table = new Int32Array(mask + 1).fill(EMPTY);
	for (let i = 0; i < count; i++) {
		const v = (corners === null ? i : (corners[i] ?? 0)) * 3;
		const x = Math.round((position[v] ?? 0) * PRECISION);
		const y = Math.round((position[v + 1] ?? 0) * PRECISION);
		const z = Math.round((position[v + 2] ?? 0) * PRECISION);
		q[i * 3] = x;
		q[i * 3 + 1] = y;
		q[i * 3 + 2] = z;
		let slot =
			(Math.imul(x, 73_856_093) ^ Math.imul(y, 19_349_663) ^ Math.imul(z, 83_492_791)) & mask;
		let id = table[slot] ?? EMPTY;
		while (id !== EMPTY && (q[id * 3] !== x || q[id * 3 + 1] !== y || q[id * 3 + 2] !== z)) {
			slot = (slot + 1) & mask;
			id = table[slot] ?? EMPTY;
		}
		if (id === EMPTY) {
			table[slot] = i;
			id = i;
		}
		ids[i] = id;
	}
	return ids;
};

export const edgesOf = (geometry: BufferGeometry, thresholdDeg: number): BufferGeometry => {
	const position = geometry.getAttribute("position").array;
	const corners = geometry.getIndex()?.array ?? null;
	const count = corners === null ? position.length / 3 : corners.length;
	const thresholdDot = Math.cos((thresholdDeg * Math.PI) / 180);
	const ids = cornerIds(position, corners, count);

	const mask = tableSize(count) - 1;
	const table = new Int32Array(mask + 1).fill(EMPTY);
	const from = new Int32Array(count);
	const to = new Int32Array(count);
	const open = new Uint8Array(count);
	const normals = new Float64Array(count * 3);
	let edges = 0;
	const find = (a: number, b: number) => {
		let slot = (Math.imul(a, 73_856_093) ^ Math.imul(b, 19_349_663)) & mask;
		let e = table[slot] ?? EMPTY;
		while (e !== EMPTY && (ids[from[e] ?? 0] !== a || ids[to[e] ?? 0] !== b)) {
			slot = (slot + 1) & mask;
			e = table[slot] ?? EMPTY;
		}
		return e === EMPTY ? -1 - slot : e;
	};

	const out: Array<number> = [];
	const emit = (i: number, j: number) => {
		const a = (corners === null ? i : (corners[i] ?? 0)) * 3;
		const b = (corners === null ? j : (corners[j] ?? 0)) * 3;
		out.push(
			position[a] ?? 0,
			position[a + 1] ?? 0,
			position[a + 2] ?? 0,
			position[b] ?? 0,
			position[b + 1] ?? 0,
			position[b + 2] ?? 0,
		);
	};

	for (let i = 0; i + 2 < count; i += 3) {
		const ia = ids[i] ?? 0;
		const ib = ids[i + 1] ?? 0;
		const ic = ids[i + 2] ?? 0;
		if (ia === ib || ib === ic || ic === ia) {
			continue;
		}
		const a = (corners === null ? i : (corners[i] ?? 0)) * 3;
		const b = (corners === null ? i + 1 : (corners[i + 1] ?? 0)) * 3;
		const c = (corners === null ? i + 2 : (corners[i + 2] ?? 0)) * 3;
		const ux = (position[c] ?? 0) - (position[b] ?? 0);
		const uy = (position[c + 1] ?? 0) - (position[b + 1] ?? 0);
		const uz = (position[c + 2] ?? 0) - (position[b + 2] ?? 0);
		const vx = (position[a] ?? 0) - (position[b] ?? 0);
		const vy = (position[a + 1] ?? 0) - (position[b + 1] ?? 0);
		const vz = (position[a + 2] ?? 0) - (position[b + 2] ?? 0);
		const cx = uy * vz - uz * vy;
		const cy = uz * vx - ux * vz;
		const cz = ux * vy - uy * vx;
		const lengthSq = cx * cx + cy * cy + cz * cz;
		const k = lengthSq > 0 ? 1 / Math.sqrt(lengthSq) : 0;
		const nx = cx * k;
		const ny = cy * k;
		const nz = cz * k;
		for (let j = 0; j < 3; j++) {
			const p = i + j;
			const n = i + ((j + 1) % 3);
			const idP = ids[p] ?? 0;
			const idN = ids[n] ?? 0;
			const sibling = find(idN, idP);
			if (sibling >= 0 && open[sibling] === 1) {
				const dot =
					nx * (normals[sibling * 3] ?? 0) +
					ny * (normals[sibling * 3 + 1] ?? 0) +
					nz * (normals[sibling * 3 + 2] ?? 0);
				if (dot <= thresholdDot) {
					emit(p, n);
				}
				open[sibling] = 0;
				continue;
			}
			const own = find(idP, idN);
			if (own < 0) {
				table[-1 - own] = edges;
				from[edges] = p;
				to[edges] = n;
				open[edges] = 1;
				normals[edges * 3] = nx;
				normals[edges * 3 + 1] = ny;
				normals[edges * 3 + 2] = nz;
				edges++;
			}
		}
	}
	for (let e = 0; e < edges; e++) {
		if (open[e] === 1) {
			emit(from[e] ?? 0, to[e] ?? 0);
		}
	}
	return new BufferGeometry().setAttribute(
		"position",
		new BufferAttribute(new Float32Array(out), 3),
	);
};
