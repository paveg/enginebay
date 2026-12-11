import {
	Box3,
	Color,
	DirectionalLight,
	HemisphereLight,
	Mesh,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	ShadowMaterial,
	Sphere,
	Vector3,
	WebGLRenderer,
} from "three";
import { arrival, damp, explodeAt, scrollProgress } from "../lib/motion";
import { buildEngine } from "./engine";
import { meshesOf } from "./kit";
import type { EngineSpec } from "./engine";
import type { PartName } from "./rig";
import { paperTheme } from "./theme";

const ORDER: Readonly<Record<PartName, number>> = {
	case: 0,
	crank: 1,
	rod: 2,
	piston: 2.6,
	barrel: 3.3,
	head: 4,
	cam: 4.8,
	intake: 5.6,
	exhaust: 5.9,
	shroud: 6.8,
	fan: 7.6,
	belt: 8,
};

const FOV = 30;
const ELEVATION = 0.42;
const AZIMUTH = 0.78;
const CRANK_DEG_PER_S = 110;
const TURNTABLE_RAD_PER_S = 0.06;
const DRAG_RAD_PER_PX = 0.008;
const FLY = 1.7;
const FIT_WIDE = 0.9;
const FIT_TALL = 0.96;
const FLOOR_DROP = 3.4;

const cssColor = (host: HTMLElement, name: string) =>
	getComputedStyle(host).getPropertyValue(name).trim();

export const mountStage = (host: HTMLElement, canvas: HTMLCanvasElement, spec: EngineSpec) => {
	const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
	renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
	renderer.shadowMap.enabled = true;
	renderer.setClearColor(new Color(0, 0, 0), 0);

	const theme = paperTheme({
		ink: cssColor(host, "--color-rule"),
		clay: cssColor(host, "--color-clay"),
		clayLight: cssColor(host, "--color-clay-light"),
		clayDeep: cssColor(host, "--color-clay-deep"),
		clayDark: cssColor(host, "--color-clay-dark"),
	});
	const model = buildEngine(spec, theme.surface);
	theme.outline(model.root);
	const scene = new Scene();
	scene.add(model.root);

	const camera = new PerspectiveCamera(FOV, 1, 0.1, 200);
	const sky = new HemisphereLight(0xff_ff_ff, new Color(cssColor(host, "--color-clay-deep")), 1.7);
	const key = new DirectionalLight(0xff_ff_ff, 1.9);
	key.position.set(-4, 12, 7);
	key.castShadow = true;
	key.shadow.mapSize.set(2048, 2048);
	Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
	key.shadow.radius = 4;
	key.shadow.bias = -0.0004;
	scene.add(sky, key);

	model.turn(0);
	const bounds = new Box3().setFromObject(model.root);
	const sphere = bounds.getBoundingSphere(new Sphere());
	const floor = new Mesh(
		new PlaneGeometry(60, 60),
		new ShadowMaterial({ color: new Color(cssColor(host, "--color-rule")), opacity: 0.14 }),
	);
	floor.rotation.x = -Math.PI / 2;
	const floorY = bounds.min.y - 0.05;
	floor.position.y = floorY;
	floor.receiveShadow = true;
	scene.add(floor);

	const rest = model.parts.map((p) => p.group.position.clone());
	const offset = new Vector3();

	let width = 1;
	let height = 1;
	const resize = () => {
		width = Math.max(1, canvas.clientWidth);
		height = Math.max(1, canvas.clientHeight);
		renderer.setSize(width, height, false);
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
	};
	const sizes = new ResizeObserver(resize);
	sizes.observe(canvas);
	resize();

	let visible = true;
	const seen = new IntersectionObserver((entries) => {
		visible = entries.some((e) => e.isIntersecting);
	});
	seen.observe(host);

	let yaw = 0;
	let dragX: number | null = null;
	const down = (e: PointerEvent) => {
		dragX = e.clientX;
		canvas.setPointerCapture(e.pointerId);
	};
	const move = (e: PointerEvent) => {
		if (dragX !== null) {
			yaw += (e.clientX - dragX) * DRAG_RAD_PER_PX;
			dragX = e.clientX;
		}
	};
	const up = () => {
		dragX = null;
	};
	canvas.addEventListener("pointerdown", down);
	canvas.addEventListener("pointermove", move);
	canvas.addEventListener("pointerup", up);
	canvas.addEventListener("pointercancel", up);

	let explode = 0;
	let crankDeg = 0;
	let spin = 0;
	let introStart = -1;
	let last = performance.now();
	let frame = 0;
	const fitDistance = (radius: number) => {
		const v = (FOV * Math.PI) / 360;
		const h = Math.atan(Math.tan(v) * camera.aspect);
		return (radius / Math.sin(Math.min(v, h))) * (camera.aspect < 1 ? FIT_TALL : FIT_WIDE);
	};

	const tick = (now: number) => {
		frame = requestAnimationFrame(tick);
		const dt = Math.min((now - last) / 1000, 0.1);
		last = now;
		if (!visible) {
			return;
		}
		if (introStart < 0) {
			introStart = now;
		}
		const intro = reduce ? 0 : (now - introStart) / 1000;
		const rect = host.getBoundingClientRect();
		explode = damp(explode, explodeAt(scrollProgress(rect.top, rect.height, innerHeight)), 6, dt);
		if (!reduce) {
			crankDeg = (crankDeg + CRANK_DEG_PER_S * dt) % 720;
			spin += TURNTABLE_RAD_PER_S * dt;
		}
		model.turn(crankDeg);
		for (const [i, p] of model.parts.entries()) {
			const fly = reduce ? 0 : arrival(intro, ORDER[p.name]) * FLY;
			offset.copy(p.explode).multiplyScalar(explode + fly);
			p.group.position.copy(rest[i] ?? offset).add(offset);
		}
		floor.position.y = floorY - explode * FLOOR_DROP;
		const radius = sphere.radius * (1 + explode * 0.75);
		const dist = fitDistance(radius);
		const az = AZIMUTH + yaw + spin;
		const cy = sphere.center.y + explode * 0.6;
		camera.position.set(
			sphere.center.x + dist * Math.cos(ELEVATION) * Math.sin(az),
			cy + dist * Math.sin(ELEVATION),
			sphere.center.z + dist * Math.cos(ELEVATION) * Math.cos(az),
		);
		camera.lookAt(sphere.center.x, cy, sphere.center.z);
		renderer.render(scene, camera);
	};
	frame = requestAnimationFrame(tick);

	return () => {
		cancelAnimationFrame(frame);
		sizes.disconnect();
		seen.disconnect();
		canvas.removeEventListener("pointerdown", down);
		canvas.removeEventListener("pointermove", move);
		canvas.removeEventListener("pointerup", up);
		canvas.removeEventListener("pointercancel", up);
		for (const m of meshesOf(model.root)) {
			m.geometry.dispose();
		}
		floor.geometry.dispose();
		floor.material.dispose();
		theme.dispose();
		renderer.dispose();
	};
};
