export type SceneId = 1 | 2 | 3 | 4 | 5;

export interface SceneMetadata {
  readonly id: SceneId;
  readonly label: string;
  readonly start: number;
  readonly end: number;
  readonly anchor: number;
}

/** Total runtime of the continuous 5-transformation cinematic introduction (seconds). */
export const INTRO_TOTAL_DURATION = 33.0;

/** Time at which Part A has exited and the theme bridge prepares the landing page reveal. */
export const INTRO_APP_HANDOFF_START = 30.15;

export const INTRO_SCENES: readonly SceneMetadata[] = [
  { id: 1, label: "Terrain", start: 0.0, end: 5.8, anchor: 2.6 },
  { id: 2, label: "Archive", start: 5.8, end: 12.2, anchor: 9.0 },
  { id: 3, label: "Intelligence", start: 12.2, end: 19.0, anchor: 15.6 },
  { id: 4, label: "Blueprint", start: 19.0, end: 25.0, anchor: 22.0 },
  { id: 5, label: "Precision", start: 25.0, end: INTRO_TOTAL_DURATION, anchor: 27.9 },
] as const;

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function windowFade(
  t: number,
  fadeInStart: number,
  fadeInEnd: number,
  fadeOutStart: number,
  fadeOutEnd: number,
): number {
  return smoothstep(fadeInStart, fadeInEnd, t) * (1 - smoothstep(fadeOutStart, fadeOutEnd, t));
}

export interface TimelineSample {
  readonly time: number;
  readonly normalized: number;
  readonly activeScene: SceneId;
  readonly m01: number;
  readonly m12: number;
  readonly m23: number;
  readonly m34: number;
  readonly m45: number;
  readonly transitionEnergy: number;
  readonly envWeights: readonly [number, number, number, number, number];
  readonly scene1Text: number;
  readonly scene1Hairline: number;
  readonly scene2Text: number;
  readonly scene2Detail: number;
  readonly scene3Text: number;
  readonly scene3Cards: number;
  readonly scene3StreamProgress: number;
  readonly scene3CoreGlow: number;
  readonly scene4Text: number;
  readonly scene4Card: number;
  readonly scene4Items: number;
  readonly scene5Brand: number;
  readonly scene5Portal: number;
  readonly scene5Beam: number;
  readonly stageFade: number;
  readonly appReveal: number;
  readonly ambientBlend: number;
  readonly focusDist: number;
  readonly camX: number;
  readonly camY: number;
  readonly camZ: number;
  readonly lookX: number;
  readonly lookY: number;
  readonly lookZ: number;
  readonly complete: boolean;
}

/**
 * Sample every full-world particle morph, camera pose, focal depth, ambient lighting wash,
 * filament draw curve, and DOM overlay curve from one continuous master clock.
 */
export function sampleTimeline(rawTime: number): TimelineSample {
  const t = Math.max(0, Math.min(INTRO_TOTAL_DURATION, Number.isFinite(rawTime) ? rawTime : 0));

  const m01 = smootherstep(4.5, 6.95, t);
  const m12 = smootherstep(10.85, 13.3, t);
  const m23 = smootherstep(17.65, 20.15, t);
  const m34 = smootherstep(23.75, 26.25, t);
  const m45 = smootherstep(29.55, 31.15, t);

  const transitionEnergy = Math.min(
    1,
    Math.sin(Math.PI * m01) +
      Math.sin(Math.PI * m12) +
      Math.sin(Math.PI * m23) +
      Math.sin(Math.PI * m34) +
      Math.sin(Math.PI * m45) * 0.85,
  );

  let activeScene: SceneId = 1;
  if (t >= 25.0) activeScene = 5;
  else if (t >= 19.0) activeScene = 4;
  else if (t >= 12.2) activeScene = 3;
  else if (t >= 5.8) activeScene = 2;

  const w0 = 1 - m01;
  const w1 = m01 * (1 - m12);
  const w2 = m12 * (1 - m23);
  const w3 = m23 * (1 - m34);
  const w4 = m34;

  const camX =
    w0 * (Math.sin(t * 0.22) * 0.65) +
    w1 * (-0.36 + Math.sin(t * 0.19) * 0.26) +
    w2 * (Math.sin(t * 0.22) * 0.42) +
    w3 * (-0.62 + Math.cos(t * 0.16) * 0.18) +
    w4 * Math.sin(t * 0.14) * 0.14;

  const camY =
    w0 * (2.32 - smoothstep(0.0, 4.5, t) * 0.78) +
    w1 * 0.26 +
    w2 * (0.42 + Math.sin(t * 0.2) * 0.1) +
    w3 * 1.44 +
    w4 * (0.48 - m45 * 0.56);

  const camZ =
    w0 * (12.5 - smoothstep(0.0, 4.5, t) * 2.65) +
    w1 * (10.6 - smoothstep(6.2, 10.6, t) * 0.65) +
    w2 * 10.05 +
    w3 * 11.05 +
    w4 * (10.55 - m45 * 0.85);

  const lookX = w1 * -0.22 + w3 * 0.22;
  const lookY = w0 * -0.45 + w1 * 0.08 + w2 * 0.36 + w3 * -0.04 + w4 * 0.04;
  const lookZ = w0 * -1.4 + w3 * -0.32;

  // Dynamic optical focal plane distance per scene (shallow depth-of-field bokeh)
  const focusDist = w0 * 10.2 + w1 * 9.2 + w2 * 9.95 + w3 * 10.6 + w4 * 10.3;

  // Settled Scene 5 climax ending strictly before appReveal begins
  const scene5Brand = windowFade(t, 26.15, 27.35, 29.25, 29.95);
  const scene5Portal = windowFade(t, 26.5, 27.55, 29.25, 29.95);
  const scene5Beam = smoothstep(26.65, 27.95, t) * (1 - smoothstep(29.25, 29.95, t));

  // Two-beat handoff: dark universe opens cleanly to porcelain before landing rises (29.60 -> 32.05)
  const stageFade = 1 - smootherstep(29.6, 30.65, t);
  const appReveal = smootherstep(INTRO_APP_HANDOFF_START, 32.05, t);

  return {
    time: t,
    normalized: t / INTRO_TOTAL_DURATION,
    activeScene,
    m01,
    m12,
    m23,
    m34,
    m45,
    transitionEnergy,
    envWeights: [w0, w1, w2, w3, w4],
    scene1Text: windowFade(t, 0.7, 1.6, 3.65, 4.45),
    scene1Hairline: windowFade(t, 1.0, 1.9, 3.6, 4.4),
    scene2Text: windowFade(t, 7.2, 8.1, 10.05, 10.85),
    scene2Detail: windowFade(t, 7.55, 8.4, 10.0, 10.8),
    scene3Text: windowFade(t, 13.4, 14.25, 16.95, 17.75),
    scene3Cards: windowFade(t, 13.85, 14.8, 16.9, 17.65),
    scene3StreamProgress: smootherstep(12.9, 14.65, t) * (1 - smoothstep(17.3, 18.2, t)),
    scene3CoreGlow: windowFade(t, 12.45, 13.75, 17.2, 18.2),
    scene4Text: windowFade(t, 20.35, 21.2, 23.1, 23.85),
    scene4Card: windowFade(t, 20.55, 21.4, 23.15, 23.9),
    scene4Items: smoothstep(20.7, 22.8, t),
    scene5Brand,
    scene5Portal,
    scene5Beam,
    stageFade,
    appReveal,
    ambientBlend: smootherstep(29.7, 31.05, t),
    focusDist,
    camX,
    camY,
    camZ,
    lookX,
    lookY,
    lookZ,
    complete: t >= INTRO_TOTAL_DURATION,
  };
}
