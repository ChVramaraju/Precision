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

interface ParticleStageProps {
  /** Ref supplying the latest master timeline sample without causing React re-renders per frame. */
  sampleRef: React.RefObject<TimelineSample>;
  /** True when the intro is paused (still renders pointer parallax gently on ambient wave, freezes morph time). */
  pausedRef: React.RefObject<boolean>;
  /** Dimming multiplier (1.0 during intro, softer ~0.42 behind the real landing page). */
  ambientDimRef: React.RefObject<number>;
  /** Called once when WebGL is ready or fails cleanly (allows CSS fallback). */
  onStatusChange?: (status: "ready" | "fallback") => void;
}

function getDeviceParticleCount(): number {
  if (typeof window === "undefined") return 22000;
  const w = window.innerWidth;
  if (w < 640) return 12000;
  if (w < 1024) return 22000;
  return 40000;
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

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x000000, 0);
    renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );

    const canvas = renderer.domElement;
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.setAttribute("aria-hidden", "true");
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || window.innerWidth) /
        Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      60,
    );

    // ------------------------------------------------------------------
    // 1. Primary Continuous GPU Particle Buffer (single draw call!)
    // ------------------------------------------------------------------
    const count = getDeviceParticleCount();
    const formations = buildParticleFormations(count);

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

    geometry.setAttribute("aSize", new THREE.BufferAttribute(formations.sizes, 1));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(formations.seeds, 1));
    geometry.setAttribute("aLayer", new THREE.BufferAttribute(formations.layers, 1));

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
        uPixelRatio: { value: pixelRatio },
        uAmbientDim: { value: 1.0 },
        uBloomPass: { value: 0.0 },
        uS3CardFade: { value: 0.0 },
        uS5OverlayLock: { value: 0.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geometry, particleMaterial);
    points.frustumCulled = false;
    scene.add(points);

    // Lightweight dual-pass optical Deep-Glow aura sharing the exact same BufferGeometry!
    const bloomMaterial = particleMaterial.clone();
    bloomMaterial.uniforms = THREE.UniformsUtils.clone(particleMaterial.uniforms);
    bloomMaterial.uniforms.uBloomPass!.value = 1.0;
    const bloomPoints = new THREE.Points(geometry, bloomMaterial);
    bloomPoints.frustumCulled = false;
    scene.add(bloomPoints);

    // ------------------------------------------------------------------
    // 2. Animated Glowing Filament Ribbons & Data Streams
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
          uSpeed: { value: c.group === "stream3" ? 0.52 : 0.24 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(fGeo, fMat);
      line.frustumCulled = false;
      scene.add(line);
      filamentItems.push({ group: c.group, geometry: fGeo, material: fMat });
    }

    // ------------------------------------------------------------------
    // 3. Subtle Pointer Parallax & Resize Handling
    // ------------------------------------------------------------------
    let targetPx = 0;
    let targetPy = 0;
    let smoothPx = 0;
    let smoothPy = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      targetPx = nx * 0.42;
      targetPy = -ny * 0.24;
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
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // ------------------------------------------------------------------
    // 4. Single Render Loop (driven strictly by sampleRef + gentle ambient drift)
    // ------------------------------------------------------------------
    let rafId = 0;
    let ambientClock = 0;
    let lastPerf = performance.now();
    let disposed = false;

    const renderFrame = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastPerf) / 1000));
      lastPerf = now;

      const s = sampleRef.current;
      if (!pausedRef.current) {
        ambientClock += dt;
      }

      smoothPx += (targetPx - smoothPx) * Math.min(1, dt * 3.5);
      smoothPy += (targetPy - smoothPy) * Math.min(1, dt * 3.5);

      const uTime = pausedRef.current ? s.time : ambientClock;
      const dim = ambientDimRef.current;
      // Skip expensive WebGL draws when parent layer is hidden (e.g., Warm Porcelain Light mode)
      const parentOpacity = container.parentElement
        ? Number.parseFloat(window.getComputedStyle(container.parentElement).opacity || "1")
        : 1;
      if (dim <= 0.001 || parentOpacity <= 0.01) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }

      particleMaterial.uniforms.uTime!.value = uTime;
      particleMaterial.uniforms.uM01!.value = s.m01;
      particleMaterial.uniforms.uM12!.value = s.m12;
      particleMaterial.uniforms.uM23!.value = s.m23;
      particleMaterial.uniforms.uM34!.value = s.m34;
      particleMaterial.uniforms.uM45!.value = s.m45;
      particleMaterial.uniforms.uAmbientDim!.value = dim;
      particleMaterial.uniforms.uS3CardFade!.value = s.scene3Cards;
      particleMaterial.uniforms.uS5OverlayLock!.value = Math.max(s.scene5Brand, s.scene5Portal);

      bloomMaterial.uniforms.uTime!.value = uTime;
      bloomMaterial.uniforms.uM01!.value = s.m01;
      bloomMaterial.uniforms.uM12!.value = s.m12;
      bloomMaterial.uniforms.uM23!.value = s.m23;
      bloomMaterial.uniforms.uM34!.value = s.m34;
      bloomMaterial.uniforms.uM45!.value = s.m45;
      bloomMaterial.uniforms.uAmbientDim!.value = dim;
      bloomMaterial.uniforms.uS3CardFade!.value = s.scene3Cards;
      bloomMaterial.uniforms.uS5OverlayLock!.value = Math.max(s.scene5Brand, s.scene5Portal);

      // Update filament groups cleanly against the 33.0s full-world clock
      const t = s.time;
      for (const item of filamentItems) {
        item.material.uniforms.uTime!.value = uTime;
        let op = 0;
        let draw = 1;
        switch (item.group) {
          case "threads1":
            op = smoothstep(6.6, 7.9, t) * (1 - smoothstep(10.6, 11.7, t)) * 0.68;
            draw = smoothstep(6.4, 8.3, t);
            break;
          case "stream3":
            op = s.scene3StreamProgress * 0.96;
            draw = smoothstep(12.7, 14.6, t);
            break;
          case "engine3":
            op = s.scene3CoreGlow * 0.86;
            draw = smoothstep(12.4, 13.7, t);
            break;
          case "grid4":
            op = smoothstep(19.9, 21.2, t) * (1 - smoothstep(23.3, 24.4, t)) * 0.72;
            draw = smoothstep(19.7, 21.4, t);
            break;
          case "orbit5":
            op = s.scene5Brand * 0.92;
            draw = smoothstep(25.9, 27.2, t);
            break;
          default:
            op = 0;
        }
        item.material.uniforms.uOpacity!.value = op * dim * (1 - s.m45);
        item.material.uniforms.uDrawProgress!.value = draw;
      }

      // Gently pull camera back slightly on narrow screens so nothing crops
      const narrowBoost = camera.aspect < 1 ? (1 - camera.aspect) * 5.2 : 0;
      camera.position.set(s.camX + smoothPx, s.camY + smoothPy, s.camZ + narrowBoost);
      camera.lookAt(s.lookX, s.lookY, s.lookZ);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(renderFrame);
    };

    onStatusChange?.("ready");
    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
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
  }, [sampleRef, pausedRef, ambientDimRef, onStatusChange]);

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
