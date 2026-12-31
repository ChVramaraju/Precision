"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { RotateCcw } from "lucide-react";
import { PrecisionWordmark } from "@/components/brand/precision-mark";
import { CinematicIntro } from "./cinematic-intro";
import { ParticleStage } from "./particle-stage";
import { PrecisionLanding } from "./precision-landing";
import { PrecisionSoundscape } from "./soundscape";
import {
  INTRO_SCENES,
  INTRO_TOTAL_DURATION,
  sampleTimeline,
  type SceneId,
  type TimelineSample,
} from "./timeline";

type ExperienceMode = "playing" | "completed" | "reduced";

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function IntroExperience() {
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );
  const [overrideMode, setOverrideMode] = useState<ExperienceMode | null>(null);
  const mode: ExperienceMode = overrideMode ?? (prefersReducedMotion ? "reduced" : "playing");
  const [paused, setPaused] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [sample, setSample] = useState<TimelineSample>(() => sampleTimeline(0));

  const timeRef = useRef<number>(0);
  const sampleRef = useRef<TimelineSample>(sampleTimeline(0));
  const pausedRef = useRef<boolean>(false);
  const ambientDimRef = useRef<number>(1.0);
  const soundRef = useRef<PrecisionSoundscape | null>(null);
  const modeRef = useRef<ExperienceMode>(mode);

  // Keep refs synchronized for the single rAF loop
  useEffect(() => {
    pausedRef.current = paused;
    soundRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    modeRef.current = mode;
    ambientDimRef.current = mode === "playing" ? 1.0 : mode === "reduced" ? 0.25 : 0.36;
  }, [mode]);

  // Single master animation clock (zero duplicate loops on replay!)
  useEffect(() => {
    soundRef.current = new PrecisionSoundscape();
    let rafId = 0;
    let lastNow = performance.now();
    let lastUiUpdate = 0;
    let disposed = false;

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      if (modeRef.current === "playing" && !pausedRef.current) {
        timeRef.current = Math.min(INTRO_TOTAL_DURATION, timeRef.current + dt);
        const nextSample = sampleTimeline(timeRef.current);
        sampleRef.current = nextSample;
        ambientDimRef.current = 1.0 - nextSample.ambientBlend * 0.64;
        soundRef.current?.updateScene(nextSample.activeScene);

        // Throttle React overlay updates (~30Hz) while Three.js renders at full 60Hz+
        if (now - lastUiUpdate > 32 || nextSample.complete) {
          lastUiUpdate = now;
          setSample(nextSample);
        }

        if (nextSample.complete) {
          modeRef.current = "completed";
          setOverrideMode("completed");
          ambientDimRef.current = 0.36;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, []);

  const handleTogglePause = useCallback(() => {
    setPaused((prev) => !prev);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundRef.current?.setEnabled(next);
      if (next) {
        soundRef.current?.updateScene(sampleRef.current.activeScene);
      }
      return next;
    });
  }, []);

  const handleSkip = useCallback(() => {
    timeRef.current = INTRO_TOTAL_DURATION;
    const endSample = sampleTimeline(INTRO_TOTAL_DURATION);
    sampleRef.current = endSample;
    setSample(endSample);
    setPaused(false);
    setOverrideMode("completed");
    ambientDimRef.current = 0.36;
  }, []);

  const handleReplay = useCallback(() => {
    timeRef.current = 0;
    const startSample = sampleTimeline(0);
    sampleRef.current = startSample;
    setSample(startSample);
    setPaused(false);
    pausedRef.current = false;
    soundRef.current?.reset();
    if (soundEnabled) {
      soundRef.current?.setPaused(false);
      soundRef.current?.updateScene(1);
    }
    modeRef.current = "playing";
    setOverrideMode("playing");
    ambientDimRef.current = 1.0;
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [soundEnabled]);

  const handleSeekScene = useCallback((sceneId: SceneId) => {
    const meta = INTRO_SCENES.find((s) => s.id === sceneId);
    if (!meta) return;
    timeRef.current = meta.anchor;
    const s = sampleTimeline(meta.anchor);
    sampleRef.current = s;
    setSample(s);
    soundRef.current?.reset();
    soundRef.current?.updateScene(sceneId);
  }, []);

  const handleSeekTime = useCallback((rawTime: number) => {
    const clamped = Math.max(0, Math.min(INTRO_TOTAL_DURATION, rawTime));
    timeRef.current = clamped;
    const s = sampleTimeline(clamped);
    sampleRef.current = s;
    setSample(s);
    soundRef.current?.updateScene(s.activeScene);
  }, []);

  // Keyboard shortcuts during cinematic playback (Space = pause/resume, Escape = skip)
  useEffect(() => {
    if (mode !== "playing") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "BUTTON" || tag === "INPUT" || tag === "TEXTAREA" || tag === "A") return;
      if (e.code === "Space") {
        e.preventDefault();
        handleTogglePause();
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleSkip();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, handleTogglePause, handleSkip]);

  // Simplified, calm, instantaneous brand reveal for prefers-reduced-motion users
  if (mode === "reduced") {
    return (
      <div className="relative min-h-dvh w-full bg-[var(--bg)] text-[var(--fg)]">
        <div
          data-testid="reduced-motion-banner"
          className="border-b border-[var(--border)] bg-[var(--surface)]"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <PrecisionWordmark size="sm" tone="auto" />
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
                Reduced motion enabled
              </span>
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3 text-xs font-medium text-[var(--fg)] hover:bg-[var(--surface-elevated)]"
              >
                <RotateCcw className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>Play Intro</span>
              </button>
            </div>
          </div>
        </div>
        <PrecisionLanding onReplayIntro={handleReplay} revealOpacity={1} />
      </div>
    );
  }

  return (
    <div
      className={
        mode === "playing"
          ? "cinematic-stage relative min-h-dvh w-full overflow-x-clip"
          : "relative min-h-dvh w-full overflow-x-clip bg-[var(--bg)] text-[var(--fg)]"
      }
    >
      {/* Dynamic Scene-Synced Velvet Wine-Plum, Electric Magenta & Molten Amber Lighting */}
      {mode === "playing" ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-300"
          style={{
            background: [
              `radial-gradient(ellipse 92% 48% at 50% 94%, rgba(255,168,66,${(0.24 * sample.envWeights[0]).toFixed(3)}) 0%, transparent 62%)`,
              `radial-gradient(ellipse 80% 58% at 40% 52%, rgba(214,46,176,${(0.26 * sample.envWeights[1]).toFixed(3)}) 0%, transparent 68%)`,
              `radial-gradient(ellipse 56% 52% at 50% 50%, rgba(220,48,180,${(0.32 * sample.envWeights[2]).toFixed(3)}) 0%, transparent 66%)`,
              `radial-gradient(ellipse 82% 54% at 52% 52%, rgba(168,36,144,${(0.3 * sample.envWeights[3]).toFixed(3)}) 0%, transparent 70%)`,
              `radial-gradient(ellipse 74% 46% at 50% 34%, rgba(255,180,82,${(0.2 * sample.envWeights[4]).toFixed(3)}) 0%, transparent 62%), radial-gradient(ellipse 98% 44% at 50% 95%, rgba(226,48,176,${(0.36 * sample.envWeights[4]).toFixed(3)}) 0%, transparent 64%)`,
            ].join(", "),
          }}
        />
      ) : null}

      {/* Persistent Living GPU Particle Universe (active only during intro; landing owns its unified dual-mode canvas) */}
      {mode === "playing" ? (
        <>
          <div className="pointer-events-none fixed inset-0 z-0">
            <ParticleStage
              sampleRef={sampleRef}
              pausedRef={pausedRef}
              ambientDimRef={ambientDimRef}
            />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[1]"
            style={{
              background:
                "radial-gradient(ellipse 88% 78% at 50% 48%, rgba(18,4,22,0) 44%, rgba(11,2,14,0.54) 100%)",
            }}
          />
        </>
      ) : null}

      {/* Cinematic 5-Scene Story Overlay */}
      {mode === "playing" ? (
        <CinematicIntro
          sample={sample}
          paused={paused}
          soundEnabled={soundEnabled}
          onTogglePause={handleTogglePause}
          onToggleSound={handleToggleSound}
          onSkip={handleSkip}
          onSeekScene={handleSeekScene}
          onSeekTime={handleSeekTime}
        />
      ) : null}

      {/* Real, Interactive Precision Landing Page (emerges seamlessly after Part A exits!) */}
      {mode === "completed" || sample.appReveal > 0.01 ? (
        <PrecisionLanding
          onReplayIntro={handleReplay}
          revealOpacity={mode === "completed" ? 1 : sample.appReveal}
        />
      ) : null}
    </div>
  );
}
