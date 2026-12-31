"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { RotateCcw } from "lucide-react";
import { PrecisionWordmark } from "@/components/brand/precision-mark";
import { CinematicIntro, type OverlayUpdateFn } from "./cinematic-intro";
import { ParticleStage, type StageTickFn } from "./particle-stage";
import { PrecisionLanding } from "./precision-landing";
import { PrecisionSoundscape } from "./soundscape";
import {
  INTRO_SCENES,
  INTRO_TOTAL_DURATION,
  sampleTimeline,
  smootherstep,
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

function buildDynamicStageLighting(envWeights: readonly [number, number, number, number, number]): string {
  const [w0, w1, w2, w3, w4] = envWeights;
  return [
    `radial-gradient(ellipse 90% 46% at 50% 94%, rgba(255,168,66,${(0.22 * w0).toFixed(3)}) 0%, transparent 62%)`,
    `radial-gradient(ellipse 78% 56% at 38% 52%, rgba(214,46,176,${(0.25 * w1).toFixed(3)}) 0%, transparent 68%)`,
    `radial-gradient(ellipse 36% 38% at 50% 48%, rgba(255,186,96,${(0.16 * w2).toFixed(3)}) 0%, transparent 68%), radial-gradient(ellipse 58% 54% at 50% 50%, rgba(196,40,164,${(0.26 * w2).toFixed(3)}) 0%, transparent 66%)`,
    `radial-gradient(ellipse 80% 54% at 52% 52%, rgba(168,36,144,${(0.28 * w3).toFixed(3)}) 0%, transparent 70%)`,
    `radial-gradient(ellipse 72% 46% at 50% 34%, rgba(255,180,82,${(0.2 * w4).toFixed(3)}) 0%, transparent 62%), radial-gradient(ellipse 96% 44% at 50% 95%, rgba(226,48,176,${(0.34 * w4).toFixed(3)}) 0%, transparent 64%)`,
  ].join(", ");
}

const INITIAL_STAGE_LIGHTING = buildDynamicStageLighting([1, 0, 0, 0, 0]);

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
  const [activeScene, setActiveScene] = useState<SceneId>(1);
  const [landingVisible, setLandingVisible] = useState(false);

  const timeRef = useRef<number>(0);
  const ambientClockRef = useRef<number>(0);
  const sampleRef = useRef<TimelineSample>(sampleTimeline(0));
  const pausedRef = useRef<boolean>(false);
  const ambientDimRef = useRef<number>(1.0);
  const soundRef = useRef<PrecisionSoundscape | null>(null);
  const modeRef = useRef<ExperienceMode>(mode);
  const activeSceneRef = useRef<SceneId>(1);
  const landingVisibleRef = useRef<boolean>(false);

  const stageTickRef = useRef<StageTickFn | null>(null);
  const overlayTickRef = useRef<OverlayUpdateFn | null>(null);
  const stageBgRef = useRef<HTMLDivElement | null>(null);
  const lightingLayerRef = useRef<HTMLDivElement | null>(null);
  const vignetteLayerRef = useRef<HTMLDivElement | null>(null);
  const landingWrapRef = useRef<HTMLDivElement | null>(null);

  const applyVisualSample = useCallback((s: TimelineSample) => {
    sampleRef.current = s;
    ambientDimRef.current =
      modeRef.current === "playing"
        ? 1.0 - s.ambientBlend * 0.96
        : modeRef.current === "reduced"
          ? 0.25
          : 0.36;

    if (stageBgRef.current) {
      stageBgRef.current.style.opacity = s.stageFade.toFixed(4);
    }

    if (lightingLayerRef.current) {
      lightingLayerRef.current.style.background = buildDynamicStageLighting(s.envWeights);
      lightingLayerRef.current.style.opacity = s.stageFade.toFixed(4);
    }

    if (vignetteLayerRef.current) {
      const vignetteFade = 1 - smootherstep(29.5, 30.55, s.time);
      vignetteLayerRef.current.style.opacity = (s.stageFade * vignetteFade).toFixed(4);
    }

    if (landingWrapRef.current && modeRef.current === "playing") {
      landingWrapRef.current.style.opacity = s.appReveal.toFixed(4);
      landingWrapRef.current.style.visibility = s.appReveal > 0.002 ? "visible" : "hidden";
      landingWrapRef.current.style.transform =
        s.appReveal < 0.995
          ? `translate3d(0, ${((1 - s.appReveal) * 10).toFixed(2)}px, 0)`
          : "none";
    }

    overlayTickRef.current?.(s);
    stageTickRef.current?.(s, ambientClockRef.current, ambientDimRef.current);

    if (s.activeScene !== activeSceneRef.current) {
      activeSceneRef.current = s.activeScene;
      setActiveScene(s.activeScene);
    }

    const shouldShowLanding = s.appReveal > 0.002;
    if (shouldShowLanding !== landingVisibleRef.current) {
      landingVisibleRef.current = shouldShowLanding;
      setLandingVisible(shouldShowLanding);
    }
  }, []);

  const registerStageTick = useCallback(
    (fn: StageTickFn | null) => {
      stageTickRef.current = fn;
      if (fn) {
        fn(sampleRef.current, ambientClockRef.current, ambientDimRef.current);
      }
    },
    [],
  );

  const registerOverlayUpdate = useCallback((fn: OverlayUpdateFn | null) => {
    overlayTickRef.current = fn;
    if (fn) {
      fn(sampleRef.current);
    }
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
    soundRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    modeRef.current = mode;
    ambientDimRef.current = mode === "playing" ? 1.0 : mode === "reduced" ? 0.25 : 0.36;
  }, [mode]);

  useEffect(() => {
    if (landingWrapRef.current) {
      const s = sampleRef.current;
      landingWrapRef.current.style.opacity = mode === "completed" ? "1" : s.appReveal.toFixed(4);
      landingWrapRef.current.style.visibility =
        mode === "completed" || s.appReveal > 0.002 ? "visible" : "hidden";
      landingWrapRef.current.style.transform =
        mode === "completed" || s.appReveal >= 0.995
          ? "none"
          : `translate3d(0, ${((1 - s.appReveal) * 12).toFixed(2)}px, 0)`;
    }
    if (mode === "playing") {
      const s = sampleRef.current;
      const fadeStr = s.stageFade.toFixed(4);
      const vignetteFade = 1 - smootherstep(29.5, 30.55, s.time);
      if (stageBgRef.current) stageBgRef.current.style.opacity = fadeStr;
      if (vignetteLayerRef.current) {
        vignetteLayerRef.current.style.opacity = (s.stageFade * vignetteFade).toFixed(4);
      }
      if (lightingLayerRef.current) {
        lightingLayerRef.current.style.background = buildDynamicStageLighting(s.envWeights);
        lightingLayerRef.current.style.opacity = fadeStr;
      }
    }
  }, [mode, landingVisible]);

  // Single unified 60/120Hz rAF master loop driving WebGL, DOM overlays, lighting & audio cues
  useEffect(() => {
    soundRef.current = new PrecisionSoundscape();
    let rafId = 0;
    let lastNow = performance.now();
    let disposed = false;

    const tick = (now: number) => {
      if (disposed) return;

      if (document.hidden) {
        lastNow = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      if (modeRef.current === "playing") {
        if (!pausedRef.current) {
          timeRef.current = Math.min(INTRO_TOTAL_DURATION, timeRef.current + dt);
          ambientClockRef.current += dt;
        }

        const nextSample = sampleTimeline(timeRef.current);
        soundRef.current?.updateScene(nextSample.activeScene);
        applyVisualSample(nextSample);

        if (nextSample.complete && !pausedRef.current) {
          modeRef.current = "completed";
          ambientDimRef.current = 0.36;
          setOverrideMode("completed");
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
  }, [applyVisualSample]);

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
    pausedRef.current = false;
    setPaused(false);
    modeRef.current = "completed";
    landingVisibleRef.current = true;
    setLandingVisible(true);
    setOverrideMode("completed");
    applyVisualSample(endSample);
  }, [applyVisualSample]);

  const handleReplay = useCallback(() => {
    timeRef.current = 0;
    ambientClockRef.current = 0;
    const startSample = sampleTimeline(0);
    pausedRef.current = false;
    setPaused(false);
    activeSceneRef.current = 1;
    setActiveScene(1);
    landingVisibleRef.current = false;
    setLandingVisible(false);
    modeRef.current = "playing";
    setOverrideMode("playing");
    soundRef.current?.reset();
    if (soundEnabled) {
      soundRef.current?.setPaused(false);
      soundRef.current?.updateScene(1);
    }
    applyVisualSample(startSample);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [applyVisualSample, soundEnabled]);

  const handleSeekScene = useCallback(
    (sceneId: SceneId) => {
      const meta = INTRO_SCENES.find((s) => s.id === sceneId);
      if (!meta) return;
      timeRef.current = meta.anchor;
      const s = sampleTimeline(meta.anchor);
      soundRef.current?.reset();
      soundRef.current?.updateScene(sceneId);
      applyVisualSample(s);
    },
    [applyVisualSample],
  );

  const handleSeekTime = useCallback(
    (rawTime: number) => {
      const clamped = Math.max(0, Math.min(INTRO_TOTAL_DURATION, rawTime));
      timeRef.current = clamped;
      const s = sampleTimeline(clamped);
      soundRef.current?.updateScene(s.activeScene);
      applyVisualSample(s);
      if (s.complete) {
        modeRef.current = "completed";
        setOverrideMode("completed");
      }
    },
    [applyVisualSample],
  );

  // Keyboard shortcuts during cinematic playback (Space = pause/resume, Escape = skip)
  useEffect(() => {
    if (mode !== "playing") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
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

  // Simplified immediate brand reveal for prefers-reduced-motion users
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
    <div className="relative min-h-dvh w-full overflow-x-clip bg-[var(--bg)] text-[var(--fg)]">
      {mode === "playing" ? (
        <>
          {/* Dedicated dark velvet stage backdrop that dissolves cleanly to var(--bg) during handoff */}
          <div
            ref={stageBgRef}
            aria-hidden="true"
            className="cinematic-stage pointer-events-none fixed inset-0 z-0"
          />

          <div
            ref={lightingLayerRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0"
            style={{ background: INITIAL_STAGE_LIGHTING }}
          />

          <div className="pointer-events-none fixed inset-0 z-0">
            <ParticleStage
              sampleRef={sampleRef}
              pausedRef={pausedRef}
              ambientDimRef={ambientDimRef}
              registerTick={registerStageTick}
            />
          </div>

          <div
            ref={vignetteLayerRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[1]"
            style={{
              background:
                "radial-gradient(ellipse 88% 78% at 50% 48%, rgba(18,4,22,0) 42%, rgba(11,2,14,0.58) 100%)",
            }}
          />

          <CinematicIntro
            activeScene={activeScene}
            paused={paused}
            soundEnabled={soundEnabled}
            onTogglePause={handleTogglePause}
            onToggleSound={handleToggleSound}
            onSkip={handleSkip}
            onSeekScene={handleSeekScene}
            onSeekTime={handleSeekTime}
            registerOverlayUpdate={registerOverlayUpdate}
          />
        </>
      ) : null}

      {mode === "completed" || landingVisible ? (
        <div
          ref={landingWrapRef}
          className="relative z-10"
          style={{
            opacity: mode === "completed" ? 1 : 0,
            visibility: mode === "completed" ? "visible" : "hidden",
          }}
        >
          <PrecisionLanding onReplayIntro={handleReplay} revealOpacity={1} />
        </div>
      ) : null}
    </div>
  );
}
