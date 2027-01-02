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
import { HIT_RADIUS, placeBalloons, placeInGutters } from "../lib/balloons";
import type { Field, Point } from "../lib/balloons";
import {
	arrival,
	balloonsAt,
	chapterAt,
	damp,
	explodeAt,
	restAfter,
	scrollProgress,
} from "../lib/motion";
import { planEngine } from "./engine";
import { meshesOf } from "./kit";
import { anchorOf, lift, litBy } from "./pieces";
import type { EngineSpec } from "./engine";
import type { PartShape } from "../engines/schema";
import type { Part, PartName } from "./rig";
import { spotlight } from "./spotlight";
import { paperTheme } from "./theme";

export type Pin = { item: number; name: string; stage: PartName; shape?: PartShape | undefined };

const ORDER: Readonly<Record<PartName, number>> = {
	case: 0,
	sump: 0.4,
	crank: 1,
	propeller: 1.4,
	rod: 2,
	piston: 2.6,
	barrel: 3.3,
	head: 4,
	valves: 4.3,
	pushrods: 4.4,
	camshaft: 4.5,
	camdrive: 4.65,
	cam: 4.8,
	intake: 5.6,
	supercharger: 5.8,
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
const NARROW_PX = 600;
const CROWDED_PX = 320;
const NARROW: Omit<Field, "width" | "height"> = {
	radius: 13,
	margin: HIT_RADIUS,
	reach: 30,
	gap: 3,
	rings: 2,
};
const WIDE: Omit<Field, "width" | "height"> = {
	radius: 15,
	margin: HIT_RADIUS,
	reach: 44,
	gap: 6,
	rings: 3,
};

const pad = (n: number) => String(n).padStart(2, "0");

type Balloon = {
	pin: Pin;
	g: SVGGElement;
	line: SVGLineElement;
	dot: SVGCircleElement;
	circle: SVGCircleElement;
	hit: SVGCircleElement;
	text: SVGTextElement;
	at: Point | null;
};

const balloonsOf = (host: HTMLElement, pins: ReadonlyArray<Pin>, parts: ReadonlyArray<Part>) =>
	pins.flatMap((pin): Array<Balloon> => {
		const g = host.querySelector<SVGGElement>(`[data-balloon="${pin.item}"]`);
		const line = g?.querySelector("line");
		const [dot, circle, hit] = g?.querySelectorAll("circle") ?? [];
		const text = g?.querySelector("text");
		if (litBy(parts, pin).length === 0 || g === null || !line || !dot || !circle || !hit || !text) {
			return [];
		}
		return [{ pin, g, line, dot, circle, hit, text, at: null }];
	});

const nearestTo = (balloons: ReadonlyArray<Balloon>, layer: Element, e: PointerEvent) => {
	const box = layer.getBoundingClientRect();
	const x = e.clientX - box.left;
	const y = e.clientY - box.top;
	let best: Balloon | undefined;
	let bestD = Number.POSITIVE_INFINITY;
	for (const b of balloons) {
		if (b.at !== null) {
			const d = Math.hypot(b.at[0] - x, b.at[1] - y);
			if (d < bestD) {
				best = b;
				bestD = d;
			}
		}
	}
	return best?.pin.item ?? null;
};

const leave = (e: PointerEvent) => {
	if (e.pointerType === "mouse") {
		spotlight.set(null);
	}
};

const listenNearest = (b: Balloon, balloons: ReadonlyArray<Balloon>, layer: Element) => {
	const point = (e: PointerEvent) => {
		if (e.pointerType === "mouse") {
			spotlight.set(nearestTo(balloons, layer, e));
		}
	};
	const up = (e: PointerEvent) => {
		if (e.pointerType !== "mouse") {
			const item = nearestTo(balloons, layer, e);
			spotlight.set(spotlight.get() === item ? null : item);
		}
	};
	b.g.addEventListener("pointerenter", point);
	b.g.addEventListener("pointermove", point);
	b.g.addEventListener("pointerleave", leave);
	b.g.addEventListener("pointerup", up);
	return () => {
		b.g.removeEventListener("pointerenter", point);
		b.g.removeEventListener("pointermove", point);
		b.g.removeEventListener("pointerleave", leave);
		b.g.removeEventListener("pointerup", up);
	};
};

const SLICE_MS = 12;

const inSlices = async (steps: Iterable<() => void>, live: () => boolean) => {
	let since = performance.now();
	for (const step of steps) {
		if (!live()) {
			return;
		}
		step();
		if (performance.now() - since > SLICE_MS) {
			await new Promise((resume) => {
				setTimeout(resume);
			});
			since = performance.now();
		}
	}
};

const cssColor = (host: HTMLElement, name: string) =>
	getComputedStyle(host).getPropertyValue(name).trim();

export const mountStage = async (
	host: HTMLElement,
	canvas: HTMLCanvasElement,
	spec: EngineSpec,
	pins: ReadonlyArray<Pin>,
	live: () => boolean,
) => {
	const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
	renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
	renderer.shadowMap.enabled = true;
	renderer.setClearColor(new Color(0, 0, 0), 0);

	const theme = paperTheme({
		ink: cssColor(host, "--color-rule"),
		lit: cssColor(host, "--color-dimension"),
		clay: cssColor(host, "--color-clay"),
		clayLight: cssColor(host, "--color-clay-light"),
		clayDeep: cssColor(host, "--color-clay-deep"),
		clayDark: cssColor(host, "--color-clay-dark"),
	});
	const plan = planEngine(spec, theme.surface);
	await inSlices(plan.steps, live);
	const model = plan.finish();
	await inSlices(
		meshesOf(model.root).map((m) => () => theme.outline(m)),
		live,
	);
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
	const explodeBy = (k: (p: Part) => number) => {
		for (const [i, p] of model.parts.entries()) {
			offset.copy(p.explode).multiplyScalar(k(p));
			p.group.position.copy(rest[i] ?? offset).add(offset);
			lift(p, k(p));
		}
	};
	explodeBy(() => 1);
	const spread = new Box3().setFromObject(model.root).getBoundingSphere(new Sphere());
	explodeBy(() => 0);
	const centre = new Vector3();

	model.root.updateMatrixWorld(true);
	const balloons = balloonsOf(host, pins, model.parts);
	const layer = host.querySelector<SVGSVGElement>("[data-balloons]");
	const rule = host.querySelector<HTMLElement>("[data-rule]");
	const readout = host.querySelector<HTMLElement>("[data-readout]");
	const spot = new Vector3();

	const light = (item: number | null) => {
		const pin = pins.find((p) => p.item === item);
		theme.paint(model.root, pin === undefined ? "plain" : "dim");
		for (const m of pin === undefined ? [] : litBy(model.parts, pin)) {
			theme.paint(m, "lit");
		}
		for (const b of balloons) {
			b.g.toggleAttribute("data-lit", b.pin.item === pin?.item);
		}
		if (readout !== null) {
			readout.textContent = pin === undefined ? "" : `${pad(pin.item)}  ${pin.name}`;
		}
	};
	const unsubscribe = spotlight.subscribe(light);
	light(spotlight.get());

	const unlisten = layer === null ? [] : balloons.map((b) => listenNearest(b, balloons, layer));

	let width = 1;
	let height = 1;
	let field: Field = { ...WIDE, width, height };
	const resize = () => {
		width = Math.max(1, canvas.clientWidth);
		height = Math.max(1, canvas.clientHeight);
		field = { ...(width < NARROW_PX ? NARROW : WIDE), width, height };
		for (const b of balloons) {
			b.circle.setAttribute("r", String(field.radius));
		}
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
	let chapter = 0;
	let crankDeg = 0;
	let spin = 0;
	let introStart = -1;
	let last = performance.now();
	let frame = 0;
	let pause: ReturnType<typeof setTimeout> | undefined;
	const gutters = () => width < NARROW_PX;
	const crowded = () => gutters() && height < CROWDED_PX;
	const fitDistance = (radius: number) => {
		const half = Math.tan((FOV * Math.PI) / 360);
		const band = gutters() && !crowded() ? field.margin + field.radius + field.gap : 0;
		const v = Math.atan((half * (height - 2 * band)) / height);
		const h = Math.atan(half * camera.aspect);
		return (radius / Math.sin(Math.min(v, h))) * (camera.aspect < 1 ? FIT_TALL : FIT_WIDE);
	};

	const place = (fade: number) => {
		layer?.style.setProperty("opacity", fade.toFixed(3));
		layer?.style.setProperty("visibility", fade > 0 ? "visible" : "hidden");
		if (fade <= 0) {
			for (const b of balloons) {
				b.at = null;
			}
			return;
		}
		const lit = spotlight.get();
		const shown = crowded() ? balloons.filter((b) => b.pin.item === lit) : balloons;
		const anchors = shown.map((b): Point => {
			anchorOf(model.parts, b.pin, spot).project(camera);
			return [((spot.x + 1) / 2) * width, ((1 - spot.y) / 2) * height];
		});
		const placed = (gutters() && !crowded() ? placeInGutters : placeBalloons)(anchors, field);
		for (const b of balloons) {
			const k = shown.indexOf(b);
			const at = k < 0 ? null : placed[k];
			const [ax, ay] = anchors[k] ?? [0, 0];
			b.g.setAttribute("visibility", at ? "visible" : "hidden");
			b.at = at ?? null;
			if (at) {
				const [bx, by] = at;
				const d = Math.hypot(bx - ax, by - ay) || 1;
				const ex = bx - ((bx - ax) / d) * field.radius;
				const ey = by - ((by - ay) / d) * field.radius;
				b.line.setAttribute("x1", ax.toFixed(1));
				b.line.setAttribute("y1", ay.toFixed(1));
				b.line.setAttribute("x2", ex.toFixed(1));
				b.line.setAttribute("y2", ey.toFixed(1));
				b.dot.setAttribute("cx", ax.toFixed(1));
				b.dot.setAttribute("cy", ay.toFixed(1));
				b.circle.setAttribute("cx", bx.toFixed(1));
				b.circle.setAttribute("cy", by.toFixed(1));
				b.hit.setAttribute("cx", bx.toFixed(1));
				b.hit.setAttribute("cy", by.toFixed(1));
				b.text.setAttribute("x", bx.toFixed(1));
				b.text.setAttribute("y", by.toFixed(1));
			}
		}
	};

	const drawNext = (began: number) => {
		pause = setTimeout(() => {
			pause = setTimeout(
				() => {
					frame = requestAnimationFrame(tick);
				},
				restAfter(performance.now() - began),
			);
		});
	};
	const tick = (now: number) => {
		drawNext(performance.now());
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
		const target = explodeAt(scrollProgress(rect.top, rect.height, innerHeight));
		explode = reduce ? target : damp(explode, target, 6, dt);
		if (!reduce) {
			crankDeg = (crankDeg + CRANK_DEG_PER_S * dt) % 720;
			spin += TURNTABLE_RAD_PER_S * dt;
		}
		model.turn(crankDeg);
		explodeBy((p) => explode + (reduce ? 0 : arrival(intro, ORDER[p.name]) * FLY));
		floor.position.y = floorY - explode * FLOOR_DROP;
		const radius = sphere.radius + (spread.radius - sphere.radius) * explode;
		centre.lerpVectors(sphere.center, spread.center, explode);
		const dist = fitDistance(radius);
		const az = AZIMUTH + yaw + spin;
		camera.position.set(
			centre.x + dist * Math.cos(ELEVATION) * Math.sin(az),
			centre.y + dist * Math.sin(ELEVATION),
			centre.z + dist * Math.cos(ELEVATION) * Math.cos(az),
		);
		camera.lookAt(centre);
		camera.updateMatrixWorld();
		model.root.updateMatrixWorld();
		if (chapterAt(explode) !== chapter) {
			chapter = chapterAt(explode);
			host.dataset.chapter = String(chapter);
		}
		rule?.style.setProperty("transform", `scaleX(${explode.toFixed(4)})`);
		place(balloonsAt(explode));
		renderer.render(scene, camera);
	};
	frame = requestAnimationFrame(tick);

	return () => {
		cancelAnimationFrame(frame);
		clearTimeout(pause);
		unsubscribe();
		spotlight.set(null);
		for (const stopListening of unlisten) {
			stopListening();
		}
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
