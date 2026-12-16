import { Box3, Matrix4, Quaternion, Vector3 } from "three";
import type { Mesh, Object3D } from "three";
import type { PartShape } from "../engines/schema";
import { meshesOf, shapeOf } from "./kit";
import type { Part, PartName } from "./rig";

const GAP = 0.12;

type Piece = { mesh: Mesh; rest: Vector3; lift: Vector3 };

const PIECES = new WeakMap<Part, ReadonlyArray<Piece>>();

const corners = (box: Box3) =>
	[0, 1, 2, 3, 4, 5, 6, 7].map(
		(i) =>
			new Vector3(
				i & 1 ? box.max.x : box.min.x,
				i & 2 ? box.max.y : box.min.y,
				i & 4 ? box.max.z : box.min.z,
			),
	);

const extent = (meshes: ReadonlyArray<Mesh>, toGroup: Matrix4, axis: Vector3) => {
	let lo = Number.POSITIVE_INFINITY;
	let hi = Number.NEGATIVE_INFINITY;
	const m = new Matrix4();
	for (const mesh of meshes) {
		mesh.geometry.computeBoundingBox();
		m.multiplyMatrices(toGroup, mesh.matrixWorld);
		for (const c of mesh.geometry.boundingBox ? corners(mesh.geometry.boundingBox) : []) {
			const d = c.applyMatrix4(m).dot(axis);
			lo = Math.min(lo, d);
			hi = Math.max(hi, d);
		}
	}
	return { lo, hi };
};

export const separate = (p: Part) => {
	if (p.explode.lengthSq() === 0) {
		return;
	}
	const axis = p.explode.clone().normalize().applyQuaternion(p.group.quaternion.clone().invert());
	const toGroup = p.group.matrixWorld.clone().invert();
	const meshes = meshesOf(p.group);
	const shapes = [...new Set(meshes.flatMap((m) => shapeOf(m) ?? []))].map((shape) => {
		const own = meshes.filter((m) => shapeOf(m) === shape);
		return { own, ...extent(own, toGroup, axis) };
	});
	let { hi } = extent(
		meshes.filter((m) => shapeOf(m) === undefined),
		toGroup,
		axis,
	);
	const pieces: Array<Piece> = [];
	for (const s of shapes.toSorted((a, b) => a.lo - b.lo)) {
		const d = Number.isFinite(hi) ? Math.max(0, hi + GAP - s.lo) : 0;
		hi = s.hi + d;
		for (const mesh of s.own) {
			pieces.push({ mesh, rest: mesh.position.clone(), lift: axis.clone().multiplyScalar(d) });
		}
	}
	PIECES.set(p, pieces);
};

const turn = new Quaternion();
const step = new Vector3();

export const lift = (p: Part, k: number) => {
	for (const { mesh, rest, lift } of PIECES.get(p) ?? []) {
		turn.identity();
		for (let o: Object3D | null = mesh.parent; o !== null && o !== p.group; o = o.parent) {
			turn.premultiply(o.quaternion);
		}
		step.copy(lift).applyQuaternion(turn.invert()).multiplyScalar(k);
		mesh.position.copy(rest).add(step);
	}
};

export type Lit = { stage?: PartName | undefined; shape?: PartShape | undefined };

export const litBy = (parts: ReadonlyArray<Part>, row: Lit) =>
	parts
		.filter((p) => p.name === row.stage)
		.flatMap((p) => meshesOf(p.group))
		.filter((m) => shapeOf(m) === row.shape);

export const anchorOf = (parts: ReadonlyArray<Part>, row: Lit, target: Vector3) => {
	const part = parts.find((p) => litBy([p], row).length > 0);
	const box = new Box3();
	for (const m of part === undefined ? [] : litBy([part], row)) {
		box.expandByObject(m);
	}
	return box.getCenter(target);
};
