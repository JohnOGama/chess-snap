'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { disposePieces, pieceGeometry, type PieceType } from '../lib/pieces3d';
import type { Puzzle } from '../lib/puzzleLevels';
import { addScenery, type Level } from '../lib/scenery3d';
import TrailLoading from './TrailLoading';

const GAP = 1.7; // distance between tiles along the trail
const ROW = 3.3; // distance between rows; a bend is a half circle of half this radius
const PXU = 40; // pixels of scrolling per world unit down the rows
const TILE = 1.3;
const TILE_H = 0.42;
const GRID = 15; // label atlas: 15 x 15 cells, cell 0 is the check mark
const FOV = 30;
const STATUES: PieceType[] = ['k', 'q', 'r', 'b', 'n', 'p'];

const COLORS = {
  ahead: '#f1d7ae',
  ten: '#e3b676',
  passed: '#43ad62',
  next: '#ffd45a',
};
const THEMES = {
  light: { stone: '#d6d5d1', step: '#c9c8c3' },
  dark: { stone: '#3b3e45', step: '#40434b' },
};
const theme = () => THEMES[document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'];

/**
 * The snake: row 0 runs left to right at the top, bends down at the right edge, row 1 runs back right to
 * left, bends down at the left edge, and so on. `at(s)` is the point `s` along it, with the direction
 * it heads (`turn`, radians, 0 along a row).
 */
function snake(cols: number) {
  const W = (cols - 1) * GAP;
  const R = ROW / 2;
  const P = W + Math.PI * R; // one row and its bend
  const at = (s: number) => {
    const k = Math.floor(s / P);
    const u = s - k * P;
    const dir = k % 2 ? -1 : 1;
    if (u <= W) return { x: dir * (u - W / 2), z: k * ROW, turn: 0 };
    const a = (u - W) / R;
    return { x: dir * (W / 2 + R * Math.sin(a)), z: k * ROW + R - R * Math.cos(a), turn: dir * a };
  };
  /** Middle of the bend after row `k`. */
  const bend = (k: number) => ({ x: (k % 2 ? -1 : 1) * (W / 2), z: k * ROW + R });
  return { at, bend, period: P, half: W / 2 + R };
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function texture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Light wood grain; the tile's own colour tints it. */
function woodTexture() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 28; i++) {
    const y0 = (i / 28) * 256 + Math.sin(i * 7.3) * 4;
    g.strokeStyle = `rgba(110, 70, 30, ${0.06 + ((i * 37) % 10) / 100})`;
    g.lineWidth = 1 + ((i * 13) % 3);
    g.beginPath();
    for (let x = 0; x <= 256; x += 8) g.lineTo(x, y0 + Math.sin(x / 40 + i) * 3);
    g.stroke();
  }
  return texture(c);
}

/** Puzzle numbers 1… in brown, and a white check mark in cell 0, for the tile tops. */
function labelAtlas(count: number) {
  const C = 96;
  const [c, g] = canvas(GRID * C, GRID * C);
  const font = getComputedStyle(document.body).fontFamily;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let n = 1; n <= count && n < GRID * GRID; n++) {
    g.font = `700 ${n > 99 ? 44 : 54}px ${font}`;
    g.fillStyle = '#7a5532';
    g.fillText(String(n), (n % GRID) * C + C / 2, Math.floor(n / GRID) * C + C / 2 + 3);
  }
  g.strokeStyle = '#fff';
  g.lineWidth = 11;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(24, 50);
  g.lineTo(42, 68);
  g.lineTo(73, 30);
  g.stroke();
  return texture(c);
}

/**
 * One renderer for every level. Making a WebGL context, compiling its shaders and losing it again is
 * most of the time a level takes to open, so the context is kept while the trail is shown and freed
 * 20 s after the last one goes. A released context is never drawn on again: the next one gets a new
 * canvas. Null without WebGL.
 */
let shared: { renderer: THREE.WebGLRenderer; users: number; release: number } | null = null;
function takeRenderer(): THREE.WebGLRenderer | null {
  if (!shared) {
    try {
      const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.setClearColor(0x000000, 0);
      shared = { renderer, users: 0, release: 0 };
    } catch {
      return null;
    }
  }
  clearTimeout(shared.release);
  shared.users++;
  return shared.renderer;
}
function giveBackRenderer() {
  if (!shared || --shared.users > 0) return;
  const done = shared;
  done.release = window.setTimeout(() => {
    done.renderer.dispose();
    done.renderer.forceContextLoss();
    disposePieces();
    if (shared === done) shared = null;
  }, 20_000);
}

/** Runs `fn` once the browser has painted the next frame; returns a cancel. */
function afterPaint(fn: () => void) {
  let timer = 0;
  const frame = requestAnimationFrame(() => (timer = window.setTimeout(fn)));
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
}

/**
 * The level as a 3D snake across a stone chessboard: rows of wooden tiles from the top left, left to
 * right, bending down at each edge and coming back, with a small statue inside every bend and a gold
 * king at the end. Scrolling walks down the rows. Passed tiles are green with a check, the next one
 * carries the level's piece. Click a tile to play it. Hidden buttons give keyboards and screen readers
 * the same choice.
 */
export default function PuzzleWorld({
  list,
  solved,
  next,
  piece,
  disabled,
  onPick,
  children,
}: {
  list: Puzzle[];
  solved: string[];
  next: number | null;
  piece: string;
  disabled?: boolean;
  onPick: (index: number) => void;
  /** Shown over the view (e.g. "every puzzle is solved"). */
  children?: React.ReactNode;
}) {
  const world = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const chip = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [height, setHeight] = useState(0);
  const [reach, setReach] = useState(0); // how far down the last tile is, in world units
  const [ready, setReady] = useState(false); // first frame drawn
  const pick = useRef(onPick);
  pick.current = onPick;
  const blocked = useRef(disabled);
  blocked.current = disabled;
  const focus = useRef<number | null>(null); // tile chosen with the keyboard, highlighted like a hover
  const pos = useRef({ x: 0, y: 0 }); // pointer, for the hover chip
  const depth = useRef<number[]>([]); // each tile's distance down the rows, for scrolling to it
  const opened = useRef(false);

  const count = list.length;
  const done = new Set(solved);
  const state = (i: number) => (done.has(list[i].id) ? 'passed' : i === next ? 'next' : 'ahead');

  useEffect(() => {
    // Build once the loading cover has painted: effects started by a click run before the browser
    // paints, and building the scene takes long enough to freeze the click with nothing on screen.
    let stop: (() => void) | undefined;
    const cancel = afterPaint(() => (stop = build()));
    return () => {
      cancel();
      stop?.();
    };

    function build(): (() => void) | undefined {
      const scroller = world.current!.parentElement!;
      const renderer = takeRenderer();
      if (!renderer) return;
      const cv = renderer.domElement;
      view.current!.prepend(cv);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 160);
      const disposables: { dispose(): void }[] = [];
      const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

      scene.add(new THREE.HemisphereLight(0xffffff, 0xa9adb6, 0.95));
      const sun = new THREE.DirectionalLight(0xfff7ec, 2.6);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 });
      sun.shadow.bias = -0.002;
      sun.shadow.normalBias = 0.02;
      scene.add(sun, sun.target);

      // Rows as wide as the screen allows: 7 tiles on a desktop, 4 on a phone (fixed while open).
      const cols = Math.min(7, Math.max(4, Math.round(scroller.clientWidth / 120)));
      const path = snake(cols);
      const spots = list.map((_, i) => path.at(i * GAP));
      const points = spots.map((p) => new THREE.Vector3(p.x, 0, p.z));
      depth.current = spots.map((p) => p.z);
      const last = count ? spots[count - 1].z : 0;
      setReach(last);

      // Tiles: one instanced mesh, tinted per state, turned to follow the bends.
      const wood = keep(woodTexture());
      const tiles = new THREE.InstancedMesh(
        keep(new RoundedBoxGeometry(TILE, TILE_H, TILE, 2, 0.16)),
        keep(new THREE.MeshStandardMaterial({ map: wood, roughness: 0.7 })),
        count,
      );
      tiles.castShadow = true;
      const scales = list.map((_, i) => (state(i) === 'next' ? 1.14 : (i + 1) % 10 === 0 ? 1.2 : 1));
      const tint = (i: number) => {
        const s = state(i);
        return new THREE.Color(s === 'ahead' && (i + 1) % 10 === 0 ? COLORS.ten : COLORS[s]);
      };

      // Labels on top, always upright: numbers, a check when passed, nothing under the piece.
      const atlas = keep(labelAtlas(count));
      const labelGeo = keep(new THREE.PlaneGeometry(TILE * 0.82, TILE * 0.82).rotateX(-Math.PI / 2));
      const cells = new Float32Array(count * 2);
      labelGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
      const labelMat = keep(new THREE.MeshLambertMaterial({ map: atlas, transparent: true, depthWrite: false }));
      labelMat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec2 aCell;')
          .replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = (vMapUv + aCell) / ${GRID}.0;\n#endif`);
      };
      const labels = new THREE.InstancedMesh(labelGeo, labelMat, count);
      list.forEach((_, i) => {
        const n = state(i) === 'passed' ? 0 : i + 1;
        cells[i * 2] = n % GRID;
        cells[i * 2 + 1] = GRID - 1 - Math.floor(n / GRID);
      });

      const m = new THREE.Matrix4();
      const still = new THREE.Quaternion();
      const yAxis = new THREE.Vector3(0, 1, 0);
      const place = (i: number, lifted: boolean) => {
        const p = points[i];
        const s = scales[i];
        const up = lifted ? 0.2 : 0;
        const turn = new THREE.Quaternion().setFromAxisAngle(yAxis, -spots[i].turn);
        tiles.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, (TILE_H * s) / 2 + up, p.z), turn, new THREE.Vector3(s, s, s)));
        const hide = state(i) === 'next' || i + 1 >= GRID * GRID;
        labels.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, TILE_H * s + up + 0.004, p.z), still, new THREE.Vector3(hide ? 0 : s, 1, hide ? 0 : s)));
        const c = tint(i);
        if (lifted) c.offsetHSL(0, 0, 0.06);
        tiles.setColorAt(i, c);
      };
      list.forEach((_, i) => place(i, false));
      tiles.computeBoundingSphere();
      scene.add(tiles, labels);

      // Stepping stones between tiles, following the curve.
      const stones = new THREE.InstancedMesh(
        keep(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14)),
        keep(new THREE.MeshStandardMaterial({ color: theme().step, roughness: 0.9 })),
        Math.max(1, (count - 1) * 2),
      );
      stones.count = Math.max(0, (count - 1) * 2);
      stones.receiveShadow = true;
      for (let i = 0; i < count - 1; i++)
        [1 / 3, 2 / 3].forEach((t, k) => {
          const p = path.at((i + t) * GAP);
          stones.setMatrixAt(i * 2 + k, m.makeTranslation(p.x, 0.025, p.z));
        });
      scene.add(stones);

      // Materials for pieces.
      const ivory = keep(new THREE.MeshStandardMaterial({ color: '#f4f0e8', roughness: 0.42 }));
      const ebony = keep(new THREE.MeshStandardMaterial({ color: '#2b2724', roughness: 0.35 }));
      const gold = keep(new THREE.MeshStandardMaterial({ color: '#e5b02c', roughness: 0.28, metalness: 0.65 }));
      const stoneMat = keep(new THREE.MeshStandardMaterial({ color: theme().stone, roughness: 0.85 }));
      const plinthGeo = keep(new THREE.CylinderGeometry(0.72, 0.8, 0.3, 32));
      const kept: { x: number; z: number; r: number }[] = []; // statue spots, kept clear of scenery
      const statue = (type: PieceType, mat: THREE.Material, x: number, z: number, size: number) => {
        const k = size / 1.8;
        kept.push({ x, z, r: 0.8 * k + 0.1 });
        const plinth = new THREE.Mesh(plinthGeo, stoneMat);
        plinth.position.set(x, 0.15 * k, z);
        plinth.scale.setScalar(k);
        const body = new THREE.Mesh(pieceGeometry(type), mat);
        body.position.set(x, 0.3 * k, z);
        body.scale.setScalar(size);
        plinth.castShadow = plinth.receiveShadow = body.castShadow = true;
        scene.add(plinth, body);
      };

      // A small statue inside every bend the trail reaches; a gold king waits after the last tile.
      const bends = count ? Math.floor(((count - 1) * GAP) / path.period) : 0;
      for (let k = 0; k <= bends; k++) {
        if ((k + 1) * path.period - Math.PI * (ROW / 2) > (count - 1) * GAP) break; // the trail ends before this bend
        const b = path.bend(k);
        statue(STATUES[k % STATUES.length], k % 2 ? ebony : ivory, b.x, b.z, 0.85);
      }
      if (count) {
        const end = path.at((count - 1) * GAP + 2.6);
        statue('k', gold, end.x, end.z, 2.4);
      }

      // The level's piece on the next tile, hopping, with a gold ring under it.
      const levelPiece = new THREE.Mesh(pieceGeometry(piece[1].toLowerCase() as PieceType), ivory);
      levelPiece.castShadow = true;
      const ring = new THREE.Mesh(
        keep(new THREE.RingGeometry(0.55, 0.68, 40).rotateX(-Math.PI / 2)),
        keep(new THREE.MeshBasicMaterial({ color: '#e0a100', transparent: true })),
      );
      if (next !== null) scene.add(levelPiece, ring);

      // The landscape around it, kept clear of tiles and statues.
      const scenery = addScenery(scene, {
        level: piece[1] as Level,
        half: path.half + TILE / 2,
        from: 0,
        to: last,
        avoid: [...points.map((p) => ({ x: p.x, z: p.z, r: 0.95 })), ...kept],
      });

      // Theme switch while open: recolour the ground and stones.
      const recolour = () => {
        scenery.recolour();
        stoneMat.color.set(theme().stone);
        (stones.material as THREE.MeshStandardMaterial).color.set(theme().step);
      };
      const themeWatch = new MutationObserver(recolour);
      themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

      // Size: the view is the scroller's size; the world is as tall as the walk down the rows.
      const resize = () => {
        const w = scroller.clientWidth;
        const h = scroller.clientHeight;
        setHeight(h);
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(1, h);
        camera.updateProjectionMatrix();
      };
      const sizeWatch = new ResizeObserver(resize);
      sizeWatch.observe(scroller);
      resize();

      // Open at the next puzzle's row, gliding in from a little above (the scroll is set once sized, below).
      let at = Math.max(0, (next === null ? 0 : spots[next].z) - 5);

      // Pointer: hover lifts a tile and shows its name; a click plays it.
      const ray = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      let pointer: { x: number; y: number } | null = null;
      let lifted: number | null = null;
      const hit = (): number | null => {
        if (!pointer) return null;
        ndc.set((pointer.x / cv.clientWidth) * 2 - 1, -(pointer.y / cv.clientHeight) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const tile = ray.intersectObject(tiles)[0];
        if (tile?.instanceId !== undefined) return tile.instanceId;
        return next !== null && ray.intersectObject(levelPiece).length ? next : null;
      };
      const onMove = (e: PointerEvent) => {
        const r = cv.getBoundingClientRect();
        pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
        pos.current = pointer;
        if (chip.current) chip.current.style.translate = `${pointer.x}px ${pointer.y}px`;
      };
      const onLeave = () => (pointer = null);

      // Hold the mouse button and drag to move along the trail (touch already scrolls natively).
      let grab: { y: number; top: number; moved: boolean } | null = null;
      let dragged = false;
      const onDown = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        grab = { y: e.clientY, top: scroller.scrollTop, moved: false };
        cv.setPointerCapture(e.pointerId);
      };
      const onDrag = (e: PointerEvent) => {
        if (!grab) return;
        const dy = e.clientY - grab.y;
        if (!grab.moved && Math.abs(dy) < 5) return;
        grab.moved = true;
        cv.classList.add('grabbing');
        scroller.scrollTop = grab.top - dy;
      };
      const onUp = (e: PointerEvent) => {
        if (!grab) return;
        dragged = grab.moved; // the click that follows a drag picks nothing
        grab = null;
        cv.classList.remove('grabbing');
        if (cv.hasPointerCapture(e.pointerId)) cv.releasePointerCapture(e.pointerId);
      };
      cv.addEventListener('pointerdown', onDown);
      cv.addEventListener('pointermove', onDrag);
      cv.addEventListener('pointerup', onUp);
      cv.addEventListener('pointercancel', onUp);

      const onClick = (e: MouseEvent) => {
        if (dragged) return void (dragged = false);
        onMove(e as PointerEvent);
        const i = hit();
        if (i !== null && !blocked.current) pick.current(i);
      };
      cv.addEventListener('pointermove', onMove);
      cv.addEventListener('pointerleave', onLeave);
      cv.addEventListener('click', onClick);

      // Bounds from every tile, before the count below is ever cut: three.js measures only drawn instances.
      tiles.computeBoundingSphere();
      labels.computeBoundingSphere();
      const born = performance.now();
      let frame = 0;
      // Draw only while the trail is on screen (on phones the page can scroll it away).
      let visible = true;
      const seen = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && !frame) draw();
      });
      seen.observe(scroller);
      const draw = () => {
        if (!visible) return void (frame = 0);
        frame = requestAnimationFrame(draw);
        const t = (performance.now() - born) / 1000;
        // Glide towards the scrolled-to row; the whole width of the snake stays in view.
        const goal = scroller.scrollTop / PXU;
        at += (goal - at) * 0.12;
        const tan = Math.tan((FOV / 2) * (Math.PI / 180));
        // Nearer rows look wider; the margin keeps their bends in view too.
        const dist = Math.min(48, Math.max(14, ((path.half + TILE / 2 + 0.8) * 1.2) / (tan * camera.aspect)));
        camera.position.set(0, dist * 0.77, at + dist * 0.64);
        camera.lookAt(0, 0, at + 1);
        sun.position.set(-6, 18, at + 10);
        sun.target.position.set(0, 0, at);
        // Tiles are in trail order: those past the camera are behind it, so draw up to the last one before it.
        let shown = count;
        while (shown > 1 && points[shown - 1].z > camera.position.z) shown--;
        tiles.count = labels.count = shown;

        const over = focus.current ?? hit();
        if (over !== lifted) {
          if (lifted !== null) place(lifted, false);
          if (over !== null) place(over, true);
          lifted = over;
          tiles.instanceMatrix.needsUpdate = labels.instanceMatrix.needsUpdate = true;
          tiles.instanceColor!.needsUpdate = true;
          cv.style.cursor = over !== null && !blocked.current ? 'pointer' : ''; // elsewhere the CSS grab hand
          setHover(over);
        }

        if (next !== null) {
          const p = points[next];
          const top = TILE_H * scales[next] + (lifted === next ? 0.2 : 0);
          const hop = Math.abs(Math.sin(t * 2.4));
          levelPiece.position.set(p.x, top + hop * 0.32, p.z);
          levelPiece.scale.set(1.5, 1.5 * (0.94 + hop * 0.08), 1.5);
          // Face the way the trail heads; the knight keeps its profile to you.
          const heading = spots[next].turn === 0 && Math.floor((next * GAP) / path.period) % 2 ? Math.PI : -spots[next].turn;
          levelPiece.rotation.y = heading + Math.sin(t * 0.8) * (piece[1] === 'N' ? 0.12 : 0.3);
          ring.position.set(p.x, top + 0.006, p.z);
          const pulse = (t * 0.7) % 1;
          ring.scale.setScalar(0.85 + pulse * 0.4);
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - pulse);
        }
        scenery.update(t, at);
        renderer.render(scene, camera);
        if (!drawn) {
          drawn = true;
          setReady(true);
        }
      };
      let drawn = false;
      draw();

      return () => {
        cancelAnimationFrame(frame);
        seen.disconnect();
        sizeWatch.disconnect();
        themeWatch.disconnect();
        cv.removeEventListener('pointermove', onMove);
        cv.removeEventListener('pointerleave', onLeave);
        cv.removeEventListener('click', onClick);
        cv.removeEventListener('pointerdown', onDown);
        cv.removeEventListener('pointermove', onDrag);
        cv.removeEventListener('pointerup', onUp);
        cv.removeEventListener('pointercancel', onUp);
        cv.classList.remove('grabbing');
        cv.style.cursor = '';
        cv.remove();
        // Free this level's GPU memory two paints later: after the cover shows, and after the next level
        // has drawn, so the shaders they share stay compiled.
        afterPaint(() =>
          afterPaint(() => {
            tiles.dispose();
            labels.dispose();
            stones.dispose();
            scenery.dispose();
            disposables.forEach((d) => d.dispose());
            giveBackRenderer();
          }),
        );
      };
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll to the next puzzle's row once the world has its full height.
  useEffect(() => {
    if (!height || opened.current) return;
    opened.current = true;
    world.current!.parentElement!.scrollTop = (next === null ? 0 : (depth.current[next] ?? 0)) * PXU;
  }, [height]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!count) return null;
  const shown = hover !== null ? list[hover] : null;

  return (
    <div ref={world} className="world" style={{ height: height + reach * PXU }}>
      <div ref={view} className="world-view" style={{ height }}>
        {shown && hover !== null && (
          <div
            ref={chip}
            className={`world-chip${focus.current !== null ? ' keyboard' : ''}`}
            style={focus.current !== null ? undefined : { translate: `${pos.current.x}px ${pos.current.y}px` }}
          >
            Puzzle {hover + 1} · {shown.rating}
            {state(hover) === 'passed' ? ' · Passed' : state(hover) === 'next' ? ' · Up next' : ''}
          </div>
        )}
        {children}
        <TrailLoading piece={piece} done={ready} />
      </div>
      {/* Added once the scene is drawn: 200 more buttons would slow the click that opens a level. */}
      {ready && (
        <ol className="sr-only">
          {list.map((p, i) => (
            <li key={p.id}>
              <button
                disabled={disabled}
                onFocus={() => {
                  focus.current = i;
                  world.current?.parentElement?.scrollTo({ top: (depth.current[i] ?? 0) * PXU, behavior: 'smooth' });
                }}
                onBlur={() => (focus.current = null)}
                onClick={() => onPick(i)}
              >
                Puzzle {i + 1}, rated {p.rating}
                {state(i) === 'passed' ? ', passed' : state(i) === 'next' ? ', up next' : ''}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
