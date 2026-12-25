import { Color, LineBasicMaterial, LineSegments, MeshStandardMaterial } from "three";
import { edgesOf } from "./edges";
import { isFaint, meshesOf } from "./kit";
import type { BufferGeometry, Material, Mesh, Object3D } from "three";

const ROLES = ["cast", "machined", "steel", "paint", "rubber", "ceramic", "pipe", "bore"] as const;

export type Role = (typeof ROLES)[number];

export type Look = "plain" | "lit" | "dim";

export type Palette = {
	ink: string;
	lit: string;
	clay: string;
	clayLight: string;
	clayDeep: string;
	clayDark: string;
};

export type Theme = {
	surface: Readonly<Record<Role, Material>>;
	outline: (mesh: Mesh) => void;
	paint: (root: Object3D, look: Look) => void;
	dispose: () => void;
};

const TONE: Readonly<Record<Role, keyof Omit<Palette, "ink">>> = {
	cast: "clay",
	machined: "clayLight",
	steel: "clayLight",
	paint: "clayDeep",
	rubber: "clayDark",
	ceramic: "clayLight",
	pipe: "clay",
	bore: "clayDeep",
};

const EDGE_ANGLE_DEG = 32;

const LIT_TINT = 0.4;

const line = (color: string, opacity: number) =>
	new LineBasicMaterial({ color: new Color(color), transparent: true, opacity });
const DIM_OPACITY = 0.16;

export const paperTheme = (palette: Palette): Theme => {
	const clay = (role: Role, look: Look = "plain") => {
		const color = new Color(palette[TONE[role]]);
		return new MeshStandardMaterial({
			color: look === "lit" ? color.lerp(new Color(palette.lit), LIT_TINT) : color,
			roughness: 0.92,
			metalness: 0,
			polygonOffset: true,
			polygonOffsetFactor: 1,
			polygonOffsetUnits: 1,
			transparent: look === "dim",
			opacity: look === "dim" ? DIM_OPACITY : 1,
			depthWrite: look !== "dim",
		});
	};
	const surface: Readonly<Record<Role, Material>> = {
		cast: clay("cast"),
		machined: clay("machined"),
		steel: clay("steel"),
		paint: clay("paint"),
		rubber: clay("rubber"),
		ceramic: clay("ceramic"),
		pipe: clay("pipe"),
		bore: clay("bore"),
	};
	const ink = new LineBasicMaterial({
		color: new Color(palette.ink),
		transparent: true,
		opacity: 0.78,
	});
	const fine = new LineBasicMaterial({
		color: new Color(palette.ink),
		transparent: true,
		opacity: 0.26,
	});
	const looks = new Map<Material, Readonly<Record<Look, Material>>>([
		[ink, { plain: ink, lit: line(palette.lit, 1), dim: line(palette.ink, 0.08) }],
		[fine, { plain: fine, lit: line(palette.lit, 0.5), dim: line(palette.ink, 0.04) }],
		...ROLES.map((role) => {
			const plain = surface[role];
			return [plain, { plain, lit: clay(role, "lit"), dim: clay(role, "dim") }] as const;
		}),
	]);
	const base = new WeakMap<Mesh | LineSegments, Material>();
	const lines = new WeakMap<Mesh, LineSegments>();
	const dress = (o: Mesh | LineSegments, look: Look) => {
		const plain = base.get(o) ?? o.material;
		if (Array.isArray(plain)) {
			return;
		}
		base.set(o, plain);
		o.material = looks.get(plain)?.[look] ?? plain;
	};
	const paint = (root: Object3D, look: Look) => {
		for (const m of meshesOf(root)) {
			dress(m, look);
			const edge = lines.get(m);
			if (edge !== undefined) {
				dress(edge, look);
			}
		}
	};
	const edges = new Map<BufferGeometry, BufferGeometry>();
	const outline = (m: Mesh) => {
		const geo = edges.get(m.geometry) ?? edgesOf(m.geometry, EDGE_ANGLE_DEG);
		edges.set(m.geometry, geo);
		const edge = new LineSegments(geo, isFaint(m) ? fine : ink);
		lines.set(m, edge);
		m.add(edge);
	};
	return {
		surface,
		outline,
		paint,
		dispose: () => {
			for (const set of looks.values()) {
				for (const m of new Set(Object.values(set))) {
					m.dispose();
				}
			}
			for (const e of edges.values()) {
				e.dispose();
			}
		},
	};
};
