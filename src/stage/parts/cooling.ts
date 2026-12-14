import {
	BoxGeometry,
	CatmullRomCurve3,
	CubicBezierCurve,
	CylinderGeometry,
	ExtrudeGeometry,
	Group,
	Path,
	Shape,
	TorusGeometry,
	TubeGeometry,
	Vector2,
	Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { crankTurn } from "../../lib/cylinders";
import {
	ALONG_X,
	bake,
	faint,
	circle,
	extrude,
	hole,
	hull,
	lathe,
	merged,
	mesh,
	ring,
	toYZ,
} from "../kit";
import { alongShift, part } from "../rig";
import type { Build, Built } from "../rig";
import { pulleyAt } from "./crank";

const FAN_Y = 1.62;
const FAN_RATIO = 1.6;
const BLADES = 11;
const PROTOTYPE_PULLEY = 2.86;

const shroudShape = (w: number) => {
	const s = new Shape();
	s.moveTo(-2.75, 0.2);
	s.bezierCurveTo(-2.5, 1.2, -1.9, 1.4, -1.4, 1.42);
	s.lineTo(1.4, 1.42);
	s.bezierCurveTo(1.9, 1.4, 2.5, 1.2, 2.75, 0.2);
	s.lineTo(2.63, 0.2);
	s.bezierCurveTo(2.38, 1.1, 1.85, 1.31, 1.4, 1.33);
	s.lineTo(-1.4, 1.33);
	s.bezierCurveTo(-1.85, 1.31, -2.38, 1.1, -2.63, 0.2);
	return new ExtrudeGeometry(s, {
		depth: w,
		bevelEnabled: true,
		bevelThickness: 0.025,
		bevelSize: 0.02,
		bevelSegments: 3,
		curveSegments: 40,
	});
};

const voluteShape = () => {
	const v = new Shape();
	const n = 96;
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		const a = -t * Math.PI * 2;
		const r = 0.98 + 0.36 * t;
		if (i === 0) {
			v.moveTo(Math.cos(a) * r, Math.sin(a) * r);
		} else {
			v.lineTo(Math.cos(a) * r, Math.sin(a) * r);
		}
	}
	v.lineTo(1.34, -0.95);
	v.lineTo(0.97, -0.95);
	v.holes.push(hole(0.93));
	return v;
};

const bladeGeo = () => {
	const g = new BoxGeometry(0.018, 0.54, 0.2, 1, 12, 6);
	const pos = g.getAttribute("position");
	for (let i = 0; i < pos.count; i++) {
		const x = pos.getX(i);
		const y = pos.getY(i);
		const z = pos.getZ(i);
		const t = (y + 0.27) / 0.54;
		const twist = 0.95 - 0.5 * t;
		const zz = z * (0.8 + 0.5 * t);
		const xc = x - zz * zz * 1.4;
		pos.setXYZ(
			i,
			xc * Math.cos(twist) - zz * Math.sin(twist),
			y + 0.6,
			xc * Math.sin(twist) + zz * Math.cos(twist),
		);
	}
	g.computeVertexNormals();
	return g;
};

export const cooling = (b: Build): Built => {
	const { surface } = b;
	const ax = alongShift(b);
	const pulley = pulleyAt(b);
	const fx = (x: number) => x + pulley - PROTOTYPE_PULLEY;
	const w = ax(4.3);

	const shroud = part("shroud", [0, 4.6, 0]);
	const pieces = [bake(shroudShape(w), [-w / 2, 0, 0], [0, Math.PI / 2, 0])];
	const arch = new CubicBezierCurve(
		new Vector2(-2.75, 0.2),
		new Vector2(-2.5, 1.2),
		new Vector2(-1.9, 1.4),
		new Vector2(-1.4, 1.42),
	);
	const archPts = [
		...arch.getPoints(24),
		new Vector2(0, 1.42),
		...arch
			.getPoints(24)
			.toReversed()
			.map((q) => new Vector2(-q.x, q.y)),
	];
	for (const x of [-w / 2 - 0.02, w / 2 + 0.02]) {
		pieces.push(
			bake(
				new TubeGeometry(
					new CatmullRomCurve3(archPts.map((q) => new Vector3(x, q.y + 0.02, -q.x * 1.01))),
					96,
					0.04,
					10,
				),
			),
		);
	}
	for (const z of [-2.71, 2.71]) {
		pieces.push(bake(new CylinderGeometry(0.04, 0.04, w + 0.04, 12), [0, 0.2, z], ALONG_X));
	}
	pieces.push(
		bake(new RoundedBoxGeometry(ax(3.4), 0.06, 1.5, 3, 0.03), [ax(-0.55), 1.44, 0]),
		bake(extrude(voluteShape(), 0.66, 0.04), [fx(2.4), FAN_Y, 0], [0, Math.PI / 2, 0]),
		bake(ring(0.97, 0.8, 0.03, 0.012), [fx(2.76), FAN_Y, 0], [0, Math.PI / 2, 0]),
		bake(new TorusGeometry(0.8, 0.028, 10, 72), [fx(2.78), FAN_Y, 0], [0, Math.PI / 2, 0]),
	);
	merged(pieces, surface.paint, shroud.group);

	const fanPart = part("fan", [2.2, 5.4, 0]);
	const fan = new Group();
	fan.position.set(fx(2.42), FAN_Y, 0);
	fanPart.group.add(fan);
	const blade = bladeGeo();
	merged(
		Array.from({ length: BLADES }, (_, i) =>
			bake(blade, [0, 0, 0], [(i / BLADES) * Math.PI * 2, 0, 0]),
		),
		surface.machined,
		fan,
	);
	blade.dispose();
	mesh(
		lathe(
			[
				[0, 0.36],
				[0.1, 0.34],
				[0.22, 0.26],
				[0.3, 0.12],
				[0.32, 0.0],
				[0.32, -0.16],
				[0.36, -0.16],
				[0.36, -0.22],
				[0, -0.22],
			],
			56,
		),
		surface.cast,
		fan,
		[0, 0, 0],
		[0, 0, -Math.PI / 2],
	);
	mesh(ring(0.9, 0.87, 0.26, 0.006), surface.machined, fan, [0, 0, 0], [0, Math.PI / 2, 0]);
	const alternator = [
		bake(new CylinderGeometry(0.42, 0.42, 1.0, 48), [fx(1.75), FAN_Y, 0], ALONG_X),
	];
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * Math.PI * 2;
		alternator.push(
			bake(
				new RoundedBoxGeometry(0.9, 0.05, 0.07, 1, 0.02),
				[fx(1.75), FAN_Y + Math.cos(a) * 0.43, Math.sin(a) * 0.43],
				[a, 0, 0],
			),
		);
	}
	faint(merged(alternator, surface.paint, fanPart.group));

	const belt = part("belt", [2.2, 2.6, 0]);
	const outer = new Shape([...hull([...circle(0, 0.4), ...circle(FAN_Y, 0.32)])]);
	outer.holes.push(new Path([...hull([...circle(0, 0.345), ...circle(FAN_Y, 0.265)])]));
	mesh(toYZ(extrude(outer, 0.1, 0.008)), surface.rubber, belt.group, [pulley, 0, 0]);
	mesh(
		lathe(
			[
				[0, -0.1],
				[0.32, -0.1],
				[0.33, -0.08],
				[0.265, -0.02],
				[0.265, 0.02],
				[0.33, 0.08],
				[0.32, 0.1],
				[0.12, 0.1],
				[0.1, 0.14],
				[0, 0.14],
			],
			56,
		),
		surface.machined,
		belt.group,
		[pulley, FAN_Y, 0],
		ALONG_X,
	);

	return {
		parts: [shroud, fanPart, belt],
		turn: (deg) => {
			fan.rotation.x = crankTurn(deg * FAN_RATIO);
		},
	};
};

const PUMP_Y = 0.95;
const ALTERNATOR = { y: 1.55, z: 0.75 } as const;

export const accessories = (b: Build): Built => {
	const { surface } = b;
	const pulley = pulleyAt(b);
	const front = part("belt", [2.2, 0.6, 0]);
	merged(
		[
			bake(new RoundedBoxGeometry(0.12, 2.0, 1.5, 3, 0.1), [pulley - 0.42, 0.45, 0]),
			bake(new CylinderGeometry(0.22, 0.26, 0.3, 32), [pulley - 0.25, PUMP_Y, 0], ALONG_X),
		],
		surface.cast,
		front.group,
	);
	const pump = new Group();
	pump.position.set(pulley, PUMP_Y, 0);
	front.group.add(pump);
	mesh(
		lathe(
			[
				[0, -0.06],
				[0.24, -0.06],
				[0.25, -0.04],
				[0.21, 0],
				[0.25, 0.04],
				[0.24, 0.06],
				[0, 0.06],
			],
			48,
		),
		surface.machined,
		pump,
		[0, 0, 0],
		ALONG_X,
	);
	const alt = part("fan", [2.2, 3.2, 1.4]);
	faint(
		merged(
			[
				bake(
					new CylinderGeometry(0.36, 0.36, 0.46, 40),
					[pulley - 0.38, ALTERNATOR.y, ALTERNATOR.z],
					ALONG_X,
				),
				...Array.from({ length: 10 }, (_, i) => {
					const a = (i / 10) * Math.PI * 2;
					return bake(
						new RoundedBoxGeometry(0.4, 0.04, 0.06, 1, 0.015),
						[pulley - 0.38, ALTERNATOR.y + Math.cos(a) * 0.37, ALTERNATOR.z + Math.sin(a) * 0.37],
						[a, 0, 0],
					);
				}),
				bake(
					new CylinderGeometry(0.15, 0.15, 0.12, 32),
					[pulley, ALTERNATOR.y, ALTERNATOR.z],
					ALONG_X,
				),
			],
			surface.paint,
			alt.group,
		),
	);
	const path = [
		...circle(0, 0.4),
		...circle(PUMP_Y, 0.25).map((v) => v.clone()),
		...circle(0, 0.15).map((v) => new Vector2(v.x + ALTERNATOR.z, v.y + ALTERNATOR.y)),
	];
	const inner = [
		...circle(0, 0.345),
		...circle(PUMP_Y, 0.195),
		...circle(0, 0.1).map((v) => new Vector2(v.x + ALTERNATOR.z, v.y + ALTERNATOR.y)),
	];
	const belt = new Shape([...hull(path)]);
	belt.holes.push(new Path([...hull(inner)]));
	mesh(toYZ(extrude(belt, 0.1, 0.008)), surface.rubber, front.group, [pulley, 0, 0]);
	return {
		parts: [front, alt],
		turn: (deg) => {
			pump.rotation.x = crankTurn(deg * 1.2);
		},
	};
};
