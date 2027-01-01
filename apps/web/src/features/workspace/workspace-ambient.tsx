"use client";

import { useEffect, useRef } from "react";

/**
 * Restrained workspace ambient layer — soft flowing perimeter ribbon strictly behind
 * the greeting header & lower sidebar edge so dense tables, evidence spans, and brief
 * text always remain calm, crisp, and effortlessly legible in both themes.
 */
export function WorkspaceAmbientBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const detectDark = () => {
      const meta = document.querySelector('meta[name="color-scheme"]');
      const val = meta?.getAttribute("content")?.trim() ?? "light dark";
      if (val === "dark") return true;
      if (val === "light") return false;
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    };

    let isDark = detectDark();
    let width = Math.max(1, window.innerWidth);
    let height = Math.max(1, window.innerHeight);

    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const cols = width < 768 ? 48 : 88;
    const drawWave = (t: number) => {
      ctx.clearRect(0, 0, width, height);

      // Subtle atmospheric wash behind top-center greeting only
      const topGlow = ctx.createRadialGradient(width * 0.56, 80, 10, width * 0.56, 80, 420);
      if (isDark) {
        topGlow.addColorStop(0, "rgba(196, 46, 152, 0.2)");
        topGlow.addColorStop(0.55, "rgba(104, 24, 98, 0.08)");
        topGlow.addColorStop(1, "rgba(0,0,0,0)");
      } else {
        topGlow.addColorStop(0, "rgba(196, 150, 74, 0.12)");
        topGlow.addColorStop(0.55, "rgba(116, 52, 122, 0.05)");
        topGlow.addColorStop(1, "rgba(0,0,0,0)");
      }
      ctx.fillStyle = topGlow;
      ctx.fillRect(0, 0, width, 520);

      // Delicate dotted champagne + magenta ribbon along top hero edge
      for (let pass = 0; pass < 2; pass++) {
        const isGold = pass === 0;
        ctx.fillStyle = isDark
          ? isGold
            ? "rgba(255, 206, 122, 0.34)"
            : "rgba(232, 74, 192, 0.3)"
          : isGold
            ? "rgba(154, 108, 32, 0.22)"
            : "rgba(108, 44, 112, 0.18)";
        ctx.beginPath();
        for (let r = 0; r < 3; r++) {
          for (let i = 0; i < cols; i++) {
            const u = i / (cols - 1);
            if (((i + r) % 2 === 0) !== isGold) continue;
            const x = u * width;
            const y =
              92 +
              r * 16 +
              Math.sin(u * Math.PI * 3.1 + t * 0.22 + r * 0.7) * 28 +
              Math.cos(u * Math.PI * 5.0 - t * 0.15) * 10;
            const rad = 0.9 + (r === 1 ? 0.55 : 0.2);
            ctx.moveTo(x + rad, y);
            ctx.arc(x, y, rad, 0, Math.PI * 2);
          }
        }
        ctx.fill();
      }
    };

    const meta = document.querySelector('meta[name="color-scheme"]');
    const mo = new MutationObserver(() => {
      isDark = detectDark();
      if (reduceMotion) drawWave(0);
    });
    if (meta) mo.observe(meta, { attributes: true, attributeFilter: ["content"] });

    window.addEventListener("resize", resize, { passive: true });
    let rafId = 0;
    let disposed = false;
    const t0 = performance.now();
    const loop = (now: number) => {
      if (disposed) return;
      if (!document.hidden) drawWave((now - t0) / 1000);
      if (!reduceMotion) rafId = window.requestAnimationFrame(loop);
    };
    drawWave(0);
    if (!reduceMotion) rafId = window.requestAnimationFrame(loop);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      mo.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full opacity-90"
    />
  );
}
