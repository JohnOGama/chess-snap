import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The landscape around the puzzle snake, made in code. Each level is its own place: Pawn a spring meadow,
 * Knight an autumn wood, Bishop a desert, Rook a snowfield, Queen a royal garden. Tall things stand
 * outside the rows, low things between them, and nothing covers a tile. Something drifts in the air of
 * each (petals, leaves, sand, snow, sparkles). Dark mode shows the same scene at dusk. Placement is
 * seeded, so a level always looks the same.
 */
export type Level = 'P' | 'N' | 'B' | 'R' | 'Q';

type Spot = { x: number; z: number; s: number; turn: number };
type Part = [geo: THREE.BufferGeometry, colors: string[]];
/** One kind of thing: its parts (shape and colours), share of its layer's spots, and how it stands. */
type Kind = { parts: Part[]; weight?: number; shadow?: boolean; glow?: boolean; size?: (s: number) => number; face?: boolean };
/** Spot makers for one slice of the trail. */
type Gen = {
  /** In a band outside the snake (tall things). */
  sides: (skip: number, from?: number, band?: number) => Spot[];
  /** Anywhere clear of tiles and statues. */
  scatter: (perUnit: number, r: number, wide?: number) => Spot[];
  /** Between the rows, at a fixed small size so nothing hides a tile. */
  small: (perUnit: number, r: number, size: number) => Spot[];
};
type Layer = { spots: (g: Gen) => Spot[]; kinds: Kind[] };

const LAWN: Record<Level, [string, string]> = {
  P: ['#cfe6a6', '#c2de95'],
  N: ['#e6d6a2', '#dccb92'],
  B: ['#f3e1b5', '#eedaa8'],
  R: ['#f1f5f8', '#e6edf2'],
  Q: ['#e4dcf4', '#d9cfee'],
};

/** What floats in the air: colours, sprite size, fall speed (negative rises), sideways drift and sway. */
const AIR: Record<Level, { colors: string[]; size: number; fall: number; drift: number; sway: number; count: number }> = {
  P: { colors: ['#ffffff', '#ffd3df', '#fff1a8'], size: 0.28, fall: 0.22, drift: 0.15, sway: 0.6, count: 90 },
  N: { colors: ['#e8893a', '#d4602f', '#f2b64c'], size: 0.42, fall: 0.5, drift: 0.25, sway: 1, count: 120 },
  B: { colors: ['#e2c58d', '#d9b878'], size: 0.16, fall: 0.04, drift: 1.4, sway: 0.25, count: 160 },
  R: { colors: ['#ffffff'], size: 0.34, fall: 0.7, drift: 0.1, sway: 0.35, count: 320 },
  Q: { colors: ['#ffe07a', '#ffffff', '#f0b8ff'], size: 0.3, fall: -0.22, drift: 0, sway: 0.3, count: 110 },
};

const DUSK = new THREE.Color('#121418');
const dark = () => document.documentElement.dataset.theme === 'dark';

/** Small seeded random numbers (mulberry32). */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const merged = (parts: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  parts.forEach((p) => p.dispose());
  return g;
};
const cone = (r: number, h: number, y: number, seg = 7) => new THREE.ConeGeometry(r, h, seg).translate(0, y, 0);
const rod = (r1: number, r2: number, h: number, y: number, seg = 6) => new THREE.CylinderGeometry(r1, r2, h, seg).translate(0, y, 0);
const ball = (r: number, y: number, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h).translate(0, y, 0);
const dome = (r: number, w = 8) => new THREE.SphereGeometry(r, w, 4, 0, Math.PI * 2, 0, Math.PI / 2);
const wrap = (v: number, lo: number, span: number) => lo + ((((v - lo) % span) + span) % span);

// A pine in three tiers; snow sits on each tier's shoulders, just below the tier above.
const TIERS: [r: number, h: number, y: number][] = [[0.66, 0.9, 0.8], [0.5, 0.8, 1.3], [0.34, 0.65, 1.75]];
const tiers = () => merged(TIERS.map(([r, h, y]) => cone(r, h, y)));
const snowOnTiers = () =>
  merged(
    TIERS.map(([r, h, y], i) => {
      const above = TIERS[i + 1];
      const d1 = above ? y + h / 2 - (above[2] - above[1] / 2) : 0; // depth below the apex the next tier covers
      const d2 = d1 + 0.24;
      return new THREE.CylinderGeometry(((r * d1) / h) * 1.06, ((r * d2) / h) * 1.06, d2 - d1, 7).translate(0, y + h / 2 - (d1 + d2) / 2, 0);
    }),
  );

/** A palm leaning to one side: trunk in segments, drooping fronds, coconuts. */
function palm() {
  const trunk: THREE.BufferGeometry[] = [];
  let x = 0;
  let y = 0;
  let a = 0;
  for (let i = 0; i < 6; i++) {
    const h = 0.3;
    trunk.push(new THREE.CylinderGeometry(0.06 - i * 0.004, 0.075 - i * 0.004, h, 6).rotateZ(-a).translate(x + (Math.sin(a) * h) / 2, y + (Math.cos(a) * h) / 2, 0));
    x += Math.sin(a) * h;
    y += Math.cos(a) * h;
    a += 0.08;
  }
  const fronds = Array.from({ length: 7 }, (_, k) =>
    new THREE.ConeGeometry(0.14, 0.95, 4)
      .rotateZ(-Math.PI / 2)
      .scale(1, 0.3, 1)
      .translate(0.47, 0, 0)
      .rotateZ(-0.45)
      .rotateY((k / 7) * Math.PI * 2 + 0.3)
      .translate(x, y, 0),
  );
  const nuts = [-1, 0, 1].map((k) => ball(0.06, 0).translate(x + k * 0.06, y - 0.07, (k % 2) * 0.05));
  return { trunk: merged(trunk), fronds: merged(fronds), nuts: merged(nuts) };
}

const cactus = () =>
  merged([
    rod(0.15, 0.17, 1.25, 0.625, 8),
    ball(0.15, 1.25, 8, 5),
    new THREE.CylinderGeometry(0.09, 0.09, 0.28, 6).rotateZ(Math.PI / 2).translate(0.26, 0.55, 0),
    new THREE.CylinderGeometry(0.09, 0.09, 0.45, 6).translate(0.38, 0.775, 0),
    ball(0.09, 0).translate(0.38, 1.0, 0),
    new THREE.CylinderGeometry(0.085, 0.085, 0.24, 6).rotateZ(Math.PI / 2).translate(-0.24, 0.8, 0),
    new THREE.CylinderGeometry(0.085, 0.085, 0.35, 6).translate(-0.34, 0.975, 0),
    ball(0.085, 0).translate(-0.34, 1.15, 0),
  ]);

const crystal = () =>
  merged([
    new THREE.OctahedronGeometry(0.16).scale(0.7, 2, 0.7).translate(0, 0.3, 0),
    new THREE.OctahedronGeometry(0.11).scale(0.7, 2, 0.7).rotateZ(0.5).translate(0.11, 0.18, 0.05),
    new THREE.OctahedronGeometry(0.1).scale(0.7, 2, 0.7).rotateZ(-0.6).translate(-0.1, 0.15, -0.04),
  ]);

export function addScenery(
  scene: THREE.Scene,
  o: {
    level: Level;
    /** Half the snake's width: tall things stand outside it. */
    half: number;
    /** First and last row, in world z. */
    from: number;
    to: number;
    /** Spots to keep clear: tiles, statues. */
    avoid: { x: number; z: number; r: number }[];
  },
) {
  const level = 'PNBRQ'.indexOf(o.level);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  /** A colour, darkened at dusk (`k` how much). */
  const tone = (c: string, k = 0.55) => {
    const color = new THREE.Color(c);
    if (dark()) color.lerp(DUSK, k);
    return `#${color.getHexString()}`;
  };

  // Ground: two tones in big squares (a chessboard mown into it), with the level's own marks.
  const lawnCanvas = document.createElement('canvas');
  lawnCanvas.width = lawnCanvas.height = 256;
  const drawLawn = () => {
    const g = lawnCanvas.getContext('2d')!;
    const [a, b] = LAWN[o.level].map((c) => tone(c));
    g.fillStyle = a;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = b;
    g.fillRect(128, 0, 128, 128);
    g.fillRect(0, 128, 128, 128);
    const r = seeded(3);
    const dots = (n: number, color: () => string, size: () => number) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = color();
        g.beginPath();
        g.arc(r() * 256, r() * 256, size(), 0, Math.PI * 2);
        g.fill();
      }
    };
    dots(60, () => (r() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.02)'), () => 10 + r() * 22);
    if (o.level === 'B') {
      // Wind ripples in the sand.
      g.strokeStyle = 'rgba(150,105,45,0.08)';
      g.lineWidth = 2;
      for (let y = 6; y < 256; y += 13) {
        g.beginPath();
        for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin((x / 256) * Math.PI * 4 + y) * 3);
        g.stroke();
      }
    } else if (o.level === 'R') {
      dots(40, () => 'rgba(150,185,215,0.12)', () => 8 + r() * 16); // blue shade in the drifts
      dots(160, () => 'rgba(255,255,255,0.95)', () => 0.6 + r()); // glitter
    } else if (o.level === 'N') {
      dots(170, () => `${tone(AIR.N.colors[Math.floor(r() * 3)])}88`, () => 1.2 + r() * 1.8); // fallen leaves far off
    } else {
      dots(90, () => 'rgba(255,255,255,0.14)', () => 0.8 + r()); // grass light
    }
  };
  drawLawn();
  const lawnTex = keep(new THREE.CanvasTexture(lawnCanvas));
  lawnTex.colorSpace = THREE.SRGBColorSpace;
  lawnTex.wrapS = lawnTex.wrapT = THREE.RepeatWrapping;
  lawnTex.anisotropy = 8;
  const WIDE = 80;
  const length = o.to - o.from + 80;
  lawnTex.repeat.set(WIDE / 6.4, length / 6.4);
  const lawn = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(WIDE, length).rotateX(-Math.PI / 2)),
    keep(new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 1 })),
  );
  lawn.position.set(0, 0, (o.from + o.to) / 2);
  lawn.receiveShadow = true;
  scene.add(lawn);

  // Shapes, made once and shared by every slice. Each level is a list of layers: where its things go,
  // and which kinds share those spots (by weight).
  const BARK = ['#9a6b45'];
  const trunk = () => rod(0.07, 0.11, 0.7, 0.35);
  const crown = () => new THREE.IcosahedronGeometry(0.62, 0).translate(0, 1.15, 0);
  const pine = () => merged([cone(0.62, 1.0, 1.0), cone(0.46, 0.85, 1.55)]);
  const bush = () => new THREE.IcosahedronGeometry(0.36, 0).scale(1, 0.72, 1).translate(0, 0.18, 0);
  const rock = () => new THREE.DodecahedronGeometry(0.3, 0).scale(1, 0.6, 1).translate(0, 0.1, 0);
  const flower = () => ball(0.06, 0.06, 6, 4);
  const one = (spots: Layer['spots'], parts: Part[], kind: Omit<Kind, 'parts'> = {}): Layer => ({ spots, kinds: [{ parts, ...kind }] });
  const layers = ((): Layer[] => {
    switch (o.level) {
      case 'P': {
        // Spring meadow: green and blossoming trees, pines, bushes, flowers everywhere.
        const [t, c] = [trunk(), crown()];
        return [
          { spots: (g) => g.sides(0.25), kinds: [
            { weight: 0.45, parts: [[t, BARK], [c, ['#8cc663', '#74b852', '#a0d176']]] },
            { weight: 0.2, parts: [[t, BARK], [c, ['#f6bfd0', '#f9d3de', '#f2a9c0']]] },
            { weight: 0.35, parts: [[t, BARK], [pine(), ['#5e9f55']]] },
          ] },
          one((g) => g.scatter(1.6, 0.45, 5), [[bush(), ['#8fca69', '#7dbd5a']]]),
          one((g) => g.scatter(0.5, 0.4), [[rock(), ['#cfcbc0']]]),
          one((g) => g.scatter(8, 0.15), [[flower(), ['#ffffff', '#ffd86b', '#ff9fb4']]], { shadow: false }),
        ];
      }
      case 'N': {
        // Autumn wood: orange and red trees, dark pines, mushrooms, pumpkins, leaves on the ground.
        const t = trunk();
        const BROWN = ['#8d5f3d'];
        return [
          { spots: (g) => g.sides(0.15), kinds: [
            { weight: 0.65, parts: [[t, BROWN], [crown(), ['#eba24f', '#de7f3f', '#f2c35e', '#c9553a']]] },
            { weight: 0.35, parts: [[t, BROWN], [pine(), ['#5f8250']]] },
          ] },
          one((g) => g.scatter(1.1, 0.45, 5), [[bush(), ['#e7a957', '#d98d45', '#b8643a']]]),
          one((g) => g.scatter(0.5, 0.4), [[rock(), ['#cfc6b4']]]),
          one((g) => g.scatter(1.2, 0.15), [
            [rod(0.035, 0.045, 0.14, 0.07), ['#f3ecdc']],
            [dome(0.11).scale(1, 0.7, 1).translate(0, 0.13, 0), ['#d94a3a', '#b8743f']],
          ]),
          one((g) => g.scatter(0.35, 0.3), [
            [new THREE.SphereGeometry(0.2, 10, 6).scale(1, 0.72, 1).translate(0, 0.14, 0), ['#e8862e', '#f0a13a']],
            [rod(0.02, 0.03, 0.08, 0.3), ['#6a7d3a']],
          ]),
          one((g) => g.scatter(14, 0.08), [[new THREE.CircleGeometry(0.075, 5).rotateX(-Math.PI / 2).translate(0, 0.012, 0), AIR.N.colors]], { shadow: false }),
        ];
      }
      case 'B': {
        // Desert: leaning palms, saguaros, dunes far off, sandstone, small cacti, dry grass.
        const p = palm();
        const saguaro: Part = [cactus(), ['#6f9e55', '#5f9050']];
        const tuft = merged([-0.35, 0, 0.35].map((t) => new THREE.ConeGeometry(0.035, 0.3, 4).translate(0, 0.15, 0).rotateZ(t)));
        return [
          { spots: (g) => g.sides(0.55), kinds: [
            { weight: 0.45, parts: [[p.trunk, ['#b08850']], [p.fronds, ['#6fae4e', '#5e9c43']], [p.nuts, ['#7a5533']]] },
            { weight: 0.55, parts: [saguaro] },
          ] },
          one((g) => g.sides(0.7, 9, 6), [[dome(1, 12).scale(3.2, 0.55, 2.2), ['#ead3a0', '#e4c990']]], { shadow: false, size: (s) => 1 + s }),
          one((g) => g.scatter(0.9, 0.45), [[rock(), ['#d8b07e', '#cf9f6c']]], { size: (s) => s * 1.4 }),
          one((g) => g.small(0.35, 0.3, 0.45), [saguaro], { face: true }),
          one((g) => g.small(0.6, 0.3, 1.6), [
            [new THREE.SphereGeometry(0.17, 8, 6).scale(1, 0.85, 1).translate(0, 0.14, 0), ['#7aa65c']],
            [ball(0.05, 0.29, 6, 4), ['#ff8fb0', '#ffd36b']],
          ]),
          one((g) => g.scatter(2.5, 0.12), [[tuft, ['#c9b06a', '#b9a05c']]], { shadow: false }),
        ];
      }
      case 'R': {
        // Snowfield: snowy pines and saplings, snowmen, drifts and icy rocks.
        const snowyPine: Part[] = [[rod(0.07, 0.11, 0.5, 0.25), ['#7d5f4b']], [tiers(), ['#4f8273', '#5d8f7f']], [snowOnTiers(), ['#ffffff']]];
        const snowman: Part[] = [
          [merged([ball(0.3, 0.28, 9, 6), ball(0.22, 0.72, 9, 6), ball(0.15, 1.03, 8, 5)]), ['#ffffff']],
          [new THREE.ConeGeometry(0.035, 0.18, 5).rotateX(Math.PI / 2).translate(0, 1.03, 0.22), ['#f08a2c']],
          [merged([rod(0.17, 0.17, 0.02, 1.14, 10), rod(0.11, 0.11, 0.16, 1.22, 10)]), ['#2b2f36']],
          [new THREE.TorusGeometry(0.17, 0.04, 5, 10).rotateX(Math.PI / 2).translate(0, 0.9, 0), ['#d94a3a', '#3f7fd0']],
        ];
        return [
          { spots: (g) => g.sides(0.3), kinds: [{ weight: 0.85, parts: snowyPine }, { weight: 0.15, parts: snowman, face: true }] },
          one((g) => g.small(0.16, 0.35, 0.55), snowman, { face: true }),
          one((g) => g.small(0.45, 0.3, 0.38), snowyPine),
          one((g) => g.scatter(1.2, 0.45), [[new THREE.SphereGeometry(0.45, 7, 5).scale(1, 0.35, 1), ['#ffffff', '#f3f7fa']]]),
          one((g) => g.scatter(0.6, 0.4), [[rock(), ['#c4d3de', '#b5c7d4']]]),
        ];
      }
      case 'Q': {
        // Royal garden: potted topiary (balls and cones), crystals, lavender, flower beds.
        const pot: Part = [rod(0.22, 0.17, 0.28, 0.14, 8), ['#f4f0f8']];
        const topiary: Part[] = [pot, [rod(0.04, 0.05, 0.6, 0.55), ['#7a5a4a']], [merged([ball(0.36, 0.95, 8, 6), ball(0.22, 1.42, 8, 6)]), ['#5e9b70', '#6aa87a']]];
        const gem: Part = [crystal(), ['#b48cf0', '#f0a6d8', '#9fc8f5']];
        const sprig = seeded(11);
        const spikes = merged(
          Array.from({ length: 9 }, () =>
            new THREE.ConeGeometry(0.045, 0.34, 4).translate(0, 0.17, 0).rotateZ((sprig() - 0.5) * 0.6).translate((sprig() - 0.5) * 0.4, 0.12, (sprig() - 0.5) * 0.4),
          ),
        );
        return [
          { spots: (g) => g.sides(0.3), kinds: [
            { weight: 0.4, parts: topiary },
            { weight: 0.4, parts: [pot, [cone(0.34, 1.4, 0.98, 8), ['#4f8c62', '#5e9b70']]] },
            { weight: 0.2, parts: [gem], glow: true, size: (s) => s * 2.2 },
          ] },
          one((g) => g.small(0.4, 0.3, 0.42), topiary),
          one((g) => g.scatter(1.3, 0.4, 5), [[bush().scale(0.75, 0.6, 0.75), ['#7fa36a', '#8bb176']], [spikes, ['#9c7ad8', '#a98be0', '#8a66cc']]]),
          one((g) => g.scatter(0.6, 0.25), [gem], { glow: true }),
          one((g) => g.scatter(6, 0.15), [[flower(), ['#ffffff', '#ffd86b', '#ff9fd0']]], { shadow: false }),
        ];
      }
    }
  })();

  // Built lazily in slices along the trail, as the view comes near: a level opens fast, and three.js
  // skips the slices out of view (each instanced mesh has its own bounding sphere).
  const SLICE = 16;
  const plain = keep(new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }));
  const glowing = keep(new THREE.MeshStandardMaterial({ roughness: 0.3, flatShading: true, emissive: '#6b4fb8', emissiveIntensity: 0.35 }));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const c = new THREE.Color();
  const groups: { mesh: THREE.InstancedMesh; colors: string[] }[] = [];
  const slice = (k: number) => {
    const z0 = k * SLICE;
    const rand = seeded(level * 7919 + k * 104729 + 17);
    const near = o.avoid.filter((a) => a.z > z0 - 3 && a.z < z0 + SLICE + 3);
    const clear = (x: number, z: number, r: number) => near.every((a) => (a.x - x) ** 2 + (a.z - z) ** 2 > (a.r + r) ** 2);
    const g: Gen = {
      sides: (skip, from = 0.7, band = 7) => {
        const out: Spot[] = [];
        for (let z = z0; z < z0 + SLICE; z += 0.9)
          for (const side of [-1, 1]) {
            const x = side * (o.half + from + rand() * band);
            const tz = z + (rand() - 0.5) * 0.8;
            if (rand() < skip || !clear(x, tz, 0.9)) continue;
            out.push({ x, z: tz, s: 0.75 + rand() * 0.7, turn: rand() * Math.PI * 2 });
          }
        return out;
      },
      scatter: (perUnit, r, wide = 6) => {
        const out: Spot[] = [];
        for (let n = 0; n < SLICE * perUnit; n++) {
          const x = (rand() * 2 - 1) * (o.half + wide);
          const z = z0 + rand() * SLICE;
          if (clear(x, z, r)) out.push({ x, z, s: 0.7 + rand() * 0.7, turn: rand() * Math.PI * 2 });
        }
        return out;
      },
      small: (perUnit, r, size) => g.scatter(perUnit, r, 4).map((p) => ({ ...p, s: size * (0.85 + rand() * 0.3) })),
    };
    for (const layer of layers) {
      const spots = layer.spots(g);
      const total = layer.kinds.reduce((a, b) => a + (b.weight ?? 1), 0);
      const byKind = layer.kinds.map(() => [] as Spot[]);
      for (const p of spots) {
        let r = rand() * total;
        let i = 0;
        while (i < layer.kinds.length - 1 && r > (layer.kinds[i].weight ?? 1)) r -= layer.kinds[i++].weight ?? 1;
        byKind[i].push(p);
      }
      layer.kinds.forEach((kind, i) => {
        const list = byKind[i].map((p) => ({ ...p, s: kind.size ? kind.size(p.s) : p.s, turn: kind.face ? (rand() - 0.5) * 0.8 : p.turn }));
        if (!list.length) return;
        for (const [geo, palette] of kind.parts) {
          const mesh = new THREE.InstancedMesh(geo, kind.glow ? glowing : plain, list.length);
          const colors = list.map((p, j) => {
            mesh.setMatrixAt(j, m.compose(new THREE.Vector3(p.x, 0, p.z), q.setFromAxisAngle(up, p.turn), new THREE.Vector3(p.s, p.s, p.s)));
            const hex = palette[Math.floor(rand() * palette.length)];
            mesh.setColorAt(j, c.set(tone(hex)));
            return hex;
          });
          mesh.castShadow = kind.shadow ?? true;
          mesh.receiveShadow = true;
          scene.add(mesh);
          groups.push({ mesh, colors });
        }
      });
    }
  };
  const built = new Set<number>();
  const firstSlice = Math.floor((o.from - 10) / SLICE);
  const lastSlice = Math.floor((o.to + 14) / SLICE);
  /** Builds the slices from a little behind the view to a little past it. */
  const near = (at: number) => {
    for (let k = Math.max(firstSlice, Math.floor((at - 30) / SLICE)); k <= Math.min(lastSlice, Math.floor((at + 22) / SLICE)); k++)
      if (!built.has(k)) {
        built.add(k);
        slice(k);
      }
  };

  // The air: round sprites drifting through a box that follows the view; they belong to the world, so they
  // move past as you scroll, and wrap round when they leave the box.
  const air = AIR[o.level];
  const rand = seeded(level * 31 + 5);
  const W = o.half + 6;
  const H = 7;
  const DEPTH = 26;
  const base = Array.from({ length: air.count }, () => ({
    x: (rand() * 2 - 1) * W,
    y: rand() * H,
    z: o.from + rand() * DEPTH,
    phase: rand() * Math.PI * 2,
    color: air.colors[Math.floor(rand() * air.colors.length)],
  }));
  const dotCanvas = document.createElement('canvas');
  dotCanvas.width = dotCanvas.height = 32;
  const dg = dotCanvas.getContext('2d')!;
  const glow = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.55, 'rgba(255,255,255,0.9)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = glow;
  dg.fillRect(0, 0, 32, 32);
  const airGeo = keep(new THREE.BufferGeometry());
  airGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(air.count * 3), 3));
  airGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(air.count * 3), 3));
  const airMat = keep(
    new THREE.PointsMaterial({ size: air.size, map: keep(new THREE.CanvasTexture(dotCanvas)), vertexColors: true, transparent: true, depthWrite: false }),
  );
  const points = new THREE.Points(airGeo, airMat);
  points.frustumCulled = false;
  scene.add(points);

  const update = (t: number, at: number) => {
    near(at);
    const pos = airGeo.attributes.position as THREE.BufferAttribute;
    base.forEach((p, i) => {
      pos.setXYZ(
        i,
        wrap(p.x + air.drift * t + Math.sin(t * 1.1 + p.phase) * air.sway, -W, 2 * W),
        wrap(p.y - air.fall * t, 0, H),
        wrap(p.z, at - 18, DEPTH),
      );
    });
    pos.needsUpdate = true;
  };

  const recolour = () => {
    drawLawn();
    lawnTex.needsUpdate = true;
    for (const g of groups) {
      g.colors.forEach((hex, i) => g.mesh.setColorAt(i, c.set(tone(hex))));
      if (g.mesh.instanceColor) g.mesh.instanceColor.needsUpdate = true;
    }
    const col = airGeo.attributes.color as THREE.BufferAttribute;
    base.forEach((p, i) => {
      c.set(tone(p.color, 0.25));
      col.setXYZ(i, c.r, c.g, c.b);
    });
    col.needsUpdate = true;
  };
  recolour();

  return {
    recolour,
    /** Moves the air; `t` in seconds, `at` the z the view is centred on. */
    update,
    dispose: () => {
      groups.forEach((g) => g.mesh.dispose());
      new Set(layers.flatMap((l) => l.kinds.flatMap((k) => k.parts.map(([geo]) => geo)))).forEach((geo) => geo.dispose());
      disposables.forEach((d) => d.dispose());
    },
  };
}
