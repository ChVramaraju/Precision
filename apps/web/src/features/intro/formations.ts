/**
 * Full-world procedural 3D particle target generator for Precision.
 * Unified Screenshot 04 Palette: Velvet Wine-Plum, Electric Plum-Magenta,
 * Molten Amber-Gold & Champagne Ivory across ALL 5 transformed worlds.
 *
 * ZERO static image substitutions. ZERO frozen wallpaper mountains.
 *   pos0: Scene 01 — Procedural ridged FBM mountain massif (molten gold crests, magenta valleys)
 *   pos1: Scene 02 — Full-viewport floating 14-document archive & connective light threads
 *   pos2: Scene 03 — Full-viewport 3D neural/optical intelligence dome & faceted crystal
 *   pos3: Scene 04 — Full-viewport 3D isometric architectural drafting studio & blueprint
 *   pos4: Scene 05A — NEW APPROVED Screenshot 04 finale: molten amber/magenta sweeping hills
 *                      cradling the centered Precision emblem, P monogram & 4 journey tiles
 *   pos5: Scene 05B — Expanding rails morphing directly into the real React landing page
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
}

export interface FilamentCurveData {
  readonly positions: Float32Array;
  readonly progress: Float32Array;
  readonly color: readonly [number, number, number];
  readonly group: "threads1" | "stream3" | "engine3" | "grid4" | "orbit5";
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

// Screenshot 04 Molten Velvet Wine-Plum, Electric Magenta & Incandescent Amber-Gold Palette
const WINE_SHADOW: RGB = [0.42, 0.08, 0.36]; // Deep jewel plum shadow
const VIOLET_PLUM: RGB = [0.68, 0.14, 0.6]; // Rich royal plum-magenta
const ELECTRIC_MAGENTA: RGB = [0.92, 0.24, 0.78]; // Screenshot 04 signature magenta glow
const ROSE_AMBER: RGB = [0.94, 0.44, 0.52]; // Warm rose transition bridge
const MOLTEN_AMBER: RGB = [1.0, 0.66, 0.26]; // Blazing amber-champagne rim light
const CHAMPAGNE_GOLD: RGB = [1.0, 0.84, 0.48]; // Luminous champagne gold
const WARM_IVORY: RGB = [1.0, 0.95, 0.84]; // Crisp hot specular highlight

// Scene 03 refined classification stream accents (harmonized with jewel palette)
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
  let amp = 0.55;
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
  const detail = smoothNoise(x * 0.65 + 4.1, z * 0.65 - 2.3) * 0.34;
  const valleyPath = Math.sin(z * 0.22) * 1.75;
  const distFromValley = Math.abs(x - valleyPath);
  const flankRise = Math.min(1.0, Math.pow(distFromValley / 8.2, 1.35)) * 1.9;
  const depthFactor = Math.max(0, (-z + 2.2) / 12.2);
  const farPeakBoost = depthFactor * depthFactor * (1.15 + base * 0.95);
  const nearDrop = z > 1.2 ? (z - 1.2) * 0.28 : 0;
  const h = -3.35 + base * 2.25 + detail + flankRise + farPeakBoost - nearDrop;
  const ridge = Math.max(0, Math.min(1, (base - 0.12) * 1.38));
  return { y: h, ridge };
}

/**
 * Screenshot 04 finale amphitheater ridges: sweeping glowing magenta/gold peaks rising
 * on the left & right flanks while dipping gracefully into a luminous valley cradle
 * underneath the 4 connected journey tiles (`Understand`, `Clarify`, `Structure`, `Blueprint`).
 */
function sampleFinaleLandscape(x: number, z: number): { y: number; ridge: number } {
  const base = ridgedFbm(x * 0.85 + 2.7, z * 0.9 - 1.4);
  const wave = Math.sin(x * 0.38 + z * 0.28) * 0.38 + Math.cos(x * 0.22 - z * 0.35) * 0.32;
  const flank = Math.pow(Math.min(1.35, Math.abs(x) / 6.2), 1.65) * 2.45;
  const backLift = Math.max(0, (-z + 0.5) / 8.5) * 0.95;
  const centerDip = -0.82 * Math.exp(-(x * x) / 36);
  const y = -2.38 + base * 1.45 + wave + flank + backLift + centerDip;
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
  detail: "hero" | "folio" | "shard",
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

  const edgeCut = detail === "hero" ? 0.34 : detail === "folio" ? 0.48 : 0.65;
  if (r < edgeCut) {
    const p = samplePolyline(rand, outline, true, 0.022);
    const col =
      detail === "hero"
        ? mixRgb(CHAMPAGNE_GOLD, ELECTRIC_MAGENTA, (p[1] < 0 ? 0.52 : 0.14) + rand() * 0.22)
        : detail === "folio"
          ? mixRgb(MOLTEN_AMBER, ELECTRIC_MAGENTA, 0.3 + rand() * 0.52)
          : mixRgb(VIOLET_PLUM, ELECTRIC_MAGENTA, rand() * 0.72);
    return { pos: p, color: col };
  }

  if (fold > 0.05 && r < edgeCut + 0.08) {
    const p =
      rand() < 0.5
        ? sampleSegment(rand, [hw - fold, hh, 0.02], [hw - fold, hh - fold, 0.02], 0.015)
        : sampleSegment(rand, [hw - fold, hh - fold, 0.02], [hw, hh - fold, 0.02], 0.015);
    return { pos: p, color: detail === "hero" ? WARM_IVORY : CHAMPAGNE_GOLD };
  }

  if (r < (detail === "hero" ? 0.58 : 0.8)) {
    const x = (rand() - 0.5) * w * 0.96;
    const y = (rand() - 0.5) * h * 0.96;
    if (fold > 0.05 && x + y > hw + hh - fold) {
      return { pos: [-x * 0.75, y * 0.75, (rand() - 0.5) * 0.03], color: WINE_SHADOW };
    }
    return {
      pos: [x, y, (rand() - 0.5) * 0.035],
      color: mixRgb(WINE_SHADOW, ELECTRIC_MAGENTA, rand() * 0.62),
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
      return { pos: samplePolyline(rand, box, true, 0.01), color: MOLTEN_AMBER };
    }
    const tick: readonly Vec3[] = [
      [cx - s * 0.55, cy, 0.03],
      [cx - s * 0.1, cy - s * 0.5, 0.03],
      [cx + s * 0.65, cy + s * 0.52, 0.03],
    ];
    return { pos: samplePolyline(rand, tick, false, 0.008), color: WARM_IVORY };
  }

  const lx0 = checks > 0 ? -hw + w * 0.32 : -hw + w * 0.16;
  const lx1 = hw - w * (0.14 + ((rowIdx * 37) % 19) * 0.012);
  return {
    pos: sampleSegment(rand, [lx0, cy, 0.02], [lx1, cy, 0.02], 0.016),
    color: mixRgb(CHAMPAGNE_GOLD, WARM_IVORY, 0.32),
  };
}

function samplePanel(
  rand: () => number,
  w: number,
  h: number,
  accent: RGB,
  fillRatio = 0.16,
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
      pos: samplePolyline(rand, corners, true, 0.02),
      color: mixRgb(accent, CHAMPAGNE_GOLD, rand() * 0.28),
    };
  }
  return {
    pos: [(rand() - 0.5) * w * 0.94, (rand() - 0.5) * h * 0.94, (rand() - 0.5) * 0.03],
    color: mixRgb(accent, WINE_SHADOW, 0.54 + rand() * 0.28),
  };
}

const ARCHIVE_FOLIOS: readonly {
  pos: Vec3;
  rot: Vec3;
  w: number;
  h: number;
  checks: number;
  detail: "folio" | "shard";
}[] = [
  { pos: [-7.2, 1.9, -2.5], rot: [0.1, 0.42, -0.18], w: 1.8, h: 2.3, checks: 3, detail: "folio" },
  { pos: [-5.5, -1.6, -1.2], rot: [-0.12, 0.3, 0.15], w: 1.5, h: 1.9, checks: 2, detail: "folio" },
  { pos: [-4.1, 2.5, -3.6], rot: [0.18, 0.25, 0.08], w: 1.35, h: 1.75, checks: 0, detail: "shard" },
  { pos: [-3.4, -2.7, -2.2], rot: [0.05, 0.48, -0.12], w: 1.4, h: 1.1, checks: 0, detail: "shard" },
  { pos: [-8.6, -0.4, -4.1], rot: [-0.08, 0.55, 0.2], w: 1.6, h: 2.0, checks: 0, detail: "shard" },
  {
    pos: [1.5, 2.75, -3.2],
    rot: [0.15, -0.25, 0.14],
    w: 1.45,
    h: 1.85,
    checks: 2,
    detail: "folio",
  },
  {
    pos: [2.8, -1.8, -2.4],
    rot: [-0.1, -0.32, -0.16],
    w: 1.55,
    h: 1.95,
    checks: 2,
    detail: "folio",
  },
  { pos: [5.4, 2.3, -4.2], rot: [0.12, -0.42, 0.09], w: 1.65, h: 2.1, checks: 0, detail: "shard" },
  { pos: [6.8, -0.9, -2.8], rot: [-0.08, -0.46, -0.2], w: 1.4, h: 1.8, checks: 2, detail: "folio" },
  { pos: [8.4, 1.1, -5.0], rot: [0.06, -0.5, 0.12], w: 1.7, h: 2.2, checks: 0, detail: "shard" },
  { pos: [-1.4, -3.1, -3.8], rot: [0.22, 0.15, -0.06], w: 1.8, h: 1.1, checks: 0, detail: "shard" },
  { pos: [0.9, 3.6, -5.5], rot: [0.2, -0.12, 0.18], w: 1.5, h: 1.9, checks: 0, detail: "shard" },
  { pos: [-5.8, 0.3, -5.2], rot: [-0.05, 0.36, -0.24], w: 1.9, h: 2.4, checks: 0, detail: "shard" },
  { pos: [4.4, -2.9, -4.4], rot: [0.14, -0.28, 0.11], w: 1.6, h: 1.2, checks: 0, detail: "shard" },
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

  const hexTop: Vec3[] = [];
  const hexBot: Vec3[] = [];
  const hexPedTop: Vec3[] = [];
  const hexPedBot: Vec3[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 6;
    hexTop.push([Math.cos(a) * 1.38, 1.18, Math.sin(a) * 1.12]);
    hexBot.push([Math.cos(a) * 1.38, -0.78, Math.sin(a) * 1.12]);
    hexPedTop.push([Math.cos(a) * 1.62, -1.02, Math.sin(a) * 1.28]);
    hexPedBot.push([Math.cos(a) * 1.88, -1.42, Math.sin(a) * 1.48]);
  }

  const streamTargets: readonly { cy: number; col: RGB }[] = [
    { cy: 1.52, col: CONFIRMED_EMERALD },
    { cy: 0.56, col: UNCLEAR_AMBER },
    { cy: -0.4, col: MISSING_ROSE },
    { cy: -1.36, col: PROPOSED_MAGENTA },
  ];

  const domeHubs: Vec3[] = [];
  for (let h = 0; h < 22; h++) {
    const phi = Math.acos(1 - (2 * (h + 0.5)) / 22);
    const theta = Math.PI * (1 + Math.sqrt(5)) * h;
    const rad = 5.4 + (h % 3) * 1.3;
    domeHubs.push([
      Math.sin(phi) * Math.cos(theta) * rad * 1.35,
      Math.cos(phi) * rad * 0.68,
      Math.sin(phi) * Math.sin(theta) * rad * 0.85 - 1.2,
    ]);
  }

  for (let i = 0; i < count; i++) {
    const s = rand();
    seeds[i] = s;
    const u = i / count;
    const layer = u < 0.52 ? 0.0 : u < 0.82 ? 0.5 : 1.0;
    layers[i] = layer;

    sizes[i] =
      layer < 0.25
        ? 0.025 + rand() * 0.028
        : layer < 0.7
          ? 0.022 + rand() * 0.026
          : 0.02 + rand() * 0.024;

    // =========================================================
    // SCENE 01 (pos0): MOLTEN MAGENTA & AMBER-GOLD FBM MOUNTAIN MASSIF
    // =========================================================
    if (layer < 0.82) {
      const tx = (rand() - 0.5) * 28;
      const tz = -11.5 + Math.pow(rand(), 0.78) * 16.8;
      const { y, ridge } = sampleMountainTerrain(tx, tz);
      const thickness = (1 - ridge * 0.65) * 0.12;
      setVec(pos0, i, tx, y + (rand() - 0.5) * thickness, tz);

      const depthFade = Math.max(0.58, Math.min(1, 1 - (-tz - 4.0) / 17.0));
      let c0: RGB;
      if (ridge > 0.66) {
        c0 = mixRgb(MOLTEN_AMBER, WARM_IVORY, (ridge - 0.66) / 0.34);
      } else if (ridge > 0.34) {
        c0 = mixRgb(ELECTRIC_MAGENTA, MOLTEN_AMBER, (ridge - 0.34) / 0.36);
      } else {
        c0 = mixRgb(WINE_SHADOW, ELECTRIC_MAGENTA, ridge / 0.36);
      }
      setVec(col0, i, c0[0] * depthFade, c0[1] * depthFade, c0[2] * depthFade);
    } else {
      const ax = (rand() - 0.5) * 26;
      const ay = -0.2 + rand() * 6.5;
      const az = -11.0 + rand() * 14.0;
      setVec(pos0, i, ax, ay, az);
      const ac = mixRgb(ELECTRIC_MAGENTA, CHAMPAGNE_GOLD, rand() * 0.58);
      setVec(col0, i, ac[0] * 0.75, ac[1] * 0.75, ac[2] * 0.75);
    }

    // =========================================================
    // SCENE 02 (pos1): FULL-VIEWPORT FLOATING 14-DOCUMENT ARCHIVE
    // =========================================================
    if (layer < 0.25) {
      const doc = sampleDocument(rand, 2.85, 3.75, 0.58, 3, 4, "hero");
      const p = rotatePoint(doc.pos, 0.12, 0.26, 0.2);
      setVec(pos1, i, p[0] - 0.85, p[1] + 0.08, p[2] + 0.35);
      setVec(col1, i, doc.color[0], doc.color[1], doc.color[2]);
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
      setVec(pos1, i, p[0] + folio.pos[0], p[1] + folio.pos[1], p[2] + folio.pos[2]);
      setVec(col1, i, doc.color[0] * 1.12, doc.color[1] * 1.05, doc.color[2] * 1.15);
    } else {
      const folio = ARCHIVE_FOLIOS[Math.floor(rand() * ARCHIVE_FOLIOS.length)]!;
      const t = rand();
      const ctrl: Vec3 = [
        folio.pos[0] * 0.45,
        folio.pos[1] * 0.65 + (rand() - 0.5) * 1.4,
        folio.pos[2] * 0.5 + 0.6,
      ];
      const p = cubicBezier(folio.pos, ctrl, [-0.8, 0.0, 0.2], [-0.85, 0.08, 0.35], t);
      setVec(
        pos1,
        i,
        p[0] + (rand() - 0.5) * 0.22,
        p[1] + (rand() - 0.5) * 0.22,
        p[2] + (rand() - 0.5) * 0.22,
      );
      const tc = mixRgb(ELECTRIC_MAGENTA, CHAMPAGNE_GOLD, t);
      setVec(col1, i, tc[0] * 0.92, tc[1] * 0.92, tc[2] * 0.92);
    }

    // =========================================================
    // SCENE 03 (pos2): VELVET 3D NEURAL & OPTICAL INTELLIGENCE CHAMBER
    // =========================================================
    {
      const r3 = rand();
      if (layer < 0.25) {
        if (r3 < 0.44) {
          const sub = rand();
          let p: Vec3;
          let c: RGB;
          if (sub < 0.28) {
            p = samplePolyline(rand, hexTop, true, 0.022);
            c = mixRgb(CHAMPAGNE_GOLD, ELECTRIC_MAGENTA, rand() * 0.45);
          } else if (sub < 0.52) {
            p = samplePolyline(rand, hexBot, true, 0.022);
            c = mixRgb(ELECTRIC_MAGENTA, MOLTEN_AMBER, rand() * 0.52);
          } else if (sub < 0.72) {
            const k = Math.floor(rand() * 6);
            p = sampleSegment(rand, hexTop[k]!, hexBot[k]!, 0.022);
            c = mixRgb(MOLTEN_AMBER, ELECTRIC_MAGENTA, rand() * 0.55);
          } else if (sub < 0.85) {
            const k = Math.floor(rand() * 6);
            const isTop = rand() < 0.55;
            p = sampleSegment(
              rand,
              isTop ? hexTop[k]! : hexBot[k]!,
              isTop ? [0, 1.62, 0] : [0, -1.08, 0],
              0.018,
            );
            c = isTop ? CHAMPAGNE_GOLD : ELECTRIC_MAGENTA;
          } else {
            p =
              rand() < 0.5
                ? samplePolyline(rand, hexPedTop, true, 0.022)
                : samplePolyline(rand, hexPedBot, true, 0.022);
            c = mixRgb(VIOLET_PLUM, MOLTEN_AMBER, rand() * 0.55);
          }
          setVec(pos2, i, p[0], p[1], p[2]);
          setVec(col2, i, c[0], c[1], c[2]);
        } else if (r3 < 0.74) {
          const lobe = rand() < 0.5 ? -1 : 1;
          const theta = rand() * Math.PI * 2;
          const phi = Math.acos(2 * rand() - 1);
          const sulci = 1 + 0.16 * Math.sin(theta * 5) * Math.sin(phi * 4);
          const x = lobe * 0.34 + Math.sin(phi) * Math.cos(theta) * 0.42 * sulci;
          const y = 0.22 + Math.cos(phi) * 0.48 * sulci;
          const z = Math.sin(phi) * Math.sin(theta) * 0.48 * sulci;
          const c = mixRgb(MOLTEN_AMBER, WARM_IVORY, rand() * 0.7);
          setVec(pos2, i, x, y, z);
          setVec(col2, i, c[0], c[1], c[2]);
        } else {
          // Subtle glowing request sheet edge behind floating left quote (NO hard double box!)
          if (rand() < 0.42) {
            const doc = sampleDocument(rand, 2.55, 2.65, 0.42, 0, 4, "hero");
            const p = rotatePoint(doc.pos, 0.05, 0.38, -0.04);
            setVec(pos2, i, p[0] - 4.15, p[1] + 0.08, p[2] + 0.25);
            setVec(col2, i, doc.color[0] * 0.85, doc.color[1] * 0.8, doc.color[2] * 0.88);
          } else {
            // Subtle particle node anchors right behind the 4 minimal floating right labels
            const st = streamTargets[Math.floor(rand() * 4)]!;
            const p = samplePanel(rand, 2.2, 0.12, st.col, 0.08).pos;
            setVec(pos2, i, p[0] + 4.25, p[1] + st.cy - 0.18, p[2] - 0.08);
            setVec(col2, i, st.col[0], st.col[1], st.col[2]);
          }
        }
      } else if (layer < 0.82) {
        if (r3 < 0.32) {
          if (rand() < 0.35) {
            const t = rand();
            const lane = (rand() - 0.5) * 0.7;
            const p = cubicBezier(
              [-2.75, lane * 1.15, 0.2],
              [-2.05, lane * 0.5, 0.4],
              [-1.7, lane * 0.2, 0.2],
              [-1.12, lane * 0.1, 0.05],
              t,
            );
            setVec(
              pos2,
              i,
              p[0] + (rand() - 0.5) * 0.05,
              p[1] + (rand() - 0.5) * 0.05,
              p[2] + (rand() - 0.5) * 0.05,
            );
            const c = mixRgb(CHAMPAGNE_GOLD, ELECTRIC_MAGENTA, t * 0.55);
            setVec(col2, i, c[0], c[1], c[2]);
          } else {
            const stIdx = Math.floor(rand() * 4);
            const st = streamTargets[stIdx]!;
            const t = rand();
            const p = cubicBezier(
              [1.22, 0.15 + (stIdx - 1.5) * 0.18, 0.1],
              [2.05, 0.15 + (stIdx - 1.5) * 0.38, 0.2],
              [2.35, st.cy, 0.15],
              [3.12, st.cy, 0.0],
              t,
            );
            setVec(
              pos2,
              i,
              p[0] + (rand() - 0.5) * 0.035,
              p[1] + (rand() - 0.5) * 0.035,
              p[2] + (rand() - 0.5) * 0.035,
            );
            const c = mixRgb(CHAMPAGNE_GOLD, st.col, 0.25 + t * 0.75);
            setVec(col2, i, c[0], c[1], c[2]);
          }
        } else {
          const mode = rand();
          if (mode < 0.55) {
            const isMeridian = rand() < 0.5;
            const ringIdx = Math.floor(rand() * 8);
            const a = rand() * Math.PI * 2;
            const rad = 5.4 + (ringIdx % 2) * 1.4;
            let p: Vec3;
            if (isMeridian) {
              const yaw = (ringIdx / 8) * Math.PI;
              p = rotatePoint([Math.cos(a) * rad * 1.15, Math.sin(a) * rad * 0.72, 0], 0, yaw, 0);
            } else {
              const lat = ((ringIdx + 1) / 9 - 0.5) * Math.PI * 0.85;
              p = [
                Math.cos(a) * Math.cos(lat) * rad * 1.32,
                Math.sin(lat) * rad * 0.68,
                Math.sin(a) * Math.cos(lat) * rad * 0.82,
              ];
            }
            setVec(pos2, i, p[0], p[1], p[2] - 1.2);
            const c = mixRgb(ELECTRIC_MAGENTA, MOLTEN_AMBER, rand() * 0.52);
            setVec(col2, i, c[0] * 0.9, c[1] * 0.85, c[2] * 0.92);
          } else {
            const ha = domeHubs[Math.floor(rand() * domeHubs.length)]!;
            const hb = domeHubs[Math.floor(rand() * domeHubs.length)]!;
            const t = rand();
            const mid: Vec3 = [
              (ha[0] + hb[0]) * 0.35,
              (ha[1] + hb[1]) * 0.35,
              (ha[2] + hb[2]) * 0.35,
            ];
            const p = cubicBezier(ha, mid, mid, hb, t);
            setVec(pos2, i, p[0], p[1], p[2]);
            const c = mixRgb(ROSE_AMBER, CHAMPAGNE_GOLD, Math.abs(t - 0.5) * 1.4);
            setVec(col2, i, c[0] * 0.85, c[1] * 0.85, c[2] * 0.85);
          }
        }
      } else {
        const a = rand() * Math.PI * 2;
        const rOuter = 6.2 + rand() * 5.2;
        setVec(
          pos2,
          i,
          Math.cos(a) * rOuter * 1.25,
          (rand() - 0.5) * 7.8,
          Math.sin(a) * rOuter * 0.7 - 1.5,
        );
        const c = mixRgb(VIOLET_PLUM, ELECTRIC_MAGENTA, rand() * 0.6);
        setVec(col2, i, c[0] * 0.78, c[1] * 0.78, c[2] * 0.78);
      }
    }

    // =========================================================
    // SCENE 04 (pos3): CLEAN ARCHITECTURAL BLUEPRINT STUDIO
    // Open breathing room for glowing particle diagrams (zero HTML clutter boxes!)
    // =========================================================
    {
      if (layer < 0.25) {
        const stackLayer = Math.floor(rand() * 5);
        const isFront = stackLayer === 4;
        const doc = sampleDocument(
          rand,
          3.0,
          3.7,
          0.48,
          isFront ? 5 : 0,
          isFront ? 5 : 3,
          isFront ? "hero" : "folio",
        );
        const offsetAngle = (4 - stackLayer) * 0.14;
        const p = rotatePoint(doc.pos, 0.08, -0.22 + (4 - stackLayer) * 0.07, offsetAngle);
        setVec(
          pos3,
          i,
          p[0] + 0.05 - (4 - stackLayer) * 0.28,
          p[1] + 0.16 - (4 - stackLayer) * 0.08,
          p[2] + 0.55 - (4 - stackLayer) * 0.28,
        );
        const c = isFront
          ? mixRgb(MOLTEN_AMBER, WARM_IVORY, 0.25)
          : mixRgb(VIOLET_PLUM, ELECTRIC_MAGENTA, (4 - stackLayer) / 4);
        setVec(col3, i, c[0], c[1], c[2]);
      } else if (layer < 0.82) {
        const sub = rand();
        if (sub < 0.42) {
          const isBackWall = rand() < 0.42;
          const isHorizontal = rand() < 0.5;
          if (isBackWall) {
            const lineIdx = Math.floor(rand() * 14);
            const gx = isHorizontal ? (rand() - 0.5) * 22 : -10.5 + (lineIdx / 13) * 21;
            const gy = isHorizontal ? -4.2 + (lineIdx / 13) * 8.4 : (rand() - 0.5) * 8.8;
            setVec(pos3, i, gx, gy, -5.2);
          } else {
            const lineIdx = Math.floor(rand() * 16);
            const gx = isHorizontal ? (rand() - 0.5) * 24 : -11.5 + (lineIdx / 15) * 23;
            const gz = isHorizontal ? -7.5 + (lineIdx / 15) * 12.0 : -7.5 + rand() * 12.0;
            const rp = rotatePoint([gx, -2.55, gz], 0.06, -0.18, 0.0);
            setVec(pos3, i, rp[0], rp[1], rp[2]);
          }
          const c = mixRgb(VIOLET_PLUM, MOLTEN_AMBER, rand() < 0.3 ? 0.72 : 0.26);
          setVec(col3, i, c[0] * 0.9, c[1] * 0.82, c[2] * 0.92);
        } else if (sub < 0.62) {
          // Right top: glowing flowchart org-tree
          const m = rand();
          let p: Vec3;
          if (m < 0.34) {
            p = samplePanel(rand, 1.65, 1.2, ELECTRIC_MAGENTA, 0.1).pos;
          } else if (m < 0.58) {
            p = sampleSegment(rand, [0, 0.3, 0.02], [-0.45, -0.22, 0.02], 0.016);
          } else if (m < 0.82) {
            p = sampleSegment(rand, [0, 0.3, 0.02], [0.45, -0.22, 0.02], 0.016);
          } else {
            const bx = rand() < 0.33 ? 0 : rand() < 0.5 ? -0.45 : 0.45;
            const by = bx === 0 ? 0.3 : -0.26;
            p = samplePanel(rand, 0.36, 0.24, CHAMPAGNE_GOLD, 0.22).pos;
            p = [p[0] + bx, p[1] + by, p[2] + 0.03];
          }
          const rp = rotatePoint(p, 0.06, -0.26, 0.03);
          setVec(pos3, i, rp[0] + 3.45, rp[1] + 1.48, rp[2] - 0.55);
          setVec(col3, i, MOLTEN_AMBER[0], MOLTEN_AMBER[1], MOLTEN_AMBER[2]);
        } else if (sub < 0.79) {
          // Far right open space: crisp particle "</>" wireframe card (unobstructed!)
          const m = rand();
          let p: Vec3;
          let col: RGB;
          if (m < 0.54) {
            const panel = samplePanel(rand, 1.8, 1.22, MOLTEN_AMBER, 0.1);
            p = panel.pos;
            col = panel.color;
          } else if (m < 0.7) {
            p =
              rand() < 0.5
                ? sampleSegment(rand, [-0.34, 0.18, 0.04], [-0.52, 0, 0.04], 0.012)
                : sampleSegment(rand, [-0.52, 0, 0.04], [-0.34, -0.18, 0.04], 0.012);
            col = CHAMPAGNE_GOLD;
          } else if (m < 0.84) {
            p = sampleSegment(rand, [0.06, 0.22, 0.04], [-0.08, -0.22, 0.04], 0.012);
            col = WARM_IVORY;
          } else {
            p =
              rand() < 0.5
                ? sampleSegment(rand, [0.32, 0.18, 0.04], [0.5, 0, 0.04], 0.012)
                : sampleSegment(rand, [0.5, 0, 0.04], [0.32, -0.18, 0.04], 0.012);
            col = CHAMPAGNE_GOLD;
          }
          const rp = rotatePoint(p, 0.08, -0.32, -0.04);
          setVec(pos3, i, rp[0] + 5.15, rp[1] + 0.12, rp[2] - 0.72);
          setVec(col3, i, col[0], col[1], col[2]);
        } else if (sub < 0.91) {
          // Lower right: glowing 3-tier DB cylinder
          const ang = rand() * Math.PI * 2;
          const tier = Math.floor(rand() * 3);
          const y = -0.38 + tier * 0.3;
          const py = rand() < 0.78 ? y : -0.38 + rand() * 0.6;
          const rp = rotatePoint([Math.cos(ang) * 0.5, py, Math.sin(ang) * 0.26], 0.14, -0.2, 0);
          setVec(pos3, i, rp[0] + 3.25, rp[1] - 1.15, rp[2] - 0.45);
          const c = mixRgb(CHAMPAGNE_GOLD, ELECTRIC_MAGENTA, tier * 0.32);
          setVec(col3, i, c[0], c[1], c[2]);
        } else {
          const nodeIdx = Math.floor(rand() * 4);
          const nx = -4.25 - nodeIdx * 0.55;
          const ny = -1.75 + nodeIdx * 0.78;
          const p =
            rand() < 0.65
              ? samplePanel(rand, 0.42, 0.42, MOLTEN_AMBER, 0.08).pos
              : sampleSegment(rand, [0, 0, 0], [0.55, -0.78, 0], 0.014);
          const rp = rotatePoint(p, 0.08, 0.25, nodeIdx === 0 ? 0 : Math.PI / 4);
          setVec(pos3, i, rp[0] + nx, rp[1] + ny, rp[2] - 0.9);
          setVec(col3, i, ELECTRIC_MAGENTA[0], ELECTRIC_MAGENTA[1], ELECTRIC_MAGENTA[2]);
        }
      } else {
        const gx = (rand() - 0.5) * 19;
        const gy = (rand() - 0.5) * 8.2;
        const gz = -4.0 + rand() * 4.5;
        setVec(pos3, i, gx, gy, gz);
        const c = mixRgb(VIOLET_PLUM, MOLTEN_AMBER, rand() * 0.45);
        setVec(col3, i, c[0] * 0.68, c[1] * 0.68, c[2] * 0.68);
      }
    }

    // =========================================================
    // SCENE 05A (pos4): NEW APPROVED SCREENSHOT 04 FINALE!
    // Sweeping molten amber-gold & electric magenta hills framing the centered
    // Precision stacked-sheet + blazing golden orbital halo!
    // =========================================================
    {
      if (layer < 0.25) {
        // Center upper focal point: particle silhouette of the fanned Precision emblem + sweeping golden orbit
        if (rand() < 0.66) {
          const sl = Math.floor(rand() * 3);
          const doc = sampleDocument(
            rand,
            2.15,
            2.65,
            0.38,
            sl === 2 ? 3 : 0,
            sl === 2 ? 3 : 2,
            sl === 2 ? "hero" : "folio",
          );
          const p = rotatePoint(doc.pos, 0.05, 0.06, (2 - sl) * 0.16);
          setVec(
            pos4,
            i,
            p[0] - (2 - sl) * 0.28,
            p[1] + 1.52 - (2 - sl) * 0.05,
            p[2] + sl * 0.14 - 0.1,
          );
          const c =
            sl === 2
              ? mixRgb(MOLTEN_AMBER, WARM_IVORY, 0.28)
              : mixRgb(ELECTRIC_MAGENTA, VIOLET_PLUM, (2 - sl) * 0.45);
          setVec(col4, i, c[0], c[1], c[2]);
        } else {
          // Blazing golden orbital ring wrapping cleanly behind-and-around the emblem
          const ang = rand() * Math.PI * 2;
          const rp = rotatePoint(
            [Math.cos(ang) * 2.55, Math.sin(ang) * 0.72, Math.sin(ang) * 1.15],
            0.22,
            0.0,
            -0.22,
          );
          setVec(pos4, i, rp[0], rp[1] + 1.32, rp[2] + 0.1);
          const c = mixRgb(CHAMPAGNE_GOLD, ELECTRIC_MAGENTA, (Math.cos(ang) + 1) * 0.28);
          setVec(col4, i, c[0], c[1], c[2]);
        }
      } else if (layer < 0.82) {
        // FULL-VIEWPORT SCREENSHOT 04 MOLTEN MAGENTA & AMBER-GOLD MOUNTAIN WAVES
        const fx = (rand() - 0.5) * 26;
        const fz = -7.5 + Math.pow(rand(), 0.72) * 13.5;
        const { y, ridge } = sampleFinaleLandscape(fx, fz);
        const thickness = (1 - ridge * 0.6) * 0.11;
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
        // Sparkling deep-wine ember dust drifting softly above the valley
        const sx = (rand() - 0.5) * 24;
        const sy = -0.8 + rand() * 7.2;
        const sz = -8.5 + rand() * 11.5;
        setVec(pos4, i, sx, sy, sz);
        const sc = mixRgb(ELECTRIC_MAGENTA, CHAMPAGNE_GOLD, rand() * 0.68);
        setVec(col4, i, sc[0] * 0.85, sc[1] * 0.85, sc[2] * 0.85);
      }
    }

    // =========================================================
    // SCENE 05B (pos5): PART B EXPANSION INTO REAL LANDING-PAGE RAILS
    // =========================================================
    if (layer < 0.72) {
      const sub = rand();
      let p: Vec3;
      if (sub < 0.18) {
        p = sampleSegment(rand, [-6.8, 2.78, 0.0], [6.8, 2.78, 0.0], 0.03);
      } else if (sub < 0.56) {
        const cardCorners: readonly Vec3[] = [
          [-0.05, -2.4, 0.0],
          [5.6, -2.4, 0.0],
          [5.6, 2.15, 0.0],
          [-0.05, 2.15, 0.0],
        ];
        p = samplePolyline(rand, cardCorners, true, 0.035);
      } else if (sub < 0.74) {
        const box = samplePanel(rand, 4.9, 0.85, MOLTEN_AMBER, 0.05).pos;
        p = [box[0] + 2.75, box[1] + 0.92, 0.0];
      } else if (sub < 0.88) {
        p = sampleSegment(
          rand,
          [-5.6, 0.65 - (rand() > 0.5 ? 0 : 1.05), 0.0],
          [-0.9, 0.65, 0.0],
          0.06,
        );
      } else {
        const outer: readonly Vec3[] = [
          [-7.2, -3.6, -0.2],
          [7.2, -3.6, -0.2],
          [7.2, 3.6, -0.2],
          [-7.2, 3.6, -0.2],
        ];
        p = samplePolyline(rand, outer, true, 0.04);
      }
      setVec(pos5, i, p[0], p[1], p[2]);
    } else {
      setVec(pos5, i, (rand() - 0.5) * 20.0, (rand() - 0.5) * 11.0, -6.5 + rand() * 8.0);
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

  curves.push(
    sampleCurve(
      (t) =>
        cubicBezier([-7.2, 1.9, -2.5], [-4.2, 1.2, -0.4], [-2.1, 0.7, 0.1], [-0.85, 0.15, 0.35], t),
      80,
      CHAMPAGNE_GOLD,
      "threads1",
    ),
    sampleCurve(
      (t) =>
        cubicBezier([6.8, -0.9, -2.8], [3.5, -0.2, -0.8], [1.4, -0.4, 0.0], [-0.85, 0.05, 0.35], t),
      80,
      ELECTRIC_MAGENTA,
      "threads1",
    ),
    sampleCurve(
      (t) =>
        cubicBezier(
          [-5.5, -1.6, -1.2],
          [-3.2, -0.7, 0.2],
          [-2.1, -0.1, 0.3],
          [-0.85, 0.08, 0.35],
          t,
        ),
      68,
      MOLTEN_AMBER,
      "threads1",
    ),
  );

  curves.push(
    sampleCurve(
      (t) =>
        cubicBezier(
          [-2.72, 0.1, 0.2],
          [-2.05, 0.38, 0.35],
          [-1.62, 0.05, 0.2],
          [-1.15, 0.16, 0.05],
          t,
        ),
      64,
      CHAMPAGNE_GOLD,
      "stream3",
    ),
    sampleCurve(
      (t) =>
        cubicBezier(
          [-2.72, -0.25, 0.2],
          [-2.0, -0.42, 0.35],
          [-1.65, -0.1, 0.2],
          [-1.15, 0.05, 0.05],
          t,
        ),
      64,
      ELECTRIC_MAGENTA,
      "stream3",
    ),
  );

  const outSpecs: readonly { y: number; col: RGB }[] = [
    { y: 1.52, col: CONFIRMED_EMERALD },
    { y: 0.56, col: UNCLEAR_AMBER },
    { y: -0.4, col: MISSING_ROSE },
    { y: -1.36, col: PROPOSED_MAGENTA },
  ];
  for (let idx = 0; idx < outSpecs.length; idx++) {
    const sp = outSpecs[idx]!;
    curves.push(
      sampleCurve(
        (t) =>
          cubicBezier(
            [1.22, 0.15 + (idx - 1.5) * 0.16, 0.1],
            [2.05, 0.15 + (idx - 1.5) * 0.38, 0.22],
            [2.38, sp.y, 0.14],
            [3.12, sp.y, 0.0],
            t,
          ),
        72,
        sp.col,
        "stream3",
      ),
    );
  }

  curves.push(
    sampleCurve(
      (t) => {
        const a = t * Math.PI * 2;
        return [Math.cos(a) * 2.15, 1.48 + Math.sin(a * 2) * 0.04, Math.sin(a) * 1.15];
      },
      96,
      CHAMPAGNE_GOLD,
      "engine3",
    ),
    sampleCurve(
      (t) => {
        const a = t * Math.PI * 2;
        return [Math.cos(a) * 1.82, -1.18, Math.sin(a) * 1.05];
      },
      96,
      ELECTRIC_MAGENTA,
      "engine3",
    ),
  );

  curves.push(
    sampleCurve(
      (t) =>
        cubicBezier(
          [1.3, 0.72, 0.15],
          [2.05, 1.18, 0.0],
          [2.42, 1.46, -0.3],
          [2.72, 1.48, -0.55],
          t,
        ),
      48,
      MOLTEN_AMBER,
      "grid4",
    ),
    sampleCurve(
      (t) =>
        cubicBezier(
          [1.4, 0.15, 0.15],
          [2.8, 0.15, -0.2],
          [3.65, 0.12, -0.52],
          [4.3, 0.12, -0.72],
          t,
        ),
      48,
      CHAMPAGNE_GOLD,
      "grid4",
    ),
    sampleCurve(
      (t) =>
        cubicBezier(
          [1.3, -0.45, 0.15],
          [1.95, -0.92, -0.15],
          [2.42, -1.15, -0.3],
          [2.75, -1.15, -0.45],
          t,
        ),
      48,
      ELECTRIC_MAGENTA,
      "grid4",
    ),
    sampleCurve(
      (t) =>
        cubicBezier(
          [-1.45, 0.25, 0.0],
          [-2.8, 0.35, -0.4],
          [-3.6, -0.1, -0.75],
          [-4.55, -0.2, -0.9],
          t,
        ),
      48,
      ELECTRIC_MAGENTA,
      "grid4",
    ),
  );

  // Screenshot 04 sweeping center emblem orbital halo ring
  curves.push(
    sampleCurve(
      (t) => {
        const a = t * Math.PI * 2;
        const p = rotatePoint(
          [Math.cos(a) * 2.55, Math.sin(a) * 0.72, Math.sin(a) * 1.15],
          0.22,
          0.0,
          -0.22,
        );
        return [p[0], p[1] + 1.32, p[2] + 0.12];
      },
      108,
      CHAMPAGNE_GOLD,
      "orbit5",
    ),
  );

  return curves;
}
