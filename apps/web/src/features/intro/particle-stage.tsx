"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { buildFilamentCurves, buildParticleFormations } from "./formations";
import {
  FILAMENT_FRAGMENT_SHADER,
  FILAMENT_VERTEX_SHADER,
  PARTICLE_FRAGMENT_SHADER,
  PARTICLE_VERTEX_SHADER,
} from "./shaders";
import { smoothstep, type TimelineSample } from "./timeline";

export type StageTickFn = (sample: TimelineSample, ambientTime: number, dim: number) => void;

interface ParticleStageProps {
  /** Ref supplying the latest timeline sample for fallback standalone ticks. */
  sampleRef: React.RefObject<TimelineSample>;
  /** True when playback is paused. */
  pausedRef: React.RefObject<boolean>;
  /** Dimming multiplier (1.0 during intro, tapering cleanly during landing handoff). */
  ambientDimRef: React.RefObject<number>;
  /** Optional hook allowing IntroExperience to drive WebGL in one unified rAF loop. */
  registerTick?: (fn: StageTickFn | null) => void;
  /** Called once when WebGL initializes or falls back to CSS gradient stage. */
  onStatusChange?: (status: "ready" | "fallback") => void;
}

interface DeviceProfile {
  readonly particleCount: number;
  readonly maxPixelRatio: number;
  readonly enableBloom: boolean;
}

function getDeviceProfile(): DeviceProfile {
  if (typeof window === "undefined") {
    return { particleCount: 20000, maxPixelRatio: 1.75, enableBloom: true };
  }
  const w = window.innerWidth;
  const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
  const memory =
    typeof navigator !== "undefined"
      ? ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4)
      : 4;

  if (w < 640 || cores <= 2 || memory <= 2) {
    return { particleCount: 10500, maxPixelRatio: 1.5, enableBloom: true };
  }
  if (w < 1024 || cores <= 4) {
    return { particleCount: 20000, maxPixelRatio: 1.75, enableBloom: true };
  }
  return { particleCount: 36000, maxPixelRatio: 2.0, enableBloom: true };
}

function detectWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

export function ParticleStage({
  sampleRef,
  pausedRef,
  ambientDimRef,
  registerTick,
  onStatusChange,
}: ParticleStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const markFallback = () => {
      queueMicrotask(() => setFallback(true));
      onStatusChange?.("fallback");
    };

    if (!detectWebGL()) {
      markFallback();
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      markFallback();
      return;
    }

    const profile = getDeviceProfile();
    let activePixelRatio = Math.min(window.devicePixelRatio || 1, profile.maxPixelRatio);
    renderer.setPixelRatio(activePixelRatio);
    renderer.setClearColor(0x000000, 0);

    const initW = Math.max(1, container.clientWidth || window.innerWidth);
    const initH = Math.max(1, container.clientHeight || window.innerHeight);
    renderer.setSize(initW, initH);

    const canvas = renderer.domElement;
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.setAttribute("aria-hidden", "true");
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const camera = new THREE.PerspectiveCamera(46, initW / initH, 0.1, 70);

    // ------------------------------------------------------------------
    // 1. Primary GPU Particle Buffer (12 attributes, single geometry)
    // ------------------------------------------------------------------
    const formations = buildParticleFormations(profile.particleCount);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(formations.pos0, 3));
    geometry.setAttribute("aPos1", new THREE.BufferAttribute(formations.pos1, 3));
    geometry.setAttribute("aPos2", new THREE.BufferAttribute(formations.pos2, 3));
    geometry.setAttribute("aPos3", new THREE.BufferAttribute(formations.pos3, 3));
    geometry.setAttribute("aPos4", new THREE.BufferAttribute(formations.pos4, 3));
    geometry.setAttribute("aPos5", new THREE.BufferAttribute(formations.pos5, 3));

    geometry.setAttribute("aCol0", new THREE.BufferAttribute(formations.col0, 3));
    geometry.setAttribute("aCol1", new THREE.BufferAttribute(formations.col1, 3));
    geometry.setAttribute("aCol2", new THREE.BufferAttribute(formations.col2, 3));
    geometry.setAttribute("aCol3", new THREE.BufferAttribute(formations.col3, 3));
    geometry.setAttribute("aCol4", new THREE.BufferAttribute(formations.col4, 3));

    geometry.setAttribute("aMeta", new THREE.BufferAttribute(formations.meta, 3));

    const particleMaterial = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uM01: { value: 0 },
        uM12: { value: 0 },
        uM23: { value: 0 },
        uM34: { value: 0 },
        uM45: { value: 0 },
        uPixelRatio: { value: activePixelRatio },
        uPointScale: { value: 1.0 },
        uAmbientDim: { value: 1.0 },
        uBloomPass: { value: 0.0 },
        uFocusDist: { value: 10.6 },
        uIsCompact: { value: initW < 1024 ? 1.0 : 0.0 },
        uS3CardFade: { value: 0.0 },
        uS5OverlayLock: { value: 0.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geometry, particleMaterial);
    points.frustumCulled = false;
    worldGroup.add(points);

    const bloomMaterial = particleMaterial.clone();
    bloomMaterial.uniforms = THREE.UniformsUtils.clone(particleMaterial.uniforms);
    bloomMaterial.uniforms.uBloomPass!.value = 1.0;
    const bloomPoints = new THREE.Points(geometry, bloomMaterial);
    bloomPoints.frustumCulled = false;
    bloomPoints.visible = profile.enableBloom;
    worldGroup.add(bloomPoints);

    // ------------------------------------------------------------------
    // 2. Animated Glowing Filament Ribbons & Topographic Contours
    // ------------------------------------------------------------------
    const filamentCurves = buildFilamentCurves();
    const filamentItems: {
      group: (typeof filamentCurves)[number]["group"];
      geometry: THREE.BufferGeometry;
      material: THREE.ShaderMaterial;
    }[] = [];

    for (const c of filamentCurves) {
      const fGeo = new THREE.BufferGeometry();
      fGeo.setAttribute("position", new THREE.BufferAttribute(c.positions, 3));
      fGeo.setAttribute("aProgress", new THREE.BufferAttribute(c.progress, 1));
      const fMat = new THREE.ShaderMaterial({
        vertexShader: FILAMENT_VERTEX_SHADER,
        fragmentShader: FILAMENT_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uDrawProgress: { value: 1 },
          uColor: { value: new THREE.Color(c.color[0], c.color[1], c.color[2]) },
          uSpeed: { value: c.group === "stream3" ? 0.42 : c.group === "terrain0" ? 0.16 : 0.24 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(fGeo, fMat);
      line.frustumCulled = false;
      worldGroup.add(line);
      filamentItems.push({ group: c.group, geometry: fGeo, material: fMat });
    }

    // ------------------------------------------------------------------
    // 3. Responsive Framing, Pointer Parallax & Adaptive FPS Guard
    // ------------------------------------------------------------------
    let viewAspect = initW / initH;
    let isCompactViewport = initW < 1024;
    let isShortViewport = initH < 640;

    const applyViewportMetrics = (w: number, h: number) => {
      viewAspect = w / Math.max(1, h);
      isCompactViewport = w < 1024;
      isShortViewport = h < 640;

      // Adapt vertical FOV and world scale smoothly on portrait/narrow screens so lateral
      // 3D compositions remain visible without shrinking focal geometry into a tiny speck.
      const portraitT = viewAspect < 1.15 ? 1 - smoothstep(0.42, 1.15, viewAspect) : 0;
      const worldScale = 1 - portraitT * 0.34;
      worldGroup.scale.setScalar(worldScale);

      camera.fov = 46 + portraitT * 8;
      camera.aspect = viewAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);

      const compactVal = isCompactViewport ? 1.0 : 0.0;
      const pointScaleVal = 1.0 - portraitT * 0.12;
      particleMaterial.uniforms.uIsCompact!.value = compactVal;
      particleMaterial.uniforms.uPointScale!.value = pointScaleVal;
      bloomMaterial.uniforms.uIsCompact!.value = compactVal;
      bloomMaterial.uniforms.uPointScale!.value = pointScaleVal;
    };

    applyViewportMetrics(initW, initH);

    let targetPx = 0;
    let targetPy = 0;
    let smoothPx = 0;
    let smoothPy = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      targetPx = nx * 0.38;
      targetPy = -ny * 0.22;
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
      onStatusChange?.("fallback");
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth || window.innerWidth);
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      applyViewportMetrics(w, h);
    });
    resizeObserver.observe(container);

    // ------------------------------------------------------------------
    // 4. Unified Render Function + Adaptive Frame-Budget Guard
    // ------------------------------------------------------------------
    let lastPerf = performance.now();
    let slowFrameCount = 0;
    let downgraded = false;
    let disposed = false;

    const drawFrame = (s: TimelineSample, ambientTime: number, dim: number) => {
      if (disposed || dim <= 0.001) return;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastPerf) / 1000));
      lastPerf = now;

      // Step down bloom/DPR once if GPU consistently struggles (< 33 fps over 24 active frames)
      if (!downgraded && !pausedRef.current) {
        if (dt > 0.03) {
          slowFrameCount += 1;
          if (slowFrameCount >= 24) {
            downgraded = true;
            bloomPoints.visible = false;
            if (activePixelRatio > 1.25) {
              activePixelRatio = 1.25;
              renderer.setPixelRatio(activePixelRatio);
              particleMaterial.uniforms.uPixelRatio!.value = activePixelRatio;
              bloomMaterial.uniforms.uPixelRatio!.value = activePixelRatio;
            }
          }
        } else {
          slowFrameCount = Math.max(0, slowFrameCount - 1);
        }
      }

      smoothPx += (targetPx - smoothPx) * Math.min(1, dt * 3.5);
      smoothPy += (targetPy - smoothPy) * Math.min(1, dt * 3.5);

      const uTime = pausedRef.current ? s.time : ambientTime;
      const overlayLock = Math.max(s.scene5Brand, s.scene5Portal);

      for (const mat of [particleMaterial, bloomMaterial]) {
        mat.uniforms.uTime!.value = uTime;
        mat.uniforms.uM01!.value = s.m01;
        mat.uniforms.uM12!.value = s.m12;
        mat.uniforms.uM23!.value = s.m23;
        mat.uniforms.uM34!.value = s.m34;
        mat.uniforms.uM45!.value = s.m45;
        mat.uniforms.uAmbientDim!.value = dim;
        mat.uniforms.uFocusDist!.value = s.focusDist;
        mat.uniforms.uS3CardFade!.value = s.scene3Cards;
        mat.uniforms.uS5OverlayLock!.value = overlayLock;
      }

      const portraitT = viewAspect < 1.15 ? 1 - smoothstep(0.42, 1.15, viewAspect) : 0;
      const t = s.time;
      for (const item of filamentItems) {
        item.material.uniforms.uTime!.value = uTime;
        let op = 0;
        let draw = 1;
        switch (item.group) {
          case "terrain0":
            op = smoothstep(0.25, 1.35, t) * (1 - smoothstep(4.3, 5.7, t)) * 0.46;
            draw = smoothstep(0.2, 2.2, t);
            break;
          case "threads1":
            op = smoothstep(6.4, 7.7, t) * (1 - smoothstep(10.6, 11.7, t)) * 0.68;
            draw = smoothstep(6.2, 8.2, t);
            break;
          case "stream3":
            op = s.scene3StreamProgress * 0.96;
            draw = smoothstep(12.7, 14.6, t);
            break;
          case "engine3":
            op = s.scene3CoreGlow * 0.26;
            draw = smoothstep(12.4, 13.7, t);
            break;
          case "grid4":
            op = smoothstep(19.9, 21.2, t) * (1 - smoothstep(23.3, 24.4, t)) * 0.68;
            draw = smoothstep(19.7, 21.4, t);
            break;
          case "orbit5":
            op = s.scene5Brand * (0.34 - portraitT * 0.2);
            draw = smoothstep(25.9, 27.4, t);
            break;
        }
        item.material.uniforms.uOpacity!.value = op * dim * (1 - s.m45);
        item.material.uniforms.uDrawProgress!.value = draw;
      }

      // Responsive camera pullback & subtle vertical framing adjustment on portrait/short viewports
      const narrowPush = portraitT * 3.1 + (isShortViewport ? 1.95 : 0);
      const compactLookShiftY = isCompactViewport ? -0.1 * (s.envWeights[2] + s.envWeights[3]) : 0;

      camera.position.set(
        s.camX + smoothPx,
        s.camY + smoothPy,
        s.camZ + narrowPush,
      );
      camera.lookAt(s.lookX, s.lookY + compactLookShiftY, s.lookZ);

      renderer.render(scene, camera);
    };

    onStatusChange?.("ready");

    let standaloneRaf = 0;
    let standaloneClock = 0;
    let standaloneLast = performance.now();

    if (registerTick) {
      registerTick(drawFrame);
      drawFrame(sampleRef.current, 0, ambientDimRef.current);
    } else {
      const standaloneLoop = (now: number) => {
        if (disposed) return;
        const dt = Math.min(0.05, Math.max(0, (now - standaloneLast) / 1000));
        standaloneLast = now;
        if (!document.hidden) {
          if (!pausedRef.current) standaloneClock += dt;
          drawFrame(sampleRef.current, standaloneClock, ambientDimRef.current);
        }
        standaloneRaf = window.requestAnimationFrame(standaloneLoop);
      };
      standaloneRaf = window.requestAnimationFrame(standaloneLoop);
    }

    return () => {
      disposed = true;
      registerTick?.(null);
      if (standaloneRaf) window.cancelAnimationFrame(standaloneRaf);
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("webglcontextlost", handleContextLost);

      geometry.dispose();
      particleMaterial.dispose();
      bloomMaterial.dispose();
      for (const item of filamentItems) {
        item.geometry.dispose();
        item.material.dispose();
      }
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [sampleRef, pausedRef, ambientDimRef, registerTick, onStatusChange]);

  return (
    <div
      ref={containerRef}
      data-testid="precision-particle-stage"
      data-webgl-status={fallback ? "fallback" : "active"}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {fallback ? (
        <div
          aria-hidden="true"
          className="h-full w-full"
          style={{
            background:
              "radial-gradient(ellipse 75% 45% at 50% 82%, rgba(201,168,106,0.28) 0%, rgba(143,58,93,0.22) 38%, rgba(20,9,24,0) 76%)",
          }}
        />
      ) : null}
    </div>
  );
}
