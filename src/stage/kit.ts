import {
	CatmullRomCurve3,
	CylinderGeometry,
	Euler,
	ExtrudeGeometry,
	LatheGeometry,
	Matrix4,
	Mesh,
	Path,
	Quaternion,
	Shape,
	TubeGeometry,
	Vector2,
	Vector3,
} from "three";
import type { BufferGeometry, Group, Material, Object3D } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { PartShape } from "../engines/schema";

export type Triple = readonly [number, number, number];

export const ORIGIN: Triple = [0, 0, 0];
export const ALONG_X: Triple = [0, 0, Math.PI / 2];
export const ALONG_Z: Triple = [Math.PI / 2, 0, 0];

const MADE = new WeakMap<Object3D, Mesh>();
const FAINT = new WeakSet<Mesh>();

export const faint = (m: Mesh) => {
	FAINT.add(m);
	return m;
};

export const isFaint = (m: Mesh) => FAINT.has(m);

const SHAPED = new WeakMap<Mesh, PartShape>();

export const shaped = (shape: PartShape, m: Mesh) => {
	SHAPED.set(m, shape);
	return m;
};

export const shapeOf = (m: Mesh) => SHAPED.get(m);

const KEEP = new Set(["position", "normal", "uv"]);
const matrix = new Matrix4();
const turn = new Quaternion();
const euler = new Euler();

export const bake = (
	geo: BufferGeometry,
	pos: Triple = ORIGIN,
	rot: Triple = ORIGIN,
	scale: Triple = [1, 1, 1],
): BufferGeometry => {
	const g = geo.index === null ? geo.clone() : geo.toNonIndexed();
	for (const name of Object.keys(g.attributes)) {
		if (!KEEP.has(name)) {
			g.deleteAttribute(name);
		}
	}
	g.clearGroups();
	return g.applyMatrix4(
		matrix.compose(
			new Vector3(...pos),
			turn.setFromEuler(euler.set(...rot)),
			new Vector3(...scale),
		),
	);
};

export const mesh = (
	geo: BufferGeometry,
	material: Material,
	parent: Group,
	pos: Triple = ORIGIN,
	rot: Triple = ORIGIN,
): Mesh => {
	const m = new Mesh(geo, material);
	m.position.set(...pos);
	m.rotation.set(...rot);
	m.castShadow = true;
	m.receiveShadow = true;
	parent.add(m);
	MADE.set(m, m);
	return m;
};

export const meshesOf = (root: Object3D): Array<Mesh> => {
	const found: Array<Mesh> = [];
	root.traverse((o) => {
		const m = MADE.get(o);
		if (m !== undefined) {
			found.push(m);
		}
	});
	return found;
};

export const merged = (
	list: ReadonlyArray<BufferGeometry>,
	material: Material,
	parent: Group,
): Mesh => {
	const geo = mergeGeometries([...list]);
	for (const g of list) {
		g.dispose();
	}
	return mesh(geo, material, parent);
};

export const extrude = (shape: Shape, depth: number, bevel = 0, curveSegments = 36) => {
	const g = new ExtrudeGeometry(shape, {
		depth,
		bevelEnabled: bevel > 0,
		bevelThickness: bevel,
		bevelSize: bevel,
		bevelSegments: 2,
		curveSegments,
	});
	g.translate(0, 0, -depth / 2);
	return g;
};

export const toYZ = (g: BufferGeometry) => g.rotateY(Math.PI / 2);

export const disc = (r: number, cx = 0, cy = 0) => {
	const s = new Shape();
	s.absarc(cx, cy, r, 0, Math.PI * 2, false);
	return s;
};

export const hole = (r: number, cx = 0, cy = 0) => {
	const p = new Path();
	p.absarc(cx, cy, r, 0, Math.PI * 2, true);
	return p;
};

export const ring = (rOut: number, rIn: number, depth: number, bevel = 0) => {
	const s = disc(rOut);
	s.holes.push(hole(rIn));
	return extrude(s, depth, bevel);
};

export const lathe = (pts: ReadonlyArray<readonly [number, number]>, segments = 48) =>
	new LatheGeometry(
		pts.map(([r, h]) => new Vector2(r, h)),
		segments,
	);

export const hex = (r: number, h: number) => new CylinderGeometry(r, r, h, 6);

export const inward = (geo: BufferGeometry): BufferGeometry => {
	const g = bake(geo, ORIGIN, ORIGIN, [-1, 1, 1]);
	const normal = g.getAttribute("normal");
	for (let i = 0; i < normal.array.length; i++) {
		normal.array[i] = -(normal.array[i] ?? 0);
	}
	return g;
};

export type Hull = ReadonlyArray<Vector2>;

const cross = (o: Vector2, a: Vector2, b: Vector2) =>
	(a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

const halfHull = (list: ReadonlyArray<Vector2>) =>
	list.reduce<Array<Vector2>>((h, q) => {
		while (h.length > 1 && cross(h.at(-2) ?? q, h.at(-1) ?? q, q) <= 0) {
			h.pop();
		}
		h.push(q);
		return h;
	}, []);

export const hull = (pts: ReadonlyArray<Vector2>): Hull => {
	const sorted = [...pts].toSorted((a, b) => a.x - b.x || a.y - b.y);
	const lower = halfHull(sorted);
	const upper = halfHull(sorted.toReversed());
	return [...lower.slice(0, -1), ...upper.slice(0, -1)];
};

export const circle = (cy: number, r: number, n = 64) =>
	Array.from(
		{ length: n },
		(_, i) =>
			new Vector2(Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * r),
	);

export const tube = (pts: ReadonlyArray<Triple>, r: number, segments = 24) =>
	bake(
		new TubeGeometry(
			new CatmullRomCurve3(pts.map(([x, y, z]) => new Vector3(x, y, z))),
			segments,
			r,
			18,
		),
	);
