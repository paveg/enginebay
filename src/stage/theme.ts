import { Color, EdgesGeometry, LineBasicMaterial, LineSegments, MeshStandardMaterial } from "three";
import { isFaint, meshesOf } from "./kit";
import type { Material, Object3D } from "three";

export const ROLES = [
	"cast",
	"machined",
	"steel",
	"paint",
	"rubber",
	"ceramic",
	"pipe",
	"bore",
] as const;

export type Role = (typeof ROLES)[number];

export type Palette = {
	ink: string;
	clay: string;
	clayLight: string;
	clayDeep: string;
	clayDark: string;
};

export type Theme = {
	surface: Readonly<Record<Role, Material>>;
	outline: (root: Object3D) => void;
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

export const paperTheme = (palette: Palette): Theme => {
	const clay = (role: Role) =>
		new MeshStandardMaterial({
			color: new Color(palette[TONE[role]]),
			roughness: 0.92,
			metalness: 0,
			polygonOffset: true,
			polygonOffsetFactor: 1,
			polygonOffsetUnits: 1,
		});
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
	const edges: Array<EdgesGeometry> = [];
	const outline = (root: Object3D) => {
		for (const m of meshesOf(root)) {
			const geo = new EdgesGeometry(m.geometry, EDGE_ANGLE_DEG);
			edges.push(geo);
			m.add(new LineSegments(geo, isFaint(m) ? fine : ink));
		}
	};
	return {
		surface,
		outline,
		dispose: () => {
			for (const m of Object.values(surface)) {
				m.dispose();
			}
			ink.dispose();
			fine.dispose();
			for (const e of edges) {
				e.dispose();
			}
		},
	};
};
