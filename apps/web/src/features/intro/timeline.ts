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

/** Time at which Part A cleanly exits and Part B reveals the real landing page. */
export const INTRO_APP_HANDOFF_START = 29.85;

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
  readonly scene2Text: number;
  readonly scene3Text: number;
  readonly scene3Cards: number;
  readonly scene3StreamProgress: number;
  readonly scene3CoreGlow: number;
  readonly scene4Text: number;
  readonly scene4Card: number;
  readonly scene5Brand: number;
  readonly scene5Portal: number;
  readonly appReveal: number;
  readonly ambientBlend: number;
  readonly camX: number;
  readonly camY: number;
  readonly camZ: number;
  readonly lookX: number;
  readonly lookY: number;
  readonly lookZ: number;
  readonly complete: boolean;
}

/**
 * Sample every full-world particle morph, camera pose, ambient lighting wash,
 * filament pulse, and DOM overlay curve from one continuous master clock.
 */
export function sampleTimeline(rawTime: number): TimelineSample {
  const t = Math.max(0, Math.min(INTRO_TOTAL_DURATION, Number.isFinite(rawTime) ? rawTime : 0));

  const m01 = smootherstep(4.4, 7.2, t);
  const m12 = smootherstep(10.8, 13.5, t);
  const m23 = smootherstep(17.6, 20.4, t);
  const m34 = smootherstep(23.7, 26.5, t);
  const m45 = smootherstep(29.6, 31.8, t);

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
    w0 * (Math.sin(t * 0.25) * 0.65) +
    w1 * (-0.35 + Math.sin(t * 0.19) * 0.35) +
    w2 * (Math.sin(t * 0.2) * 0.42) +
    w3 * (-0.7 + Math.cos(t * 0.16) * 0.2) +
    w4 * Math.sin(t * 0.14) * 0.16;

  const camY =
    w0 * (1.95 - smoothstep(0.0, 4.4, t) * 0.38) +
    w1 * 0.32 +
    w2 * (0.18 + Math.sin(t * 0.22) * 0.15) +
    w3 * 1.42 +
    w4 * (0.45 - m45 * 0.45);

  const camZ =
    w0 * (11.6 - smoothstep(0.0, 4.4, t) * 1.95) +
    w1 * 10.6 +
    w2 * 10.8 +
    w3 * 11.2 +
    w4 * (10.6 - m45 * 0.85);

  const lookX = w1 * -0.15 + w3 * 0.2;
  const lookY = w0 * -0.35 + w1 * 0.08 + w2 * 0.08 + w3 * -0.05 + w4 * 0.02;
  const lookZ = w0 * -1.4 + w3 * -0.35;

  // Generous centered Screenshot 04 climax window (strictly 0 once appReveal starts!)
  const scene5Brand = windowFade(t, 26.25, 27.1, 29.0, 29.65);
  const scene5Portal = windowFade(t, 26.45, 27.3, 29.0, 29.65);
  const appReveal = smoothstep(INTRO_APP_HANDOFF_START, 32.0, t);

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
    scene1Text: windowFade(t, 0.75, 1.65, 3.65, 4.45),
    scene2Text: windowFade(t, 7.25, 8.15, 10.05, 10.85),
    scene3Text: windowFade(t, 13.5, 14.35, 16.95, 17.75),
    scene3Cards: windowFade(t, 14.0, 14.9, 16.9, 17.65),
    scene3StreamProgress: smoothstep(13.0, 14.8, t) * (1 - smoothstep(17.3, 18.2, t)),
    scene3CoreGlow: windowFade(t, 12.5, 13.7, 17.2, 18.2),
    scene4Text: windowFade(t, 20.4, 21.25, 23.1, 23.85),
    scene4Card: windowFade(t, 20.55, 21.4, 23.15, 23.9),
    scene5Brand,
    scene5Portal,
    appReveal,
    ambientBlend: smoothstep(30.6, INTRO_TOTAL_DURATION, t),
    camX,
    camY,
    camZ,
    lookX,
    lookY,
    lookZ,
    complete: t >= INTRO_TOTAL_DURATION,
  };
}
