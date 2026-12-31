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

function bandWeight(p: number, a: number, b: number, c: number, d: number): number {
  if (p <= a || p >= d) return 0;
  if (p < b) {
    const t = (p - a) / Math.max(0.0001, b - a);
    return t * t * (3 - 2 * t);
  }
  if (p > c) {
    const t = (d - p) / Math.max(0.0001, d - c);
    return t * t * (3 - 2 * t);
  }
  return 1;
}

interface DustSeed {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  kind: 0 | 1 | 2;
}

interface NetNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  flank: number; // -1 left, 1 right
}

interface DocOutline {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rot: number;
  speed: number;
  phase: number;
}

/**
 * Unified, scroll-evolving, dual-mode animated background universe for the
 * entire Precision landing page (from Hero to Footer).
 *
 * - Single DPR-scaled Canvas 2D layer (zero extra WebGL contexts).
 * - Batched path fills + pre-rendered radial glow sprites + cached scroll metrics
 *   (no per-frame layout reflows or gradient allocations).
 * - Smoothly transforms across 8 scroll-linked visual environments with zero hard cuts.
 * - Dedicated palette & visual weight for BOTH Dark Mode (Aubergine & Champagne universe)
 *   AND Light Mode (Warm Porcelain editorial plum & antique-gold universe).
 * - Honors prefers-reduced-motion, pauses when tab is hidden, scales down on mobile.
 */
export function LandingUniverseCanvas() {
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
    const dustCount = isMobile ? 64 : 135;
    const waveCols = isMobile ? 68 : 130;
    const netCount = isMobile ? 20 : 38;

    const dust: DustSeed[] = Array.from({ length: dustCount }, (_, i) => ({
      x: ((i * 73.13) % 100) / 100,
      y: ((i * 41.79) % 100) / 100,
      vx: (((i * 19) % 10) - 4.5) * 0.0018,
      vy: -0.002 - ((i * 13) % 7) * 0.0007,
      size: 0.9 + ((i * 29) % 10) * 0.16,
      phase: (i * 1.618) % (Math.PI * 2),
      kind: (i % 3) as 0 | 1 | 2,
    }));

    const netNodes: NetNode[] = Array.from({ length: netCount }, (_, i) => {
      const flank = i % 2 === 0 ? -1 : 1;
      const bandX = flank < 0 ? 0.04 + ((i * 23) % 34) / 100 : 0.62 + ((i * 29) % 34) / 100;
      return {
        x: bandX,
        y: 0.08 + ((i * 53) % 84) / 100,
        vx: (((i * 17) % 9) - 4) * 0.0035,
        vy: (((i * 31) % 9) - 4) * 0.003,
        phase: (i * 0.97) % (Math.PI * 2),
        flank,
      };
    });

    const docOutlines: DocOutline[] = [
      { cx: 0.11, cy: 0.3, w: 120, h: 158, rot: -0.18, speed: 0.25, phase: 0.4 },
      { cx: 0.89, cy: 0.28, w: 132, h: 170, rot: 0.16, speed: 0.22, phase: 1.8 },
      { cx: 0.14, cy: 0.74, w: 108, h: 140, rot: 0.12, speed: 0.2, phase: 3.1 },
      { cx: 0.86, cy: 0.72, w: 118, h: 152, rot: -0.14, speed: 0.24, phase: 4.5 },
    ];

    // Pre-rendered radial glow sprites (eliminates per-frame gradient allocations & CPU fills)
    const createGlowSprite = (r: number, g: number, b: number): HTMLCanvasElement => {
      const size = 128;
      const off = document.createElement("canvas");
      off.width = size;
      off.height = size;
      const octx = off.getContext("2d");
      if (octx) {
        const half = size / 2;
        const grad = octx.createRadialGradient(half, half, 0, half, half, half);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
        grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.34)`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        octx.fillStyle = grad;
        octx.fillRect(0, 0, size, size);
      }
      return off;
    };

    const sprites = {
      darkPlum: createGlowSprite(96, 24, 98),
      darkMagenta: createGlowSprite(186, 46, 134),
      darkGold: createGlowSprite(225, 174, 90),
      lightPlum: createGlowSprite(116, 52, 122),
      lightGold: createGlowSprite(196, 150, 74),
      lightRose: createGlowSprite(164, 72, 114),
    };

    // Observe theme changes from ThemeToggle AND OS prefers-color-scheme
    const metaEl = document.querySelector('meta[name="color-scheme"]');
    const metaObserver = new MutationObserver(() => {
      isDark = detectIsDark();
      if (reduceMotion) renderFrame(0);
    });
    if (metaEl) metaObserver.observe(metaEl, { attributes: true, attributeFilter: ["content"] });

    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    const onMedia = () => {
      isDark = detectIsDark();
      if (reduceMotion) renderFrame(0);
    };
    media?.addEventListener("change", onMedia);

    // Cache scroll metrics outside rAF to avoid per-frame layout reflows
    let cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    let latestScrollY = window.scrollY;
    const updateScrollMetrics = () => {
      cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      latestScrollY = window.scrollY;
    };
    const onScroll = () => {
      latestScrollY = window.scrollY;
    };
    const resizeObserver =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(() => {
            cachedMaxScroll = Math.max(
              1,
              document.documentElement.scrollHeight - window.innerHeight,
            );
          })
        : null;
    resizeObserver?.observe(document.documentElement);

    const onResize = () => {
      resize();
      updateScrollMetrics();
    };

    let smoothScroll = Math.max(0, Math.min(1, latestScrollY / cachedMaxScroll));
    let targetPx = 0;
    let targetPy = 0;
    let smoothPx = 0;
    let smoothPy = 0;
    let isTabVisible = !document.hidden;

    const onPointer = (e: PointerEvent) => {
      targetPx = (e.clientX / Math.max(1, width) - 0.5) * 24;
      targetPy = (e.clientY / Math.max(1, height) - 0.5) * 16;
    };
    const onVis = () => {
      isTabVisible = !document.hidden;
    };

    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", onVis);

    const stampGlow = (
      sprite: HTMLCanvasElement,
      x: number,
      y: number,
      r: number,
      alpha: number,
    ) => {
      if (alpha <= 0.005) return;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    };

    const drawParticleWaves = (
      t: number,
      weight: number,
      baseY: number,
      ampScale: number,
      includeOrbit: boolean,
    ) => {
      if (weight <= 0.01) return;
      const rows = isMobile ? 5 : 7;

      // Batch all dots into 6 fill calls (3 depth tiers x 2 brand hues) instead of 910 calls
      for (let tier = 0; tier < 3; tier++) {
        const tierAlpha = weight * (tier === 0 ? 0.24 : tier === 1 ? 0.42 : 0.62);
        const goldColor = isDark
          ? `rgba(255, 208, 122, ${(tierAlpha * 0.92).toFixed(3)})`
          : `rgba(154, 108, 32, ${(tierAlpha * 0.64).toFixed(3)})`;
        const roseColor = isDark
          ? `rgba(226, 74, 188, ${(tierAlpha * 0.85).toFixed(3)})`
          : `rgba(104, 42, 108, ${(tierAlpha * 0.54).toFixed(3)})`;

        for (let huePass = 0; huePass < 2; huePass++) {
          ctx.fillStyle = huePass === 0 ? goldColor : roseColor;
          ctx.beginPath();
          for (let r = 0; r < rows; r++) {
            const depth = r / (rows - 1);
            const rowTier = depth < 0.34 ? 0 : depth < 0.68 ? 1 : 2;
            if (rowTier !== tier) continue;

            const yRow = baseY + (depth - 0.25) * height * 0.34;
            for (let i = 0; i < waveCols; i++) {
              const u = i / (waveCols - 1);
              const w1 =
                Math.sin(u * Math.PI * 2.8 + t * (0.28 + depth * 0.08) + depth * 1.9) *
                height *
                0.075 *
                ampScale;
              const crest = Math.max(0, 1 - (w1 + height * 0.08) / (height * 0.16));
              const isGold = crest > 0.54 || (i + r) % 3 === 0;
              if ((huePass === 0) !== isGold) continue;

              const w2 =
                Math.cos(u * Math.PI * 4.9 - t * 0.19 + depth * 3.1) * height * 0.032 * ampScale;
              const x = u * width + smoothPx * (0.25 + depth * 0.45);
              const py = yRow + w1 + w2 + smoothPy * (0.15 + depth * 0.25);
              const rad = 1.0 + depth * 1.35 + crest * 0.6;
              ctx.moveTo(x + rad, py);
              ctx.arc(x, py, rad, 0, Math.PI * 2);
            }
          }
          ctx.fill();
        }
      }

      if (includeOrbit) {
        ctx.save();
        ctx.translate(width * 0.72 + smoothPx * 0.35, height * 0.47 + smoothPy * 0.28);
        ctx.rotate(-0.18 + Math.sin(t * 0.16) * 0.04);
        ctx.strokeStyle = isDark
          ? `rgba(255, 210, 128, ${(0.18 * weight).toFixed(3)})`
          : `rgba(146, 102, 30, ${(0.2 * weight).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.min(width, 1400) * 0.26, height * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawContours = (t: number, weight: number) => {
      if (weight <= 0.01) return;
      const lines = isMobile ? 6 : 10;
      ctx.lineWidth = 1;
      for (let l = 0; l < lines; l++) {
        const u = l / (lines - 1);
        const yBase = height * (0.12 + u * 0.8);
        const alpha = (isDark ? 0.14 : 0.17) * weight;
        ctx.strokeStyle = isDark
          ? l % 2 === 0
            ? `rgba(201, 168, 106, ${alpha.toFixed(3)})`
            : `rgba(214, 72, 178, ${(alpha * 1.1).toFixed(3)})`
          : l % 2 === 0
            ? `rgba(138, 98, 28, ${(alpha * 1.15).toFixed(3)})`
            : `rgba(116, 48, 118, ${(alpha * 0.92).toFixed(3)})`;
        ctx.beginPath();
        for (let x = -20; x <= width + 20; x += 28) {
          const xn = x / width;
          const y =
            yBase +
            Math.sin(xn * Math.PI * 3.0 + t * 0.28 + l * 0.7) * 28 +
            Math.cos(xn * Math.PI * 5.0 - t * 0.18 + l * 1.1) * 14 +
            smoothPy * 0.25;
          if (x === -20) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    };

    const drawFlowStreams = (t: number, weight: number) => {
      if (weight <= 0.01) return;
      const bands = isMobile ? 4 : 7;
      const pulseSprite = isDark ? sprites.darkGold : sprites.lightGold;
      for (let b = 0; b < bands; b++) {
        const yBase = height * (0.16 + (b / Math.max(1, bands - 1)) * 0.68);
        ctx.strokeStyle = isDark
          ? b % 2 === 0
            ? `rgba(255, 204, 116, ${(0.16 * weight).toFixed(3)})`
            : `rgba(220, 68, 182, ${(0.17 * weight).toFixed(3)})`
          : b % 2 === 0
            ? `rgba(148, 104, 30, ${(0.18 * weight).toFixed(3)})`
            : `rgba(112, 46, 112, ${(0.15 * weight).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 30) {
          const xn = x / width;
          const y = yBase + Math.sin(xn * Math.PI * 2.4 + b * 0.9 - t * 0.4) * 26;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Traveling luminous pulse packet along each stream
        const px = (((t * (0.09 + b * 0.018) + b * 0.27) % 1.2) - 0.1) * width;
        const py = yBase + Math.sin((px / width) * Math.PI * 2.4 + b * 0.9 - t * 0.4) * 26;
        stampGlow(pulseSprite, px, py, 28, (isDark ? 0.34 : 0.24) * weight);
      }
    };

    const drawNeuralNetwork = (t: number, weight: number) => {
      if (weight <= 0.01) return;
      const pts = netNodes.map((n) => ({
        x: ((((n.x + Math.sin(t * 0.35 + n.phase) * 0.028 + n.vx * t * 0.2) % 1) + 1) % 1) * width,
        y:
          ((((n.y + Math.cos(t * 0.28 + n.phase * 1.2) * 0.032 + n.vy * t * 0.2) % 1) + 1) % 1) *
          height,
        flank: n.flank,
        phase: n.phase,
      }));

      const maxDist = isMobile ? 130 : 185;
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = isDark
        ? `rgba(226, 152, 206, ${(weight * 0.22).toFixed(3)})`
        : `rgba(98, 44, 106, ${(weight * 0.18).toFixed(3)})`;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!;
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j]!;
          if (a.flank !== b.flank) continue; // Keep center copy crisp & uncluttered!
          if (Math.hypot(a.x - b.x, a.y - b.y) < maxDist) {
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
          }
        }
      }
      ctx.stroke();

      ctx.fillStyle = isDark
        ? `rgba(255, 212, 130, ${(weight * 0.62).toFixed(3)})`
        : `rgba(146, 102, 28, ${(weight * 0.62).toFixed(3)})`;
      ctx.beginPath();
      for (const a of pts) {
        const glow = 0.55 + 0.45 * Math.sin(t * 1.6 + a.phase);
        const rad = 2.0 + glow * 1.1;
        ctx.moveTo(a.x + rad, a.y);
        ctx.arc(a.x, a.y, rad, 0, Math.PI * 2);
      }
      ctx.fill();
    };

    const drawArchitecturalGrid = (t: number, weight: number) => {
      if (weight <= 0.01) return;
      const step = isMobile ? 64 : 88;
      const driftX = (t * 8 + smoothPx * 0.5) % step;
      const driftY = (t * 5 + smoothPy * 0.4) % step;

      ctx.strokeStyle = isDark
        ? `rgba(201, 168, 106, ${(0.145 * weight).toFixed(3)})`
        : `rgba(104, 52, 108, ${(0.145 * weight).toFixed(3)})`;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      for (let x = -step; x < width + step; x += step) {
        ctx.moveTo(x + driftX, 0);
        ctx.lineTo(x + driftX, height);
      }
      for (let y = -step; y < height + step; y += step) {
        ctx.moveTo(0, y + driftY);
        ctx.lineTo(width, y + driftY);
      }
      ctx.stroke();

      // Subtle pulsing node intersections at corners / margins
      ctx.fillStyle = isDark
        ? `rgba(255, 206, 122, ${(weight * 0.58).toFixed(3)})`
        : `rgba(148, 104, 30, ${(weight * 0.55).toFixed(3)})`;
      ctx.beginPath();
      for (let i = 0; i < (isMobile ? 6 : 14); i++) {
        const col = (i * 3 + 1) % Math.max(1, Math.floor(width / step));
        const row = (i * 2 + 1) % Math.max(1, Math.floor(height / step));
        const nx = col * step + driftX;
        const ny = row * step + driftY;
        const pulse = 0.65 + 0.35 * Math.sin(t * 1.5 + i * 1.3);
        const rad = 1.9 + pulse * 0.9;
        ctx.moveTo(nx + rad, ny);
        ctx.arc(nx, ny, rad, 0, Math.PI * 2);
      }
      ctx.fill();
    };

    const drawDocumentOutlines = (t: number, weight: number) => {
      if (weight <= 0.01) return;
      for (const doc of docOutlines) {
        const x = doc.cx * width + smoothPx * 0.4;
        const y = doc.cy * height + Math.sin(t * doc.speed + doc.phase) * 14 + smoothPy * 0.25;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(doc.rot + Math.sin(t * 0.18 + doc.phase) * 0.04);
        const hw = doc.w * 0.5;
        const hh = doc.h * 0.5;
        const fold = 20;
        ctx.strokeStyle = isDark
          ? `rgba(232, 178, 114, ${(0.28 * weight).toFixed(3)})`
          : `rgba(118, 52, 118, ${(0.28 * weight).toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(-hw, -hh);
        ctx.lineTo(hw - fold, -hh);
        ctx.lineTo(hw, -hh + fold);
        ctx.lineTo(hw, hh);
        ctx.lineTo(-hw, hh);
        ctx.closePath();
        ctx.stroke();

        // Subtle inner lines
        ctx.strokeStyle = isDark
          ? `rgba(218, 78, 184, ${(0.22 * weight).toFixed(3)})`
          : `rgba(148, 104, 30, ${(0.24 * weight).toFixed(3)})`;
        ctx.beginPath();
        for (let l = 0; l < 4; l++) {
          const ly = -hh + 44 + l * 22;
          ctx.moveTo(-hw + 18, ly);
          ctx.lineTo(hw - (l % 2 === 0 ? 22 : 42), ly);
        }
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawAmbientDust = (t: number) => {
      // Batch into 3 fill calls (one per hue) instead of 135 individual fills
      for (let kind = 0; kind < 3; kind++) {
        if (isDark) {
          ctx.fillStyle =
            kind === 0
              ? "rgba(255, 212, 128, 0.34)"
              : kind === 1
                ? "rgba(226, 74, 188, 0.28)"
                : "rgba(250, 238, 224, 0.22)";
        } else {
          ctx.fillStyle =
            kind === 0
              ? "rgba(154, 108, 30, 0.26)"
              : kind === 1
                ? "rgba(106, 42, 110, 0.2)"
                : "rgba(143, 58, 93, 0.18)";
        }
        ctx.beginPath();
        for (const p of dust) {
          if (p.kind !== kind) continue;
          const px = ((((p.x + p.vx * t * 0.18) % 1) + 1) % 1) * width + smoothPx * 0.18;
          const py = ((((p.y + p.vy * t * 0.25) % 1) + 1) % 1) * height + smoothPy * 0.12;
          const twinkle = 0.72 + 0.28 * Math.sin(t * 1.4 + p.phase);
          const r = p.size * twinkle;
          ctx.moveTo(px + r, py);
          ctx.arc(px, py, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    };

    const renderFrame = (t: number) => {
      const rawScroll = Math.max(0, Math.min(1, latestScrollY / cachedMaxScroll));
      smoothScroll += (rawScroll - smoothScroll) * 0.14;
      smoothPx += (targetPx - smoothPx) * 0.06;
      smoothPy += (targetPy - smoothPy) * 0.06;

      const s = smoothScroll;

      // 1. Rich continuous base canvas gradient tailored for Dark & Light mode
      const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
      if (isDark) {
        baseGrad.addColorStop(0, "#19081D");
        baseGrad.addColorStop(0.5, "#110815");
        baseGrad.addColorStop(1, "#18081C");
      } else {
        baseGrad.addColorStop(0, "#FCF9F6");
        baseGrad.addColorStop(0.5, "#F8F3EE");
        baseGrad.addColorStop(1, "#F5EFEA");
      }
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Slow-drifting atmospheric radial color fields via pre-rendered sprites
      const drift1X = width * (0.22 + Math.sin(t * 0.14 + s * 3.1) * 0.16);
      const drift1Y = height * (0.34 + Math.cos(t * 0.11) * 0.12);
      const drift2X = width * (0.78 + Math.cos(t * 0.12 + s * 2.5) * 0.14);
      const drift2Y = height * (0.68 + Math.sin(t * 0.15) * 0.12);
      const maxDim = Math.max(width, height);

      if (isDark) {
        stampGlow(sprites.darkPlum, drift1X, drift1Y, maxDim * 0.56, 0.34);
        stampGlow(sprites.darkMagenta, drift2X, drift2Y, maxDim * 0.52, 0.16);
        stampGlow(sprites.darkGold, width * 0.5, height * (0.88 - s * 0.2), maxDim * 0.44, 0.11);
      } else {
        stampGlow(sprites.lightPlum, drift1X, drift1Y, maxDim * 0.58, 0.085);
        stampGlow(sprites.lightGold, drift2X, drift2Y, maxDim * 0.54, 0.1);
        stampGlow(sprites.lightRose, width * 0.5, height * (0.25 + s * 0.5), maxDim * 0.46, 0.065);
      }

      // 3. Scroll-evolving distinct environments aligned to actual section scroll positions
      // (Hero 0.00, Problem 0.05, Flow 0.13, Intelligence 0.22, Architect/Studio 0.38-0.50,
      //  Blueprint/Brief 0.56-0.70, Use Cases 0.78, Demo 0.85, Final CTA & Footer 0.94-1.00)
      const wHero = bandWeight(s, -0.05, 0.0, 0.04, 0.11);
      const wContours = Math.max(
        bandWeight(s, 0.02, 0.055, 0.09, 0.14),
        bandWeight(s, 0.7, 0.76, 0.82, 0.88) * 0.82,
      );
      const wStreams = Math.max(
        bandWeight(s, 0.09, 0.13, 0.175, 0.23),
        bandWeight(s, 0.8, 0.85, 0.9, 0.95) * 0.78,
      );
      const wNeural = bandWeight(s, 0.17, 0.22, 0.3, 0.38);
      const wGrid = bandWeight(s, 0.33, 0.4, 0.49, 0.56);
      const wDocs = bandWeight(s, 0.51, 0.57, 0.67, 0.74);
      const wFinale = bandWeight(s, 0.89, 0.945, 1.05, 1.15);

      drawParticleWaves(t, wHero, height * 0.8, 1.0, true);
      drawContours(t, wContours);
      drawFlowStreams(t, wStreams);
      drawNeuralNetwork(t, wNeural);
      drawArchitecturalGrid(t, wGrid);
      drawDocumentOutlines(t, wDocs);
      // Center finale waves behind the CTA band (above the footer) so both CTA & footer feel alive
      drawParticleWaves(t + 1.4, wFinale, height * 0.38, 1.25, false);
      if (wFinale > 0.05) {
        stampGlow(
          isDark ? sprites.darkMagenta : sprites.lightRose,
          width * 0.5,
          height * 0.34,
          maxDim * 0.46,
          (isDark ? 0.24 : 0.12) * wFinale,
        );
        stampGlow(
          isDark ? sprites.darkGold : sprites.lightGold,
          width * 0.5,
          height * 0.48,
          maxDim * 0.38,
          (isDark ? 0.14 : 0.095) * wFinale,
        );
      }

      // 4. Fine continuous floating particle field connecting every band seamlessly
      drawAmbientDust(t);
    };

    let rafId = 0;
    let disposed = false;
    const tStart = performance.now();

    const loop = (now: number) => {
      if (disposed) return;
      if (isTabVisible) {
        renderFrame((now - tStart) / 1000);
      }
      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    renderFrame(0);
    if (!reduceMotion) {
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      metaObserver.disconnect();
      resizeObserver?.disconnect();
      media?.removeEventListener("change", onMedia);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="landing-universe-canvas"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full transform-gpu"
    />
  );
}
