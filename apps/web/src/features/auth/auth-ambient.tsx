"use client";

import { useEffect, useRef } from "react";

function detectIsDark(): boolean {
  if (typeof document === "undefined") return true;
  const meta = document.querySelector('meta[name="color-scheme"]');
  const content = meta?.getAttribute("content")?.trim() ?? "light dark";
  if (content === "dark") return true;
  if (content === "light") return false;
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

/**
 * Refined ambient Canvas 2D backdrop for Precision authentication routes.
 * Mirrors the landing universe's batched-path & glow-sprite architecture while keeping
 * flowing magenta/champagne waves tucked softly around the viewport perimeter so the
 * authentication card and inputs remain razor-sharp and accessible in both themes.
 */
export function AuthAmbientCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let isDark = detectIsDark();
    let width = Math.max(1, window.innerWidth);
    let height = Math.max(1, window.innerHeight);

    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const isMobile = width < 768;
    const cols = isMobile ? 64 : 120;
    const dustCount = isMobile ? 48 : 96;

    const dust = Array.from({ length: dustCount }, (_, i) => ({
      x: ((i * 61.7) % 100) / 100,
      y: ((i * 37.9) % 100) / 100,
      vx: (((i * 13) % 9) - 4) * 0.0014,
      vy: -0.0016 - ((i * 7) % 6) * 0.0005,
      size: 0.9 + ((i * 19) % 8) * 0.16,
      phase: (i * 1.414) % (Math.PI * 2),
      kind: (i % 3) as 0 | 1 | 2,
    }));

    const makeSprite = (r: number, g: number, b: number) => {
      const size = 128;
      const off = document.createElement("canvas");
      off.width = size;
      off.height = size;
      const octx = off.getContext("2d");
      if (octx) {
        const half = size / 2;
        const grad = octx.createRadialGradient(half, half, 0, half, half, half);
        grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
        grad.addColorStop(0.45, `rgba(${r},${g},${b},0.34)`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        octx.fillStyle = grad;
        octx.fillRect(0, 0, size, size);
      }
      return off;
    };

    const sprites = {
      darkMagenta: makeSprite(212, 48, 166),
      darkGold: makeSprite(238, 178, 92),
      darkPlum: makeSprite(98, 22, 102),
      lightPlum: makeSprite(118, 54, 126),
      lightGold: makeSprite(196, 150, 74),
      lightRose: makeSprite(164, 72, 114),
    };

    const stamp = (sprite: HTMLCanvasElement, x: number, y: number, r: number, alpha: number) => {
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    };

    const metaEl = document.querySelector('meta[name="color-scheme"]');
    const metaObserver = new MutationObserver(() => {
      isDark = detectIsDark();
      if (reduceMotion) render(0);
    });
    if (metaEl) metaObserver.observe(metaEl, { attributes: true, attributeFilter: ["content"] });

    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    const onMedia = () => {
      isDark = detectIsDark();
      if (reduceMotion) render(0);
    };
    media?.addEventListener("change", onMedia);

    let isTabVisible = !document.hidden;
    const onVis = () => {
      isTabVisible = !document.hidden;
    };
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", onVis);

    const drawRibbonWaves = (t: number, yCenter: number, tilt: number, sideFade: boolean) => {
      const rows = isMobile ? 4 : 6;
      for (let tier = 0; tier < 2; tier++) {
        const isGold = tier === 0;
        ctx.fillStyle = isDark
          ? isGold
            ? "rgba(255, 206, 122, 0.52)"
            : "rgba(232, 74, 192, 0.48)"
          : isGold
            ? "rgba(154, 108, 32, 0.34)"
            : "rgba(104, 42, 108, 0.28)";
        ctx.beginPath();
        for (let r = 0; r < rows; r++) {
          const depth = r / Math.max(1, rows - 1);
          for (let i = 0; i < cols; i++) {
            const u = i / (cols - 1);
            const crestMatch = (i + r) % 2 === 0;
            if (isGold !== crestMatch) continue;
            const x = u * width;
            const edgeFactor = sideFade ? Math.abs(u - 0.5) * 2 : 1;
            const y =
              yCenter +
              (u - 0.5) * height * tilt +
              (depth - 0.5) * height * 0.22 +
              Math.sin(u * Math.PI * 2.6 + t * 0.24 + depth * 1.9) * height * 0.085 +
              Math.cos(u * Math.PI * 4.4 - t * 0.16 + depth * 2.7) * height * 0.032;
            const rad = (0.95 + depth * 1.15) * (0.55 + edgeFactor * 0.6);
            ctx.moveTo(x + rad, y);
            ctx.arc(x, y, rad, 0, Math.PI * 2);
          }
        }
        ctx.fill();
      }
    };

    const render = (t: number) => {
      const grad = ctx.createLinearGradient(0, 0, width, height);
      if (isDark) {
        grad.addColorStop(0, "#140518");
        grad.addColorStop(0.5, "#110715");
        grad.addColorStop(1, "#1C061F");
      } else {
        grad.addColorStop(0, "#FCF9F6");
        grad.addColorStop(0.5, "#F7F1EC");
        grad.addColorStop(1, "#F3ECE8");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const maxDim = Math.max(width, height);
      if (isDark) {
        stamp(sprites.darkMagenta, width * 0.08, height * 0.78, maxDim * 0.44, 0.34);
        stamp(sprites.darkGold, width * 0.94, height * 0.64, maxDim * 0.42, 0.24);
        stamp(sprites.darkPlum, width * 0.28, height * 0.2, maxDim * 0.5, 0.34);
      } else {
        stamp(sprites.lightPlum, width * 0.1, height * 0.22, maxDim * 0.48, 0.09);
        stamp(sprites.lightGold, width * 0.92, height * 0.72, maxDim * 0.46, 0.11);
        stamp(sprites.lightRose, width * 0.14, height * 0.86, maxDim * 0.42, 0.075);
      }

      // Perimeter waves sweeping gracefully behind left & right edges
      drawRibbonWaves(t, height * 0.8, -0.18, true);
      drawRibbonWaves(t + 2.2, height * 0.34, 0.24, true);

      // Subtle floating particle dust
      for (let kind = 0; kind < 3; kind++) {
        ctx.fillStyle = isDark
          ? kind === 0
            ? "rgba(255, 212, 128, 0.38)"
            : kind === 1
              ? "rgba(232, 74, 192, 0.32)"
              : "rgba(250, 238, 224, 0.24)"
          : kind === 0
            ? "rgba(154, 108, 30, 0.26)"
            : kind === 1
              ? "rgba(106, 42, 110, 0.22)"
              : "rgba(143, 58, 93, 0.18)";
        ctx.beginPath();
        for (const p of dust) {
          if (p.kind !== kind) continue;
          const px = ((((p.x + p.vx * t * 0.22) % 1) + 1) % 1) * width;
          const py = ((((p.y + p.vy * t * 0.28) % 1) + 1) % 1) * height;
          const twinkle = 0.7 + 0.3 * Math.sin(t * 1.4 + p.phase);
          const r = p.size * twinkle;
          ctx.moveTo(px + r, py);
          ctx.arc(px, py, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    };

    let rafId = 0;
    let disposed = false;
    const t0 = performance.now();
    const loop = (now: number) => {
      if (disposed) return;
      if (isTabVisible) render((now - t0) / 1000);
      if (!reduceMotion) rafId = window.requestAnimationFrame(loop);
    };
    render(0);
    if (!reduceMotion) rafId = window.requestAnimationFrame(loop);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      metaObserver.disconnect();
      media?.removeEventListener("change", onMedia);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="auth-ambient-canvas"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full transform-gpu"
    />
  );
}
