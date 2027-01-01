/**
 * Full-world procedural 3D particle target generator for Precision.
 * Palette: Velvet Wine-Plum, Electric Plum-Magenta, Molten Amber-Gold & Champagne Ivory.
 *
 * Scenes:
 *   pos0: Scene 01 — Sculpted ridged-FBM & iso-contour mountain massif
 *   pos1: Scene 02 — Floating 14-document crescent archive & evidence-highlighted hero folio
 *   pos2: Scene 03 — Faceted bipyramid optical prism, inner neural helix & 4-state streams
 *   pos3: Scene 04 — Isometric architectural studio (fanned blueprints, drafting floor, triad)
 *   pos4: Scene 05A — Molten amber/magenta amphitheater waves & luminous orbital sanctuary
 *   pos5: Scene 05B — Expanding horizon rails dissolving into the Precision landing page
 */

export interface ParticleFormations {
  readonly count: number;
  readonly pos0: Float32Array;
  readonly pos1: Float32Array;
  readonly pos2: Float32Array;
  readonly pos3: Float32Array;
  readonly pos4: Float32Array;
  readonly pos5: Float32Array;
  readonly col0: Float32Array;
  readonly col1: Float32Array;
  readonly col2: Float32Array;
  readonly col3: Float32Array;
  readonly col4: Float32Array;
  readonly sizes: Float32Array;
  readonly seeds: Float32Array;
  /** 0.0 = hero/structure, 0.5 = mid-architecture/waves, 1.0 = atmospheric dust envelope. */
  readonly layers: Float32Array;
  /** Packed [size, seed, layer] stride-3 attribute for compact GPU vertex binding. */
  readonly meta: Float32Array;
}

export interface FilamentCurveData {
  readonly positions: Float32Array;
  readonly progress: Float32Array;
  readonly color: readonly [number, number, number];
  readonly group: "terrain0" | "threads1" | "stream3" | "engine3" | "grid4" | "orbit5";
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Vec3 = [number, number, number];
type RGB = readonly [number, number, number];

// Precision Cinematic Palette (Velvet Wine-Plum, Electric Magenta, Molten Amber & Champagne)
const WINE_SHADOW: RGB = [0.4, 0.07, 0.35];
const VIOLET_PLUM: RGB = [0.66, 0.14, 0.58];
const ELECTRIC_MAGENTA: RGB = [0.92, 0.24, 0.78];
const MOLTEN_AMBER: RGB = [1.0, 0.66, 0.26];
const CHAMPAGNE_GOLD: RGB = [1.0, 0.84, 0.48];
const WARM_IVORY: RGB = [1.0, 0.95, 0.84];

// Scene 03 semantic taxonomy stream colors
const CONFIRMED_EMERALD: RGB = [0.28, 0.92, 0.62];
const UNCLEAR_AMBER: RGB = [1.0, 0.74, 0.28];
const MISSING_ROSE: RGB = [0.98, 0.34, 0.5];
const PROPOSED_MAGENTA: RGB = [0.84, 0.42, 0.98];

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return [a[0] + (b[0] - a[0]) * c, a[1] + (b[1] - a[1]) * c, a[2] + (b[2] - a[2]) * c];
}

function setVec(arr: Float32Array, idx: number, x: number, y: number, z: number): void {
  const o = idx * 3;
  arr[o] = x;
  arr[o + 1] = y;
  arr[o + 2] = z;
}

function rotatePoint(p: Vec3, rx: number, ry: number, rz: number): Vec3 {
  let [x, y, z] = p;
  if (rz !== 0) {
    const c = Math.cos(rz);
    const s = Math.sin(rz);
    const nx = x * c - y * s;
    y = x * s + y * c;
    x = nx;
  }
  if (rx !== 0) {
    const c = Math.cos(rx);
    const s = Math.sin(rx);
    const ny = y * c - z * s;
    z = y * s + z * c;
    y = ny;
  }
  if (ry !== 0) {
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const nx = x * c + z * s;
    z = -x * s + z * c;
    x = nx;
  }
  return [x, y, z];
}

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function ridgedFbm(x: number, z: number): number {
  let sum = 0;
  let amp = 0.56;
  let freq = 0.2;
  let weight = 1.0;
  for (let o = 0; o < 5; o++) {
    const n = smoothNoise(x * freq + o * 13.7, z * freq - o * 9.3);
    let signal = 1.0 - Math.abs(n * 2.0 - 1.0);
    signal = signal * signal * weight;
    weight = Math.min(1, Math.max(0.25, signal * 1.45));
    sum += signal * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

function sampleMountainTerrain(x: number, z: number): { y: number; ridge: number } {
  const base = ridgedFbm(x, z);
  const detail = smoothNoise(x * 0.65 + 4.1, z * 0.65 - 2.3) * 0.32;
  const valleyPath = Math.sin(z * 0.22) * 1.95;
  const distFromValley = Math.abs(x - valleyPath);
  const flankRise = Math.min(1.12, Math.pow(distFromValley / 7.6, 1.35)) * 2.18;
  const depthFactor = Math.max(0, (-z + 2.0) / 12.0);
  const farPeakBoost = depthFactor * depthFactor * (1.28 + base * 0.98);
  // Distinct sculpted foreground flanking ridges for strong near-mid-far depth separation
  const fgWave =
    z > 0.6
      ? Math.pow(Math.min(1.0, (z - 0.6) / 3.8), 1.2) *
        (0.55 +
          Math.pow(Math.min(1.2, Math.abs(x) / 5.4), 1.4) * 1.05 -
          Math.exp(-(x * x) / 10) * 0.65)
      : 0;
  const h = -3.48 + base * 2.28 + detail + flankRise + farPeakBoost + fgWave;
  const ridge = Math.max(0, Math.min(1, (base - 0.1) * 1.45 + (fgWave > 0.4 ? 0.14 : 0)));
  return { y: h, ridge };
}

function sampleFinaleLandscape(x: number, z: number): { y: number; ridge: number } {
  const base = ridgedFbm(x * 0.85 + 2.7, z * 0.9 - 1.4);
  const wave = Math.sin(x * 0.38 + z * 0.28) * 0.38 + Math.cos(x * 0.22 - z * 0.35) * 0.32;
  const flank = Math.pow(Math.min(1.38, Math.abs(x) / 6.0), 1.68) * 2.55;
  const backLift = Math.max(0, (-z + 0.5) / 8.5) * 0.95;
  const centerDip = -0.9 * Math.exp(-(x * x) / 34);
  const y = -2.42 + base * 1.42 + wave + flank + backLift + centerDip;
  const ridge = Math.max(0, Math.min(1, base * 0.92 + Math.abs(x) * 0.032));
  return { y, ridge };
}

function sampleSegment(rand: () => number, a: Vec3, b: Vec3, jitter: number): Vec3 {
  const t = rand();
  return [
    a[0] + (b[0] - a[0]) * t + (rand() - 0.5) * jitter,
    a[1] + (b[1] - a[1]) * t + (rand() - 0.5) * jitter,
    a[2] + (b[2] - a[2]) * t + (rand() - 0.5) * jitter,
  ];
}

function samplePolyline(
  rand: () => number,
  pts: readonly Vec3[],
  closed: boolean,
  jitter: number,
): Vec3 {
  const segCount = closed ? pts.length : pts.length - 1;
  const idx = Math.floor(rand() * segCount);
  return sampleSegment(rand, pts[idx]!, pts[(idx + 1) % pts.length]!, jitter);
}

function cubicBezier(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): Vec3 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return [
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
    uuu * p0[2] + 3 * uu * t * p1[2] + 3 * u * tt * p2[2] + ttt * p3[2],
  ];
}

function sampleDocument(
  rand: () => number,
  w: number,
  h: number,
  fold: number,
  checks: number,
  lines: number,
  detail: "hero" | "folio" | "shard" | "wire",
): { pos: Vec3; color: RGB } {
  const hw = w / 2;
  const hh = h / 2;
  const r = rand();
  const outline: readonly Vec3[] = [
    [-hw, -hh, 0],
    [hw, -hh, 0],
    [hw, hh - fold, 0],
    [hw - fold, hh, 0],
    [-hw, hh, 0],
  ];

  const edgeCut = detail === "hero" ? 0.38 : detail === "folio" ? 0.5 : 0.64;
  if (r < edgeCut) {
    const p = samplePolyline(rand, outline, true, 0.018);
    const col =
      detail === "hero"
        ? mixRgb(CHAMPAGNE_GOLD, ELECTRIC_MAGENTA, (p[1] < 0 ? 0.48 : 0.12) + rand() * 0.2)
        : detail === "folio"
          ? mixRgb(MOLTEN_AMBER, ELECTRIC_MAGENTA, 0.32 + rand() * 0.5)
          : detail === "wire"
            ? mixRgb(CHAMPAGNE_GOLD, VIOLET_PLUM, 0.35 + rand() * 0.45)
            : mixRgb(VIOLET_PLUM, ELECTRIC_MAGENTA, rand() * 0.72);
    return { pos: p, color: col };
  }

  if (fold > 0.05 && r < edgeCut + 0.08) {
    const p =
      rand() < 0.5
        ? sampleSegment(rand, [hw - fold, hh, 0.02], [hw - fold, hh - fold, 0.02], 0.012)
        : sampleSegment(rand, [hw - fold, hh - fold, 0.02], [hw, hh - fold, 0.02], 0.012);
    return { pos: p, color: detail === "hero" ? WARM_IVORY : CHAMPAGNE_GOLD };
  }

  if (detail === "wire" && r < 0.86) {
    // Wireframe landscape card: top bar + two inner blocks
    if (rand() < 0.35) {
      return {
        pos: sampleSegment(
          rand,
          [-hw + 0.16, hh - 0.28, 0.02],
          [hw - 0.16, hh - 0.28, 0.02],
          0.012,
        ),
        color: CHAMPAGNE_GOLD,
      };
    }
    const block = samplePanel(rand, w * 0.36, h * 0.38, ELECTRIC_MAGENTA, 0.12);
    const xShift = rand() < 0.5 ? -w * 0.22 : w * 0.22;
    return { pos: [block.pos[0] + xShift, block.pos[1] - 0.1, 0.02], color: block.color };
  }

  if (r < (detail === "hero" ? 0.56 : 0.78)) {
    const x = (rand() - 0.5) * w * 0.94;
    const y = (rand() - 0.5) * h * 0.94;
    if (fold > 0.05 && x + y > hw + hh - fold) {
      return { pos: [-x * 0.75, y * 0.75, (rand() - 0.5) * 0.025], color: WINE_SHADOW };
    }
    return {
      pos: [x, y, (rand() - 0.5) * 0.03],
      color: mixRgb(WINE_SHADOW, ELECTRIC_MAGENTA, rand() * 0.58),
    };
  }

  const rowCount = Math.max(1, checks || lines);
  const rowIdx = Math.floor(rand() * rowCount);
  const yStart = hh - fold * 0.9 - h * 0.16;
  const yStep = (h * 0.62) / Math.max(1, rowCount);
  const cy = yStart - rowIdx * yStep;

  if (checks > 0 && rowIdx < checks && rand() < 0.4) {
    const cx = -hw + w * 0.19;
    const s = Math.min(w, h) * 0.052;
    if (rand() < 0.52) {
      const box: readonly Vec3[] = [
        [cx - s, cy - s, 0.02],
        [cx + s, cy - s, 0.02],
        [cx + s, cy + s, 0.02],
        [cx - s, cy + s, 0.02],
      ];
      return { pos: samplePolyline(rand, box, true, 0.008), color: MOLTEN_AMBER };
    }
    const tick: readonly Vec3[] = [
      [cx - s * 0.55, cy, 0.03],
      [cx - s * 0.1, cy - s * 0.5, 0.03],
      [cx + s * 0.65, cy + s * 0.52, 0.03],
    ];
    return { pos: samplePolyline(rand, tick, false, 0.006), color: WARM_IVORY };
  }

  const lx0 = checks > 0 ? -hw + w * 0.32 : -hw + w * 0.16;
  const lx1 = hw - w * (0.14 + ((rowIdx * 37) % 19) * 0.012);
  const isEvidenceSpan = detail === "hero" && (rowIdx === 0 || rowIdx === 2);
  return {
    pos: sampleSegment(rand, [lx0, cy, 0.02], [lx1, cy, 0.02], 0.014),
    color: isEvidenceSpan ? WARM_IVORY : mixRgb(CHAMPAGNE_GOLD, WARM_IVORY, 0.28),
  };
}

function samplePanel(
  rand: () => number,
  w: number,
  h: number,
  accent: RGB,
  fillRatio = 0.14,
): { pos: Vec3; color: RGB } {
  const hw = w / 2;
  const hh = h / 2;
  if (rand() < 1 - fillRatio) {
    const corners: readonly Vec3[] = [
      [-hw, -hh, 0],
      [hw, -hh, 0],
      [hw, hh, 0],
      [-hw, hh, 0],
    ];
    return {
      pos: samplePolyline(rand, corners, true, 0.018),
      color: mixRgb(accent, CHAMPAGNE_GOLD, rand() * 0.26),
    };
  }
  return {
    pos: [(rand() - 0.5) * w * 0.94, (rand() - 0.5) * h * 0.94, (rand() - 0.5) * 0.025],
    color: mixRgb(accent, WINE_SHADOW, 0.54 + rand() * 0.28),
  };
}

// 14 archival documents spanning near foreground (-0.4) to deep background (-7.0) with varied proportions
const ARCHIVE_FOLIOS: readonly {
  pos: Vec3;
  rot: Vec3;
  w: number;
  h: number;
  checks: number;
  detail: "folio" | "shard" | "wire";
}[] = [
  {
    pos: [-7.2, 2.05, -2.3],
    rot: [0.1, 0.44, -0.18],
    w: 1.85,
    h: 2.35,
    checks: 3,
    detail: "folio",
  },
  {
    pos: [-5.35, -1.55, -0.45],
    rot: [-0.14, 0.34, 0.16],
    w: 1.55,
    h: 1.95,
    checks: 2,
    detail: "folio",
  },
  { pos: [-4.2, 2.7, -4.4], rot: [0.18, 0.25, 0.08], w: 1.3, h: 1.7, checks: 0, detail: "shard" },
  {
    pos: [-3.4, -2.65, -1.5],
    rot: [0.06, 0.48, -0.12],
    w: 2.05,
    h: 1.25,
    checks: 0,
    detail: "wire",
  },
  { pos: [-8.6, -0.4, -5.2], rot: [-0.08, 0.55, 0.2], w: 1.6, h: 2.0, checks: 0, detail: "shard" },
  {
    pos: [0.85, 2.9, -3.4],
    rot: [0.16, -0.22, 0.12],
    w: 1.45,
    h: 1.85,
    checks: 2,
    detail: "folio",
  },
  {
    pos: [1.85, -2.25, -2.1],
    rot: [-0.1, -0.32, -0.16],
    w: 2.0,
    h: 1.25,
    checks: 0,
    detail: "wire",
  },
  { pos: [6.0, 2.6, -5.4], rot: [0.12, -0.44, 0.09], w: 1.65, h: 2.1, checks: 0, detail: "shard" },
  {
    pos: [7.15, -1.35, -2.7],
    rot: [-0.08, -0.48, -0.2],
    w: 1.4,
    h: 1.85,
    checks: 2,
    detail: "folio",
  },
  {
    pos: [8.8, 0.95, -6.8],
    rot: [0.06, -0.52, 0.12],
    w: 1.75,
    h: 2.25,
    checks: 0,
    detail: "shard",
  },
  {
    pos: [-1.4, -3.05, -3.8],
    rot: [0.22, 0.15, -0.06],
    w: 1.9,
    h: 1.15,
    checks: 0,
    detail: "wire",
  },
  { pos: [0.35, 3.6, -6.6], rot: [0.2, -0.12, 0.18], w: 1.5, h: 1.9, checks: 0, detail: "shard" },
  {
    pos: [-5.85, 0.4, -6.2],
    rot: [-0.05, 0.36, -0.24],
    w: 1.9,
    h: 2.4,
    checks: 0,
    detail: "shard",
  },
  {
    pos: [4.65, -3.05, -5.3],
    rot: [0.14, -0.28, 0.11],
    w: 1.65,
    h: 1.2,
    checks: 0,
    detail: "shard",
  },
];

export function buildParticleFormations(count: number): ParticleFormations {
  const rand = mulberry32(20261231);

  const pos0 = new Float32Array(count * 3);
  const pos1 = new Float32Array(count * 3);
  const pos2 = new Float32Array(count * 3);
  const pos3 = new Float32Array(count * 3);
  const pos4 = new Float32Array(count * 3);
  const pos5 = new Float32Array(count * 3);

  const col0 = new Float32Array(count * 3);
  const col1 = new Float32Array(count * 3);
  const col2 = new Float32Array(count * 3);
  const col3 = new Float32Array(count * 3);
  const col4 = new Float32Array(count * 3);

  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const layers = new Float32Array(count);
  const meta = new Float32Array(count * 3);

  // Sculpted 18-facet optical jewel crystal (crown + wider belt + base + dual spires)
  const hexCrown: Vec3[] = [];
  const hexBelt: Vec3[] = [];
  const hexBase: Vec3[] = [];
  const hexPedTop: Vec3[] = [];
  const hexPedBot: Vec3[] = [];
  const apexTop: Vec3 = [0, 2.42, 0];
  const apexBot: Vec3 = [0, -1.68, 0];

  for (let k = 0; k < 6; k++) {
    const aCrown = (k * Math.PI) / 3 + Math.PI / 6;
    const aBelt = (k * Math.PI) / 3;
    hexCrown.push([Math.cos(aCrown) * 1.66, 0.96, Math.sin(aCrown) * 1.38]);
    hexBelt.push([Math.cos(aBelt) * 2.02, 0.22, Math.sin(aBelt) * 1.64]);
    hexBase.push([Math.cos(aCrown) * 1.54, -0.54, Math.sin(aCrown) * 1.28]);
    hexPedTop.push([Math.cos(aCrown) * 1.88, -1.16, Math.sin(aCrown) * 1.48]);
    hexPedBot.push([Math.cos(aCrown) * 2.24, -1.56, Math.sin(aCrown) * 1.72]);
  }

  const streamTargets: readonly { cy: number; col: RGB }[] = [
    { cy: 0.62, col: CONFIRMED_EMERALD },
    { cy: 0.06, col: UNCLEAR_AMBER },
    { cy: -0.46, col: MISSING_ROSE },
    { cy: -1.06, col: PROPOSED_MAGENTA },
  ];

  const sampleCrystalFacet = (vA: Vec3, vB: Vec3, vC: Vec3): { pos: Vec3; nrm: Vec3 } => {
    const u1 = rand();
    const u2 = rand() * (1 - u1);
    const wA = 1 - u1 - u2;
    const pos: Vec3 = [
      vA[0] * wA + vB[0] * u1 + vC[0] * u2,
      vA[1] * wA + vB[1] * u1 + vC[1] * u2,
      vA[2] * wA + vB[2] * u1 + vC[2] * u2,
    ];
    const abx = vB[0] - vA[0];
    const aby = vB[1] - vA[1];
    const abz = vB[2] - vA[2];
    const acx = vC[0] - vA[0];
    const acy = vC[1] - vA[1];
    const acz = vC[2] - vA[2];
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    nx /= nLen;
    ny /= nLen;
    nz /= nLen;
    const cx = (vA[0] + vB[0] + vC[0]) / 3;
    const cy = (vA[1] + vB[1] + vC[1]) / 3 - 0.22;
    const cz = (vA[2] + vB[2] + vC[2]) / 3;
    if (nx * cx + ny * cy + nz * cz < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    return { pos, nrm: [nx, ny, nz] };
  };

  const facetPosBand = (v: Vec3): number => (v[0] * 0.55 - v[1] * 0.42 + 1.4) / 2.8;

  const terrainStrips = 28;

  for (let i = 0; i < count; i++) {
    const s = rand();
    seeds[i] = s;
    const u = i / count;
    const layer = u < 0.52 ? 0.0 : u < 0.82 ? 0.5 : 1.0;
    layers[i] = layer;

    const size =
      layer < 0.25
        ? 0.025 + rand() * 0.026
        : layer < 0.7
          ? 0.021 + rand() * 0.025
          : 0.019 + rand() * 0.022;
    sizes[i] = size;
    meta[i * 3] = size;
    meta[i * 3 + 1] = s;
    meta[i * 3 + 2] = layer;

    // =========================================================
    // SCENE 01 (pos0): SCULPTED TOPOGRAPHIC MASSIF & FOREGROUND SEPARATION
    // =========================================================
    if (layer < 0.82) {
      const isContourRibbon = rand() < 0.46;
      const tx = (rand() - 0.5) * 28;
      const tz = isContourRibbon
        ? -11.2 +
          (Math.floor(rand() * terrainStrips) / (terrainStrips - 1)) * 16.4 +
          (rand() - 0.5) * 0.07
        : -11.4 + Math.pow(rand(), 0.76) * 16.6;
      const { y, ridge } = sampleMountainTerrain(tx, tz);
      const thickness = isContourRibbon ? 0.03 : (1 - ridge * 0.65) * 0.1;
      setVec(pos0, i, tx, y + (rand() - 0.5) * thickness, tz);

      // Strong near-mid-far luminance separation: crisp bright foreground ridges, veiled distant peaks
      const isFg = tz > 0.6;
      const depthFade = isFg
        ? Math.min(1.14, 0.92 + (tz - 0.6) * 0.05)
        : Math.max(0.46, Math.min(0.95, 1 - (-tz - 3.0) / 15.0));
      const ribbonBoost = isContourRibbon ? 1.14 : 0.92;
      let c0: RGB;
      if (ridge > 0.65) {
        c0 = mixRgb(MOLTEN_AMBER, WARM_IVORY, (ridge - 0.65) / 0.35);
      } else if (ridge > 0.32) {
        c0 = mixRgb(ELECTRIC_MAGENTA, MOLTEN_AMBER, (ridge - 0.32) / 0.36);
      } else {
        c0 = mixRgb(WINE_SHADOW, ELECTRIC_MAGENTA, ridge / 0.34);
      }
      setVec(
        col0,
        i,
        c0[0] * depthFade * ribbonBoost,
        c0[1] * depthFade * ribbonBoost,
        c0[2] * depthFade * ribbonBoost,
      );
    } else {
      const ax = (rand() - 0.5) * 26;
      const ay = -0.1 + rand() * 6.4;
      const az = -11.0 + rand() * 14.0;
      setVec(pos0, i, ax, ay, az);
      const ac = mixRgb(ELECTRIC_MAGENTA, CHAMPAGNE_GOLD, rand() * 0.58);
      setVec(col0, i, ac[0] * 0.7, ac[1] * 0.7, ac[2] * 0.7);
    }

    // =========================================================
    // SCENE 02 (pos1): ARCHITECTURAL SOURCE ARCHIVE GALLERY
    // =========================================================
    if (layer < 0.25) {
      const doc = sampleDocument(rand, 2.85, 3.7, 0.58, 3, 4, "hero");
      const p = rotatePoint(doc.pos, 0.1, 0.28, 0.14);
      setVec(pos1, i, p[0] - 1.55, p[1] + 0.08, p[2] + 0.88);
      setVec(col1, i, doc.color[0] * 1.06, doc.color[1] * 1.04, doc.color[2] * 1.04);
    } else if (layer < 0.82) {
      const folio = ARCHIVE_FOLIOS[Math.floor(rand() * ARCHIVE_FOLIOS.length)]!;
      const doc = sampleDocument(
        rand,
        folio.w,
        folio.h,
        folio.detail === "folio" ? 0.24 : 0.0,
        folio.checks,
        3,
        folio.detail,
      );
      const p = rotatePoint(doc.pos, folio.rot[0], folio.rot[1], folio.rot[2]);
      const depthGain = Math.max(0.4, Math.min(1.16, 1.08 - -folio.pos[2] / 9.2));
      setVec(pos1, i, p[0] + folio.pos[0], p[1] + folio.pos[1], p[2] + folio.pos[2]);
      setVec(
        col1,
        i,
        doc.color[0] * depthGain,
        doc.color[1] * depthGain * 0.96,
        doc.color[2] * depthGain * 1.05,
      );
    } else {
      const folio = ARCHIVE_FOLIOS[Math.floor(rand() * ARCHIVE_FOLIOS.length)]!;
      const t = rand();
      const ctrl: Vec3 = [
        folio.pos[0] * 0.45,
        folio.pos[1] * 0.65 + (rand() - 0.5) * 1.2,
        folio.pos[2] * 0.5 + 0.8,
      ];
      const p = cubicBezier(folio.pos, ctrl, [-1.35, 0.0, 0.45], [-1.55, 0.08, 0.88], t);
      setVec(
        pos1,
        i,
        p[0] + (rand() - 0.5) * 0.16,
        p[1] + (rand() - 0.5) * 0.16,
        p[2] + (rand() - 0.5) * 0.16,
      );
      const tc = mixRgb(ELECTRIC_MAGENTA, CHAMPAGNE_GOLD, t);
      setVec(col1, i, tc[0] * 0.86, tc[1] * 0.86, tc[2] * 0.86);
    }

    // =========================================================
    // SCENE 03 (pos2): SCULPTED 18-FACET OPTICAL CRYSTAL & TAXONOMY
    // =========================================================
    {
      const r3 = rand();
      if (layer < 0.25) {
        if (r3 < 0.56) {
          const sub = rand();
          let p: Vec3;
          let c: RGB;
          let isFacetGlass = false;
          let facetNrm: Vec3 | null = null;
          let facetSector = 0;
          let facetU1 = 0;
          const k = Math.floor(rand() * 6);
          const nextK = (k + 1) % 6;
          if (sub < 0.06) {
            p = samplePolyline(rand, hexCrown, true, 0.011);
            c = mixRgb(CHAMPAGNE_GOLD, WARM_IVORY, 0.42 + rand() * 0.42);
          } else if (sub < 0.12) {
            p = samplePolyline(rand, hexBelt, true, 0.012);
            c = mixRgb(MOLTEN_AMBER, CHAMPAGNE_GOLD, rand() * 0.55);
          } else if (sub < 0.17) {
            p = samplePolyline(rand, hexBase, true, 0.011);
            c = mixRgb(VIOLET_PLUM, ELECTRIC_MAGENTA, 0.3 + rand() * 0.45);
          } else if (sub < 0.26) {
            // Crisp diagonal bevel highlights linking crown -> belt -> base
            const isUpper = rand() < 0.58;
            const bIdx = rand() < 0.5 ? k : nextK;
            p = sampleSegment(rand, isUpper ? hexCrown[k]! : hexBase[k]!, hexBelt[bIdx]!, 0.01);
            c = isUpper
              ? mixRgb(WARM_IVORY, CHAMPAGNE_GOLD, rand() * 0.45)
              : mixRgb(ELECTRIC_MAGENTA, MOLTEN_AMBER, rand() * 0.38);
          } else if (sub < 0.34) {
            // Upper & lower spire bevel ribs
            const isTop = rand() < 0.62;
            p = sampleSegment(
              rand,
              isTop ? hexCrown[k]! : hexBase[k]!,
              isTop ? apexTop : apexBot,
              0.01,
            );
            c = isTop
              ? mixRgb(CHAMPAGNE_GOLD, WARM_IVORY, 0.4 + rand() * 0.45)
              : mixRgb(VIOLET_PLUM, ELECTRIC_MAGENTA, rand() * 0.7);
          } else if (sub < 0.93) {
            // Dimensional 18-facet translucent crystal body: bias density toward front-facing facets
            // so illuminated front facets read as sculpted solid planes and rear facets stay deep
            isFacetGlass = true;
            let bestPos: Vec3 = [0, 0, 0];
            let bestNrm: Vec3 = [0, 0, 1];
            let bestSector = k;
            const tries = 3;
            for (let attempt = 0; attempt < tries; attempt++) {
              const sk = attempt === 0 ? k : Math.floor(rand() * 6);
              const sNext = (sk + 1) % 6;
              const band = rand();
              let vA: Vec3;
              let vB: Vec3;
              let vC: Vec3;
              if (band < 0.25) {
                vA = apexTop;
                vB = hexCrown[sNext]!;
                vC = hexCrown[sk]!;
              } else if (band < 0.5) {
                vA = hexCrown[sk]!;
                vB = hexBelt[sNext]!;
                vC = hexBelt[sk]!;
              } else if (band < 0.68) {
                vA = hexBelt[sNext]!;
                vB = hexCrown[sk]!;
                vC = hexCrown[sNext]!;
              } else if (band < 0.84) {
                vA = hexBase[sk]!;
                vB = hexBelt[sk]!;
                vC = hexBelt[sNext]!;
              } else if (band < 0.93) {
                vA = hexBelt[sNext]!;
                vB = hexBase[sNext]!;
                vC = hexBase[sk]!;
              } else {
                vA = apexBot;
                vB = hexBase[sk]!;
                vC = hexBase[sNext]!;
              }
              const sampled = sampleCrystalFacet(vA, vB, vC);
              bestPos = sampled.pos;
              bestNrm = sampled.nrm;
              bestSector = sk;
              if (bestNrm[2] > 0.12) break;
            }
            p = bestPos;
            facetNrm = bestNrm;
            facetSector = bestSector;
            facetU1 = Math.max(0, Math.min(1, (bestPos[1] + 1.6) / 4.0));
            c = mixRgb(WINE_SHADOW, ELECTRIC_MAGENTA, 0.28 + bestNrm[2] * 0.26);
          } else {
            p =
              rand() < 0.5
                ? samplePolyline(rand, hexPedTop, true, 0.013)
                : samplePolyline(rand, hexPedBot, true, 0.013);
            c = mixRgb(VIOLET_PLUM, MOLTEN_AMBER, rand() * 0.42);
          }

          let facetShade: number;
          if (isFacetGlass && facetNrm) {
            const frontFacing = Math.max(0, facetNrm[2]);
            // Directional upper-front-left key light + crisp lower-right magenta rim + diagonal specular reflection
            const nDotL1 = Math.max(
              0,
              facetNrm[0] * -0.58 + facetNrm[1] * 0.58 + facetNrm[2] * 0.57,
            );
            const nDotL2 = Math.max(
              0,
              facetNrm[0] * 0.72 + facetNrm[1] * -0.34 + facetNrm[2] * 0.6,
            );
            const spec1 = Math.pow(
              Math.max(0, facetNrm[0] * -0.32 + facetNrm[1] * 0.36 + facetNrm[2] * 0.875),
              12,
            );
            // Subtle bevel reflection streak running across upper-left front facets
            const diagBand = Math.exp(-Math.pow((facetPosBand(p) - 0.32) * 3.4, 2));
            const bevelSheen =
              spec1 * 0.75 + (facetSector === 2 || facetSector === 3 ? diagBand * 0.26 : 0);

            c = mixRgb(c, VIOLET_PLUM, frontFacing * 0.35);
            c = mixRgb(c, CHAMPAGNE_GOLD, Math.min(1, nDotL1 * 0.62 + bevelSheen * 0.7));
            if (bevelSheen > 0.38) {
              c = mixRgb(c, WARM_IVORY, Math.min(0.85, (bevelSheen - 0.38) * 1.15));
            }
            // Gently clear the central refraction window over the inner helix so internal strands pop
            const rCoreCyl = Math.hypot(p[0], p[1] - 0.12);
            const centerWindow = p[2] > 0.35 && rCoreCyl < 0.82 ? 0.36 : 1.0;
            const rearAtten = facetNrm[2] < 0.08 ? 0.14 : 1.0;
            const basePlane =
              0.08 +
              frontFacing * 0.18 +
              nDotL1 * 0.5 +
              nDotL2 * 0.22 +
              bevelSheen * 0.55 +
              facetU1 * 0.06;
            facetShade = basePlane * centerWindow * rearAtten;
          } else {
            // Crisp lighting separation on bevel lines: illuminated front-upper crest vs dark rear ribs
            const keyDot = Math.max(
              -1,
              Math.min(1, (-p[0] * 0.52 + p[1] * 0.56 + p[2] * 0.64) / 2.45),
            );
            const rearWire = p[2] < -0.15 ? 0.52 : 1.0;
            const beltCalm = Math.abs(p[1] - 0.22) < 0.09 ? 0.76 : 1.0;
            facetShade = (0.2 + Math.pow((keyDot + 1) * 0.5, 1.55) * 0.92) * rearWire * beltCalm;
          }
          setVec(pos2, i, p[0], p[1] + 0.02, p[2]);
          setVec(col2, i, c[0] * facetShade, c[1] * facetShade, c[2] * facetShade);
        } else if (r3 < 0.88) {
          // Restrained jewel core + crisp contrasting double helix (reduced white glare for clarity)
          if (rand() < 0.14) {
            const theta = rand() * Math.PI * 2;
            const phi = Math.acos(2 * rand() - 1);
            const isInnerCore = rand() < 0.56;
            const coreR = isInnerCore ? Math.pow(rand(), 0.72) * 0.11 : 0.11 + rand() * 0.16;
            setVec(
              pos2,
              i,
              Math.sin(phi) * Math.cos(theta) * coreR,
              0.12 + Math.cos(phi) * coreR,
              Math.sin(phi) * Math.sin(theta) * coreR,
            );
            const cc = isInnerCore
              ? mixRgb(CHAMPAGNE_GOLD, WARM_IVORY, 0.45)
              : mixRgb(MOLTEN_AMBER, ELECTRIC_MAGENTA, rand() * 0.35);
            const boost = isInnerCore ? 0.88 : 0.52;
            setVec(col2, i, cc[0] * boost, cc[1] * boost, cc[2] * boost);
          } else {
            const isPrimaryStrand = rand() < 0.5;
            const strand = isPrimaryStrand ? 0 : Math.PI;
            const hNorm = rand();
            const ang = hNorm * Math.PI * 5.0 + strand;
            const radius = 0.36 + Math.sin(hNorm * Math.PI) * 0.42;
            const y = -0.58 + hNorm * 1.46;
            const isRung = rand() < 0.2;
            const x = isRung ? (rand() - 0.5) * radius * 1.68 : Math.cos(ang) * radius;
            const z = isRung ? (rand() - 0.5) * radius * 1.68 : Math.sin(ang) * radius;
            const helixFront = 0.46 + Math.max(0, z / Math.max(0.2, radius) + 0.45) * 0.48;
            const c = isPrimaryStrand
              ? mixRgb(CHAMPAGNE_GOLD, WARM_IVORY, 0.42 + rand() * 0.48)
              : mixRgb(ELECTRIC_MAGENTA, MOLTEN_AMBER, 0.36 + rand() * 0.54);
            setVec(pos2, i, x, y, z);
            setVec(col2, i, c[0] * helixFront, c[1] * helixFront, c[2] * helixFront);
          }
        } else {
          if (rand() < 0.36) {
            const doc = sampleDocument(rand, 2.25, 2.4, 0.38, 0, 4, "hero");
            const p = rotatePoint(doc.pos, 0.05, 0.36, -0.04);
            setVec(pos2, i, p[0] - 4.18, p[1] - 0.02, p[2] + 0.12);
            setVec(col2, i, doc.color[0] * 0.5, doc.color[1] * 0.48, doc.color[2] * 0.54);
          } else {
            const stIdx = Math.floor(rand() * 4);
            const st = streamTargets[stIdx]!;
            const ang = rand() * Math.PI * 2;
            const ringR = stIdx === 0 ? 0.135 : stIdx === 3 ? 0.095 : 0.115;
            const boost = stIdx === 0 ? 1.18 : stIdx === 3 ? 0.88 : 1.02;
            setVec(
              pos2,
              i,
              2.78 + Math.cos(ang) * ringR,
              st.cy + Math.sin(ang) * ringR,
              (rand() - 0.5) * 0.04,
            );
            setVec(col2, i, st.col[0] * boost, st.col[1] * boost, st.col[2] * boost);
          }
        }
      } else if (layer < 0.82) {
        if (r3 < 0.46) {
          if (rand() < 0.32) {
            // Smooth laminar intake streams curving from the verbatim request into the crystal
            const t = rand();
            const laneIdx = Math.floor(rand() * 3) - 1;
            const startY = 0.08 + laneIdx * 0.28;
            const p = cubicBezier(
              [-2.82, startY, 0.18],
              [-2.44, startY * 0.72 + 0.04, 0.26],
              [-2.14, 0.08 + laneIdx * 0.07, 0.14],
              [-1.84, 0.08 + laneIdx * 0.03, 0.04],
              t,
            );
            setVec(
              pos2,
              i,
              p[0] + (rand() - 0.5) * 0.02,
              p[1] + (rand() - 0.5) * 0.02,
              p[2] + (rand() - 0.5) * 0.02,
            );
            const c = mixRgb(CHAMPAGNE_GOLD, ELECTRIC_MAGENTA, (1 - t) * 0.45);
            setVec(col2, i, c[0] * 0.92, c[1] * 0.92, c[2] * 0.92);
          } else {
            const stIdx = Math.floor(rand() * 4);
            const st = streamTargets[stIdx]!;
            const t = rand();
            const startY = 0.24 - stIdx * 0.11;
            const p = cubicBezier(
              [1.78, startY, 0.12],
              [2.16, startY * 0.7 + st.cy * 0.3, 0.18],
              [2.44, st.cy, 0.1],
              [2.74, st.cy, 0.0],
              t,
            );
            setVec(
              pos2,
              i,
              p[0] + (rand() - 0.5) * 0.015,
              p[1] + (rand() - 0.5) * 0.015,
              p[2] + (rand() - 0.5) * 0.015,
            );
            const c = mixRgb(CHAMPAGNE_GOLD, st.col, 0.2 + t * 0.8);
            setVec(col2, i, c[0], c[1], c[2]);
          }
        } else {
          // Restrained atmospheric observatory dome framing the crystal without competing
          const isMeridian = rand() < 0.52;
          const ringIdx = Math.floor(rand() * 8);
          const a = rand() * Math.PI * 2;
          const rad = 6.55 + (ringIdx % 2) * 1.15;
          let p: Vec3;
          if (isMeridian) {
            const yaw = (ringIdx / 8) * Math.PI;
            p = rotatePoint([Math.cos(a) * rad * 1.18, Math.sin(a) * rad * 0.72, 0], 0, yaw, 0);
          } else {
            const lat = ((ringIdx + 1) / 9 - 0.5) * Math.PI * 0.8;
            p = [
              Math.cos(a) * Math.cos(lat) * rad * 1.32,
              Math.sin(lat) * rad * 0.68,
              Math.sin(a) * Math.cos(lat) * rad * 0.82,
            ];
          }
          setVec(pos2, i, p[0], p[1] - 0.1, p[2] - 1.75);
          const c = mixRgb(VIOLET_PLUM, ELECTRIC_MAGENTA, rand() * 0.42);
          setVec(col2, i, c[0] * 0.34, c[1] * 0.32, c[2] * 0.38);
        }
      } else {
        const a = rand() * Math.PI * 2;
        const rOuter = 6.8 + rand() * 4.8;
        setVec(
          pos2,
          i,
          Math.cos(a) * rOuter * 1.25,
          (rand() - 0.5) * 7.2,
          Math.sin(a) * rOuter * 0.68 - 1.9,
        );
        const c = mixRgb(VIOLET_PLUM, ELECTRIC_MAGENTA, rand() * 0.5);
        setVec(col2, i, c[0] * 0.46, c[1] * 0.46, c[2] * 0.46);
      }
    }

    // =========================================================
    // SCENE 04 (pos3): ISOMETRIC ARCHITECTURAL DRAFTING STUDIO
    // =========================================================
    {
      if (layer < 0.25) {
        // Dominant central-right 5-sheet blueprint stack
        const stackLayer = Math.floor(rand() * 5);
        const isFront = stackLayer === 4;
        const doc = sampleDocument(
          rand,
          3.2,
          3.95,
          0.5,
          isFront ? 5 : 0,
          isFront ? 5 : 3,
          isFront ? "hero" : "folio",
        );
        const offsetAngle = (4 - stackLayer) * 0.13;
        const p = rotatePoint(doc.pos, 0.08, -0.22 + (4 - stackLayer) * 0.07, offsetAngle);
        setVec(
          pos3,
          i,
          p[0] + 0.18 - (4 - stackLayer) * 0.26,
          p[1] + 0.14 - (4 - stackLayer) * 0.08,
          p[2] + 0.64 - (4 - stackLayer) * 0.28,
        );
        const c = isFront
          ? mixRgb(CHAMPAGNE_GOLD, WARM_IVORY, 0.38)
          : mixRgb(VIOLET_PLUM, ELECTRIC_MAGENTA, (4 - stackLayer) / 4);
        setVec(col3, i, c[0] * 1.08, c[1] * 1.06, c[2] * 1.06);
      } else if (layer < 0.82) {
        const sub = rand();
        if (sub < 0.44) {
          // Perspective drafting floor plane (clear left zone for copy & index)
          const lineIdx = Math.floor(rand() * 16);
          const isX = rand() < 0.5;
          const gx = isX ? (rand() - 0.5) * 23 : -11.0 + (lineIdx / 15) * 22;
          const gz = isX ? -7.2 + (lineIdx / 15) * 11.8 : -7.2 + rand() * 11.8;
          const rp = rotatePoint([gx, -2.42, gz], 0.06, -0.18, 0.0);
          setVec(pos3, i, rp[0], rp[1], rp[2]);
          const c = mixRgb(VIOLET_PLUM, MOLTEN_AMBER, rand() < 0.32 ? 0.72 : 0.24);
          setVec(col3, i, c[0] * 0.82, c[1] * 0.74, c[2] * 0.84);
        } else if (sub < 0.64) {
          // Right top: connected system hierarchy org-tree (supporting element)
          const m = rand();
          let p: Vec3;
          if (m < 0.32) {
            p = samplePanel(rand, 1.62, 1.15, ELECTRIC_MAGENTA, 0.08).pos;
          } else if (m < 0.56) {
            p = sampleSegment(rand, [0, 0.3, 0.02], [-0.44, -0.22, 0.02], 0.014);
          } else if (m < 0.8) {
            p = sampleSegment(rand, [0, 0.3, 0.02], [0.44, -0.22, 0.02], 0.014);
          } else {
            const bx = rand() < 0.33 ? 0 : rand() < 0.5 ? -0.44 : 0.44;
            const by = bx === 0 ? 0.3 : -0.24;
            p = samplePanel(rand, 0.36, 0.22, CHAMPAGNE_GOLD, 0.2).pos;
            p = [p[0] + bx, p[1] + by, p[2] + 0.03];
          }
          const rp = rotatePoint(p, 0.06, -0.26, 0.03);
          setVec(pos3, i, rp[0] + 3.85, rp[1] + 1.48, rp[2] - 0.55);
          setVec(col3, i, MOLTEN_AMBER[0] * 0.84, MOLTEN_AMBER[1] * 0.84, MOLTEN_AMBER[2] * 0.84);
        } else if (sub < 0.84) {
          // Far right: crisp "</>" UI wireframe component card
          const m = rand();
          let p: Vec3;
          let col: RGB;
          if (m < 0.52) {
            const panel = samplePanel(rand, 1.76, 1.18, MOLTEN_AMBER, 0.08);
            p = panel.pos;
            col = panel.color;
          } else if (m < 0.68) {
            p =
              rand() < 0.5
                ? sampleSegment(rand, [-0.32, 0.16, 0.04], [-0.5, 0, 0.04], 0.01)
                : sampleSegment(rand, [-0.5, 0, 0.04], [-0.32, -0.16, 0.04], 0.01);
            col = WARM_IVORY;
          } else if (m < 0.84) {
            p = sampleSegment(rand, [0.06, 0.2, 0.04], [-0.08, -0.2, 0.04], 0.01);
            col = CHAMPAGNE_GOLD;
          } else {
            p =
              rand() < 0.5
                ? sampleSegment(rand, [0.3, 0.16, 0.04], [0.48, 0, 0.04], 0.01)
                : sampleSegment(rand, [0.48, 0, 0.04], [0.3, -0.16, 0.04], 0.01);
            col = WARM_IVORY;
          }
          const rp = rotatePoint(p, 0.08, -0.32, -0.04);
          setVec(pos3, i, rp[0] + 5.25, rp[1] + 0.08, rp[2] - 0.72);
          setVec(col3, i, col[0] * 0.86, col[1] * 0.86, col[2] * 0.86);
        } else {
          // Lower right: 3-tier schema database cylinder
          const ang = rand() * Math.PI * 2;
          const tier = Math.floor(rand() * 3);
          const y = -0.36 + tier * 0.28;
          const py = rand() < 0.78 ? y : -0.36 + rand() * 0.56;
          const rp = rotatePoint([Math.cos(ang) * 0.5, py, Math.sin(ang) * 0.26], 0.14, -0.2, 0);
          setVec(pos3, i, rp[0] + 3.65, rp[1] - 1.18, rp[2] - 0.5);
          const c = mixRgb(CHAMPAGNE_GOLD, ELECTRIC_MAGENTA, tier * 0.32);
          setVec(col3, i, c[0] * 0.84, c[1] * 0.84, c[2] * 0.84);
        }
      } else {
        const gx = (rand() - 0.5) * 18;
        const gy = (rand() - 0.5) * 7.6;
        const gz = -4.2 + rand() * 4.5;
        setVec(pos3, i, gx, gy, gz);
        const c = mixRgb(VIOLET_PLUM, MOLTEN_AMBER, rand() * 0.42);
        setVec(col3, i, c[0] * 0.56, c[1] * 0.56, c[2] * 0.56);
      }
    }

    // =========================================================
    // SCENE 05A (pos4): MOLTEN FINALE AMPHITHEATER & SANCTUARY HALO
    // =========================================================
    {
      if (layer < 0.25) {
        if (rand() < 0.55) {
          const ang = rand() * Math.PI * 2;
          const rX = 3.1 + (rand() - 0.5) * 0.26;
          const rZ = 1.35 + (rand() - 0.5) * 0.14;
          const rp = rotatePoint(
            [Math.cos(ang) * rX, Math.sin(ang) * 0.62, Math.sin(ang) * rZ],
            0.24,
            0.0,
            -0.18,
          );
          setVec(pos4, i, rp[0], rp[1] + 1.48, rp[2] - 0.25);
          const c = mixRgb(MOLTEN_AMBER, ELECTRIC_MAGENTA, (Math.cos(ang) + 1) * 0.36);
          setVec(col4, i, c[0] * 0.64, c[1] * 0.58, c[2] * 0.66);
        } else {
          const ang = rand() * Math.PI * 2;
          const rad = 0.55 + Math.pow(rand(), 0.7) * 2.1;
          setVec(
            pos4,
            i,
            Math.cos(ang) * rad * 1.28,
            1.42 + Math.sin(ang) * rad * 0.74,
            -0.45 + (rand() - 0.5) * 0.6,
          );
          const c = mixRgb(MOLTEN_AMBER, ELECTRIC_MAGENTA, rand() * 0.62);
          setVec(col4, i, c[0] * 0.58, c[1] * 0.54, c[2] * 0.62);
        }
      } else if (layer < 0.82) {
        const fx = (rand() - 0.5) * 26;
        const fz = -7.5 + Math.pow(rand(), 0.72) * 13.5;
        const { y, ridge } = sampleFinaleLandscape(fx, fz);
        const thickness = (1 - ridge * 0.6) * 0.1;
        setVec(pos4, i, fx, y + (rand() - 0.5) * thickness, fz);

        let c4: RGB;
        if (ridge > 0.66) {
          c4 = mixRgb(MOLTEN_AMBER, WARM_IVORY, (ridge - 0.66) / 0.34);
        } else if (ridge > 0.3) {
          c4 = mixRgb(ELECTRIC_MAGENTA, MOLTEN_AMBER, (ridge - 0.3) / 0.4);
        } else {
          c4 = mixRgb(WINE_SHADOW, ELECTRIC_MAGENTA, ridge / 0.34);
        }
        setVec(col4, i, c4[0], c4[1], c4[2]);
      } else {
        const sx = (rand() - 0.5) * 24;
        const sy = -0.8 + rand() * 7.0;
        const sz = -8.5 + rand() * 11.5;
        setVec(pos4, i, sx, sy, sz);
        const sc = mixRgb(ELECTRIC_MAGENTA, CHAMPAGNE_GOLD, rand() * 0.68);
        setVec(col4, i, sc[0] * 0.82, sc[1] * 0.82, sc[2] * 0.82);
      }
    }

    // =========================================================
    // SCENE 05B (pos5): LOWER HORIZON WAVES MATCHING LANDING CANVAS
    // =========================================================
    if (layer < 0.72) {
      const u = rand();
      const row = Math.floor(rand() * 7) / 6;
      const wx = (u - 0.5) * 22.0;
      const wy =
        -3.15 +
        row * 1.45 +
        Math.sin(u * Math.PI * 2.8 + row * 1.9) * 0.45 +
        Math.cos(u * Math.PI * 4.9 - row * 1.6) * 0.18;
      const wz = -2.2 + row * 3.0;
      setVec(pos5, i, wx, wy, wz);
    } else {
      setVec(pos5, i, (rand() - 0.5) * 22.0, (rand() - 0.5) * 11.0, -6.5 + rand() * 8.0);
    }
  }

  return {
    count,
    pos0,
    pos1,
    pos2,
    pos3,
    pos4,
    pos5,
    col0,
    col1,
    col2,
    col3,
    col4,
    sizes,
    seeds,
    layers,
    meta,
  };
}

function sampleCurve(
  fn: (t: number) => Vec3,
  segments: number,
  color: RGB,
  group: FilamentCurveData["group"],
): FilamentCurveData {
  const positions = new Float32Array((segments + 1) * 3);
  const progress = new Float32Array(segments + 1);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = fn(t);
    positions[i * 3] = p[0];
    positions[i * 3 + 1] = p[1];
    positions[i * 3 + 2] = p[2];
    progress[i] = t;
  }
  return { positions, progress, color, group };
}

export function buildFilamentCurves(): readonly FilamentCurveData[] {
  const curves: FilamentCurveData[] = [];

  // Scene 01: foreground + midground ridge contour filaments for near-mid-far depth
  for (const zLine of [-5.8, -2.6, 0.4, 2.55]) {
    curves.push(
      sampleCurve(
        (t) => {
          const x = -11.5 + t * 23.0;
          const { y } = sampleMountainTerrain(x, zLine);
          return [x, y + 0.06, zLine];
        },
        72,
        zLine < -3 ? ELECTRIC_MAGENTA : zLine > 1.5 ? WARM_IVORY : CHAMPAGNE_GOLD,
        "terrain0",
      ),
    );
  }

  // Scene 02: luminous light threads connecting archival folios to hero sheet
  curves.push(
    sampleCurve(
      (t) =>
        cubicBezier(
          [-7.2, 2.05, -2.3],
          [-4.5, 1.25, -0.2],
          [-2.7, 0.65, 0.45],
          [-1.55, 0.14, 0.88],
          t,
        ),
      80,
      CHAMPAGNE_GOLD,
      "threads1",
    ),
    sampleCurve(
      (t) =>
        cubicBezier(
          [7.15, -1.35, -2.7],
          [3.5, -0.35, -0.6],
          [0.8, -0.3, 0.35],
          [-1.55, 0.02, 0.88],
          t,
        ),
      80,
      ELECTRIC_MAGENTA,
      "threads1",
    ),
    sampleCurve(
      (t) =>
        cubicBezier(
          [-5.35, -1.55, -0.45],
          [-3.4, -0.65, 0.35],
          [-2.5, -0.1, 0.65],
          [-1.55, 0.08, 0.88],
          t,
        ),
      68,
      MOLTEN_AMBER,
      "threads1",
    ),
  );

  // Scene 03: focused intake fibers -> sculpted crystal -> 4 non-crossing taxonomy ribbons
  curves.push(
    sampleCurve(
      (t) =>
        cubicBezier(
          [-2.82, 0.32, 0.18],
          [-2.44, 0.22, 0.26],
          [-2.14, 0.12, 0.14],
          [-1.84, 0.08, 0.04],
          t,
        ),
      64,
      CHAMPAGNE_GOLD,
      "stream3",
    ),
    sampleCurve(
      (t) =>
        cubicBezier(
          [-2.82, -0.14, 0.18],
          [-2.44, -0.04, 0.26],
          [-2.14, 0.03, 0.14],
          [-1.84, 0.04, 0.04],
          t,
        ),
      64,
      ELECTRIC_MAGENTA,
      "stream3",
    ),
  );

  const outSpecs: readonly { y: number; col: RGB }[] = [
    { y: 0.62, col: CONFIRMED_EMERALD },
    { y: 0.06, col: UNCLEAR_AMBER },
    { y: -0.46, col: MISSING_ROSE },
    { y: -1.06, col: PROPOSED_MAGENTA },
  ];
  for (let idx = 0; idx < outSpecs.length; idx++) {
    const sp = outSpecs[idx]!;
    const startY = 0.24 - idx * 0.11;
    curves.push(
      sampleCurve(
        (t) =>
          cubicBezier(
            [1.78, startY, 0.12],
            [2.16, startY * 0.7 + sp.y * 0.3, 0.18],
            [2.44, sp.y, 0.1],
            [2.74, sp.y, 0.0],
            t,
          ),
        72,
        sp.col,
        "stream3",
      ),
    );
  }

  // Scene 03: precision equatorial rings hugging the sculpted faceted crystal
  curves.push(
    sampleCurve(
      (t) => {
        const a = t * Math.PI * 2;
        return [Math.cos(a) * 2.42, 0.08 + Math.sin(a * 2) * 0.035, Math.sin(a) * 1.94];
      },
      96,
      CHAMPAGNE_GOLD,
      "engine3",
    ),
    sampleCurve(
      (t) => {
        const a = t * Math.PI * 2;
        return [Math.cos(a) * 2.22, -1.36, Math.sin(a) * 1.66];
      },
      96,
      ELECTRIC_MAGENTA,
      "engine3",
    ),
  );

  // Scene 04: architectural connectors linking dominant blueprint stack to right triad
  curves.push(
    sampleCurve(
      (t) =>
        cubicBezier(
          [1.62, 0.72, 0.25],
          [2.25, 1.18, 0.05],
          [2.65, 1.46, -0.35],
          [3.12, 1.48, -0.55],
          t,
        ),
      48,
      MOLTEN_AMBER,
      "grid4",
    ),
    sampleCurve(
      (t) =>
        cubicBezier(
          [1.72, 0.14, 0.25],
          [2.9, 0.14, -0.15],
          [3.8, 0.1, -0.5],
          [4.45, 0.08, -0.72],
          t,
        ),
      48,
      CHAMPAGNE_GOLD,
      "grid4",
    ),
    sampleCurve(
      (t) =>
        cubicBezier(
          [1.62, -0.46, 0.25],
          [2.2, -0.92, -0.1],
          [2.72, -1.16, -0.35],
          [3.15, -1.18, -0.5],
          t,
        ),
      48,
      ELECTRIC_MAGENTA,
      "grid4",
    ),
  );

  // Scene 05: soft sanctuary orbital halo framing emblem without overpowering typography
  curves.push(
    sampleCurve(
      (t) => {
        const a = t * Math.PI * 2;
        const p = rotatePoint(
          [Math.cos(a) * 3.1, Math.sin(a) * 0.62, Math.sin(a) * 1.35],
          0.24,
          0.0,
          -0.18,
        );
        return [p[0], p[1] + 1.48, p[2] - 0.25];
      },
      108,
      MOLTEN_AMBER,
      "orbit5",
    ),
  );

  return curves;
}
