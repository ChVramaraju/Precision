"use client";

import { useEffect, useRef } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileCode2,
  GitFork,
  HelpCircle,
  Layers,
  MessageSquareMore,
  Pause,
  Play,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { PrecisionEmblem, PrecisionWordmark } from "@/components/brand/precision-mark";
import {
  INTRO_SCENES,
  INTRO_TOTAL_DURATION,
  smootherstep,
  type SceneId,
  type TimelineSample,
} from "./timeline";
import { cn } from "@/lib/utils";

export type OverlayUpdateFn = (sample: TimelineSample) => void;

interface CinematicIntroProps {
  activeScene: SceneId;
  paused: boolean;
  soundEnabled: boolean;
  onTogglePause: () => void;
  onToggleSound: () => void;
  onSkip: () => void;
  onSeekScene: (sceneId: SceneId) => void;
  onSeekTime: (time: number) => void;
  registerOverlayUpdate: (fn: OverlayUpdateFn | null) => void;
}

const CLASSIFICATION_ANNOTATIONS = [
  {
    id: "CONFIRMED",
    label: "CONFIRMED",
    subtitle: "Source-backed",
    icon: CheckCircle2,
    fg: "text-[#8EF0BD]",
    ring: "border-[#3ED48B]/80 shadow-[0_0_16px_rgba(62,212,139,0.32)]",
    line: "from-[#3ED48B]/85 to-transparent",
    dash: "",
  },
  {
    id: "UNCLEAR",
    label: "UNCLEAR",
    subtitle: "Needs clarification",
    icon: HelpCircle,
    fg: "text-[#FFD57A]",
    ring: "border-dashed border-[#FFBE45]/85 shadow-[0_0_16px_rgba(255,190,69,0.3)]",
    line: "from-[#FFBE45]/85 to-transparent",
    dash: "border-dashed",
  },
  {
    id: "MISSING",
    label: "MISSING",
    subtitle: "Not specified",
    icon: AlertCircle,
    fg: "text-[#FF9EB1]",
    ring: "border-[#F85676]/85 shadow-[0_0_16px_rgba(248,86,118,0.32)]",
    line: "from-[#F85676]/85 to-transparent",
    dash: "",
  },
  {
    id: "PROPOSED",
    label: "PROPOSED",
    subtitle: "Separated AI suggestion",
    icon: Sparkles,
    fg: "text-[#F0B0FF]",
    ring: "border-dashed border-[#D66BFF]/85 shadow-[0_0_16px_rgba(214,107,255,0.32)]",
    line: "from-[#D66BFF]/85 to-transparent",
    dash: "border-dashed",
  },
] as const;

const BLUEPRINT_ITEMS = [
  "Final Requirements",
  "Core Features",
  "System Architecture",
  "Deliverables",
  "Implementation Plan",
] as const;

const JOURNEY_TILES = [
  { id: "understand", label: "Understand", icon: MessageSquareMore, tilt: "sm:-rotate-3" },
  { id: "clarify", label: "Clarify", icon: Layers, tilt: "sm:rotate-2" },
  { id: "structure", label: "Structure", icon: GitFork, tilt: "sm:-rotate-2" },
  { id: "blueprint", label: "Blueprint", icon: FileCode2, tilt: "sm:rotate-3" },
] as const;

function formatTime(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function setLayerVisible(el: HTMLElement | null, visible: boolean): void {
  if (!el) return;
  el.style.visibility = visible ? "visible" : "hidden";
  if (visible) {
    el.removeAttribute("aria-hidden");
  } else {
    el.setAttribute("aria-hidden", "true");
  }
}

export function CinematicIntro({
  activeScene,
  paused,
  soundEnabled,
  onTogglePause,
  onToggleSound,
  onSkip,
  onSeekScene,
  onSeekTime,
  registerOverlayUpdate,
}: CinematicIntroProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);

  const scene1Ref = useRef<HTMLDivElement | null>(null);
  const scene1LineRef = useRef<HTMLDivElement | null>(null);

  const scene2Ref = useRef<HTMLDivElement | null>(null);
  const scene2DetailRef = useRef<HTMLDivElement | null>(null);

  const scene3WrapRef = useRef<HTMLDivElement | null>(null);
  const scene3TextRef = useRef<HTMLDivElement | null>(null);
  const scene3ContentRef = useRef<HTMLDivElement | null>(null);
  const scene3QuoteRef = useRef<HTMLDivElement | null>(null);
  const scene3BadgeRefs = useRef<(HTMLLIElement | null)[]>([]);

  const scene4WrapRef = useRef<HTMLDivElement | null>(null);
  const scene4TextRef = useRef<HTMLDivElement | null>(null);
  const scene4CardRef = useRef<HTMLDivElement | null>(null);
  const scene4ItemRefs = useRef<(HTMLLIElement | null)[]>([]);

  const scene5WrapRef = useRef<HTMLDivElement | null>(null);
  const scene5BrandRef = useRef<HTMLDivElement | null>(null);
  const scene5PortalRef = useRef<HTMLDivElement | null>(null);
  const scene5BeamRef = useRef<HTMLDivElement | null>(null);
  const scene5TileRefs = useRef<(HTMLDivElement | null)[]>([]);

  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const progressThumbRef = useRef<HTMLDivElement | null>(null);
  const scrubberInputRef = useRef<HTMLInputElement | null>(null);
  const timecodeRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const update: OverlayUpdateFn = (s) => {
      const root = rootRef.current;
      if (root) {
        const chromeFade = s.appReveal > 0.01 ? 0 : 1 - smootherstep(29.25, 29.95, s.time);
        root.style.opacity = chromeFade.toFixed(4);
        root.style.visibility = chromeFade > 0.008 ? "visible" : "hidden";
        root.style.pointerEvents = chromeFade > 0.05 ? "auto" : "none";
      }

      // Scene 01
      const s1 = s.scene1Text;
      if (scene1Ref.current) {
        setLayerVisible(scene1Ref.current, s1 > 0.008);
        if (s1 > 0.008) {
          scene1Ref.current.style.opacity = s1.toFixed(4);
          scene1Ref.current.style.transform = `translate3d(0, ${((1 - s1) * 16).toFixed(2)}px, 0)`;
          scene1Ref.current.style.filter =
            s1 < 0.96 ? `blur(${((1 - s1) * 3.2).toFixed(2)}px)` : "none";
        }
      }
      if (scene1LineRef.current) {
        const h = s.scene1Hairline;
        scene1LineRef.current.style.transform = `scaleX(${Math.max(0.01, h).toFixed(4)})`;
        scene1LineRef.current.style.opacity = h.toFixed(4);
      }

      // Scene 02
      const s2 = s.scene2Text;
      if (scene2Ref.current) {
        setLayerVisible(scene2Ref.current, s2 > 0.008);
        if (s2 > 0.008) {
          scene2Ref.current.style.opacity = s2.toFixed(4);
          scene2Ref.current.style.transform = `translate3d(${((1 - s2) * 18).toFixed(2)}px, 0, 0)`;
          scene2Ref.current.style.filter =
            s2 < 0.96 ? `blur(${((1 - s2) * 2.8).toFixed(2)}px)` : "none";
        }
      }
      if (scene2DetailRef.current) {
        const d2 = s.scene2Detail;
        scene2DetailRef.current.style.opacity = d2.toFixed(4);
        scene2DetailRef.current.style.transform = `translate3d(0, ${((1 - d2) * 8).toFixed(2)}px, 0)`;
      }

      // Scene 03
      const s3Active = s.scene3Text > 0.008 || s.scene3Cards > 0.008;
      if (scene3WrapRef.current) {
        setLayerVisible(scene3WrapRef.current, s3Active);
      }
      if (s3Active) {
        if (scene3TextRef.current) {
          scene3TextRef.current.style.opacity = s.scene3Text.toFixed(4);
          scene3TextRef.current.style.transform = `translate3d(0, ${((1 - s.scene3Text) * -12).toFixed(2)}px, 0)`;
        }
        if (scene3ContentRef.current) {
          scene3ContentRef.current.style.opacity = s.scene3Cards > 0.008 ? "1" : "0";
        }
        if (scene3QuoteRef.current) {
          scene3QuoteRef.current.style.opacity = s.scene3Cards.toFixed(4);
          scene3QuoteRef.current.style.transform = `translate3d(${((1 - s.scene3Cards) * -16).toFixed(2)}px, 0, 0)`;
        }
        for (let idx = 0; idx < CLASSIFICATION_ANNOTATIONS.length; idx++) {
          const el = scene3BadgeRefs.current[idx];
          if (!el) continue;
          const factor = Math.max(0, Math.min(1, (s.scene3Cards - idx * 0.08) / 0.72));
          el.style.opacity = factor.toFixed(4);
          el.style.transform = `translate3d(${((1 - factor) * 14).toFixed(2)}px, 0, 0)`;
        }
      }

      // Scene 04
      const s4Active = s.scene4Text > 0.008 || s.scene4Card > 0.008;
      if (scene4WrapRef.current) {
        setLayerVisible(scene4WrapRef.current, s4Active);
      }
      if (s4Active) {
        if (scene4TextRef.current) {
          scene4TextRef.current.style.opacity = s.scene4Text.toFixed(4);
          scene4TextRef.current.style.transform = `translate3d(${((1 - s.scene4Text) * -14).toFixed(2)}px, 0, 0)`;
        }
        if (scene4CardRef.current) {
          scene4CardRef.current.style.opacity = s.scene4Card.toFixed(4);
          scene4CardRef.current.style.transform = `translate3d(0, ${((1 - s.scene4Card) * 14).toFixed(2)}px, 0)`;
        }
        for (let idx = 0; idx < BLUEPRINT_ITEMS.length; idx++) {
          const li = scene4ItemRefs.current[idx];
          if (!li) continue;
          const threshold = idx / BLUEPRINT_ITEMS.length;
          const lit = Math.max(0, Math.min(1, (s.scene4Items - threshold * 0.75) / 0.25));
          li.style.opacity = (0.38 + lit * 0.62).toFixed(4);
          li.style.transform = `translate3d(${((1 - lit) * 6).toFixed(2)}px, 0, 0)`;
        }
      }

      // Scene 05 (strictly hidden once landing handoff begins)
      const s5Active = s.scene5Brand > 0.008 && s.appReveal <= 0.005;
      if (scene5WrapRef.current) {
        setLayerVisible(scene5WrapRef.current, s5Active);
      }
      if (s5Active) {
        if (scene5BrandRef.current) {
          scene5BrandRef.current.style.opacity = s.scene5Brand.toFixed(4);
          const sc = 0.965 + s.scene5Brand * 0.035;
          scene5BrandRef.current.style.transform = `scale(${sc.toFixed(4)}) translate3d(0, ${((1 - s.scene5Brand) * 10).toFixed(2)}px, 0)`;
        }
        if (scene5PortalRef.current) {
          scene5PortalRef.current.style.opacity = s.scene5Portal.toFixed(4);
          scene5PortalRef.current.style.transform = `translate3d(0, ${((1 - s.scene5Portal) * 12).toFixed(2)}px, 0)`;
        }
        if (scene5BeamRef.current) {
          scene5BeamRef.current.style.transform = `translateY(-50%) scaleX(${Math.max(0.01, s.scene5Beam).toFixed(4)})`;
          scene5BeamRef.current.style.opacity = s.scene5Beam.toFixed(4);
        }
        for (let idx = 0; idx < JOURNEY_TILES.length; idx++) {
          const tile = scene5TileRefs.current[idx];
          if (!tile) continue;
          const tileReveal = Math.max(0, Math.min(1, (s.scene5Portal - idx * 0.08) / 0.66));
          tile.style.opacity = tileReveal.toFixed(4);
          const tileScale = 0.96 + tileReveal * 0.04;
          tile.style.transform = `scale(${tileScale.toFixed(4)})`;
        }
      }

      // Progress scrubber & timecode
      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${s.normalized.toFixed(4)})`;
      }
      if (progressThumbRef.current) {
        progressThumbRef.current.style.left = `${(s.normalized * 100).toFixed(2)}%`;
      }
      if (scrubberInputRef.current && document.activeElement !== scrubberInputRef.current) {
        scrubberInputRef.current.value = s.time.toFixed(2);
      }
      if (timecodeRef.current) {
        timecodeRef.current.textContent = `${formatTime(s.time)} / ${formatTime(INTRO_TOTAL_DURATION)}`;
      }
    };

    registerOverlayUpdate(update);
    return () => registerOverlayUpdate(null);
  }, [registerOverlayUpdate]);

  const controlPill =
    "inline-flex min-h-9 items-center gap-2 rounded-full border border-[#FFD27A]/35 bg-[#1B061D]/70 px-3.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#FFF3DC] backdrop-blur-md transition-colors hover:border-[#FFD27A]/75 hover:bg-[#360C38]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD27A]";

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden"
    >
      {/* Top Playback Bar */}
      <header className="relative z-40 flex items-center justify-between gap-2 px-4 pt-3 sm:px-7 sm:pt-5 lg:pt-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePause}
            className={controlPill}
            aria-label={paused ? "Resume intro" : "Pause intro"}
          >
            {paused ? (
              <Play className="size-3.5" aria-hidden="true" />
            ) : (
              <Pause className="size-3.5" aria-hidden="true" />
            )}
            <span>{paused ? "Resume" : "Pause"}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className={controlPill}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? "Mute cinematic soundscape" : "Enable cinematic soundscape"}
          >
            {soundEnabled ? (
              <Volume2 className="size-3.5 text-[#FFD27A]" aria-hidden="true" />
            ) : (
              <VolumeX className="size-3.5 text-[#D8B4C8]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? "Sound On" : "Sound Off"}</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span
            ref={timecodeRef}
            aria-hidden="true"
            className="hidden font-mono text-[11px] tabular-nums tracking-[0.12em] text-[#E6CADB]/80 sm:inline"
          >
            00:00 / 00:33
          </span>
          <button
            type="button"
            onClick={onSkip}
            className={cn(controlPill, "border-[#FFD27A]/55")}
          >
            <span>Skip Intro</span>
            <SkipForward className="size-3.5 text-[#FFD27A]" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Center Stage Story Overlays */}
      <div className="pointer-events-none relative flex flex-1 items-center justify-center px-4 sm:px-8 lg:px-10">
        {/* ================= SCENE 01: TERRAIN ================= */}
        <div
          ref={scene1Ref}
          data-scene="1"
          aria-hidden="true"
          style={{ opacity: 0, visibility: "hidden" }}
          className="absolute inset-x-0 top-[11%] flex flex-col items-center px-5 text-center sm:top-[16%]"
        >
          <span className="mb-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.26em] text-[#FFD27A]/85 sm:text-[11px]">
            01 · Complexity
          </span>
          <h1 className="font-display text-4xl font-normal italic leading-[1.08] tracking-[-0.02em] text-[#FFF7E6] cinematic-text-glow sm:text-5xl md:text-6xl">
            Every idea begins
            <span className="block cinematic-champagne-text">in fragments.</span>
          </h1>
          <div
            ref={scene1LineRef}
            className="cinematic-hairline mt-3.5 w-28 origin-center sm:w-36"
            aria-hidden="true"
          />
        </div>

        {/* ================= SCENE 02: ARCHIVE ================= */}
        <div
          ref={scene2Ref}
          data-scene="2"
          aria-hidden="true"
          style={{ opacity: 0, visibility: "hidden" }}
          className="absolute inset-x-5 top-[10%] flex justify-center lg:inset-x-auto lg:right-[8%] lg:top-[35%] lg:justify-end"
        >
          <div
            className="max-w-sm rounded-2xl px-4 py-3 text-center lg:px-0 lg:py-0 lg:text-left"
            style={{
              background:
                "radial-gradient(ellipse 95% 95% at 50% 50%, rgba(20,5,24,0.68) 0%, rgba(20,5,24,0) 78%)",
            }}
          >
            <span className="mb-2 inline-block font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-[#FFD27A]/85 sm:text-[11px]">
              02 · Preservation
            </span>
            <p className="font-display text-3xl font-normal italic leading-[1.12] text-[#FFF7E6] cinematic-text-glow sm:text-4xl md:text-5xl">
              Scattered requests,
              <span className="block cinematic-champagne-text">preserved intact.</span>
            </p>
            <div
              className="cinematic-hairline mx-auto mt-3 w-28 lg:mx-0"
              aria-hidden="true"
            />
            <div
              ref={scene2DetailRef}
              className="mt-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#F4E6EE]/80"
            >
              Immutable source · Traceable evidence
            </div>
          </div>
        </div>

        {/* ================= SCENE 03: INTELLIGENCE ================= */}
        <div
          ref={scene3WrapRef}
          data-scene="3"
          aria-hidden="true"
          style={{ visibility: "hidden" }}
          className="absolute inset-0 flex flex-col items-center justify-between px-4 py-2 sm:px-8 sm:py-4 lg:px-10"
        >
          <div ref={scene3TextRef} className="max-w-3xl text-center" style={{ opacity: 0 }}>
            <span className="mb-1 inline-block font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-[#FFD27A]/85 [@media(max-height:500px)]:hidden">
              03 · Intelligence
            </span>
            <p className="font-display text-xl font-normal italic leading-tight text-[#FFF7E6] cinematic-text-glow [@media(max-height:500px)]:text-lg sm:text-3xl md:text-4xl">
              Analyzing intent,
              <span className="block [@media(max-height:500px)]:inline">
                {" "}
                separating <span className="cinematic-champagne-text">fact from gap.</span>
              </span>
            </p>
            <div
              className="cinematic-hairline mx-auto mt-2 w-32 [@media(max-height:500px)]:hidden"
              aria-hidden="true"
            />
          </div>

          <div
            ref={scene3ContentRef}
            style={{ opacity: 0 }}
            className="flex w-full max-w-6xl flex-1 flex-col justify-between py-2 [@media(min-width:640px)_and_(max-height:520px)]:grid [@media(min-width:640px)_and_(max-height:520px)]:grid-cols-[170px_1fr_170px] [@media(min-width:640px)_and_(max-height:520px)]:items-center [@media(min-width:640px)_and_(max-height:520px)]:gap-3 lg:my-auto lg:grid lg:max-w-[1260px] lg:flex-none lg:grid-cols-[minmax(220px,285px)_1fr_minmax(225px,280px)] lg:items-center lg:gap-6 lg:py-0"
          >
            {/* Left verbatim source quote */}
            <div
              ref={scene3QuoteRef}
              className="relative mx-auto hidden max-w-md pl-4 text-left sm:block lg:mx-0 lg:pl-5"
              style={{
                background:
                  "radial-gradient(ellipse 100% 95% at 45% 50%, rgba(22,5,25,0.72) 0%, rgba(22,5,25,0) 78%)",
              }}
            >
              <div
                aria-hidden="true"
                className="absolute inset-y-1 left-0 w-[2px] rounded-full bg-gradient-to-b from-transparent via-[#FFD27A]/90 to-[#E845C4]/80 shadow-[0_0_12px_rgba(255,210,122,0.55)]"
              />
              <span className="font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-[#FFD27A] sm:text-[11px]">
                Original Request
              </span>
              <p className="mt-1 font-display text-xs italic leading-relaxed text-[#FFF6E6] cinematic-text-glow [@media(max-height:500px)]:text-[11px] sm:mt-2 sm:text-[15px] lg:text-[17px]">
                &ldquo;I need a college management system with{" "}
                <span className="underline decoration-[#3ED48B]/75 decoration-1 underline-offset-4">
                  student, faculty, attendance
                </span>
                , and{" "}
                <span className="underline decoration-[#FFBE45]/80 decoration-dashed decoration-1 underline-offset-4">
                  examination features
                </span>
                .&rdquo;
              </p>
            </div>

            {/* Open central window dedicated strictly to the 3D optical prism */}
            <div className="min-h-[120px] flex-1 lg:h-48 lg:flex-none" aria-hidden="true" />

            {/* Right / Bottom 4 semantic taxonomy beacons with clear visual hierarchy */}
            <ul
              className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#FFD27A]/15 bg-[#160419]/65 p-2.5 backdrop-blur-md [@media(min-width:640px)_and_(max-height:520px)]:grid-cols-1 [@media(min-width:640px)_and_(max-height:520px)]:gap-1.5 [@media(min-width:640px)_and_(max-height:520px)]:border-0 [@media(min-width:640px)_and_(max-height:520px)]:bg-transparent [@media(min-width:640px)_and_(max-height:520px)]:p-0 [@media(min-width:640px)_and_(max-height:520px)]:backdrop-blur-none sm:gap-3.5 sm:p-3 lg:grid-cols-1 lg:gap-y-2.5 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
            >
              {CLASSIFICATION_ANNOTATIONS.map((item, idx) => {
                const Icon = item.icon;
                const isConfirmed = item.id === "CONFIRMED";
                const isProposed = item.id === "PROPOSED";
                return (
                  <li
                    key={item.id}
                    ref={(el) => {
                      scene3BadgeRefs.current[idx] = el;
                    }}
                    className={cn(
                      "flex items-center gap-2.5 sm:gap-3",
                      isConfirmed &&
                        "lg:rounded-xl lg:border lg:border-[#3ED48B]/45 lg:bg-[#0D271C]/70 lg:px-2.5 lg:py-2 lg:shadow-[0_0_24px_-8px_rgba(62,212,139,0.42)]",
                      !isConfirmed && !isProposed && "lg:px-2.5 lg:py-0.5",
                      isProposed &&
                        "lg:mt-1 lg:border-t lg:border-dashed lg:border-[#D66BFF]/35 lg:px-2.5 lg:pt-2.5",
                    )}
                  >
                    <span
                      className={cn(
                        "flex shrink-0 items-center justify-center rounded-full border bg-[#1B061E]/75 [@media(max-height:500px)]:size-6",
                        isConfirmed ? "size-7 sm:size-10" : "size-7 sm:size-8",
                        item.ring,
                        item.dash,
                      )}
                    >
                      <Icon
                        className={cn(
                          "[@media(max-height:500px)]:size-3",
                          isConfirmed ? "size-3.5 sm:size-4.5" : "size-3.5 sm:size-4",
                          item.fg,
                        )}
                        aria-hidden="true"
                      />
                    </span>
                    <div className="min-w-0 flex-1 text-left">
                      <div className="flex items-center gap-2">
                        <p
                          className={cn(
                            "font-mono font-semibold tracking-[0.14em] cinematic-text-glow",
                            isConfirmed ? "text-[10px] sm:text-xs" : "text-[10px] sm:text-[11px]",
                            item.fg,
                          )}
                        >
                          {item.label}
                        </p>
                        {isProposed ? (
                          <span className="hidden rounded border border-[#D66BFF]/35 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-[#F0B0FF]/85 lg:inline">
                            Separate
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[10px] leading-snug text-[#F4E6EE]/90 [@media(max-height:500px)]:hidden sm:text-[11px]">
                        {item.subtitle}
                      </p>
                      {!isConfirmed ? (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "mt-1 hidden h-px w-full bg-gradient-to-r opacity-70 lg:block",
                            item.line,
                          )}
                        />
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="h-1 lg:h-2" aria-hidden="true" />
        </div>

        {/* ================= SCENE 04: BLUEPRINT ================= */}
        <div
          ref={scene4WrapRef}
          data-scene="4"
          aria-hidden="true"
          style={{ visibility: "hidden" }}
          className="absolute inset-0 flex flex-col justify-between px-4 py-2 sm:px-8 sm:py-4 lg:justify-center lg:px-10"
        >
          <div className="mx-auto flex h-full w-full max-w-6xl flex-col justify-between [@media(min-width:640px)_and_(max-height:520px)]:grid [@media(min-width:640px)_and_(max-height:520px)]:grid-cols-[240px_1fr] [@media(min-width:640px)_and_(max-height:520px)]:items-center [@media(min-width:640px)_and_(max-height:520px)]:gap-4 lg:grid lg:h-auto lg:grid-cols-[minmax(290px,360px)_1fr] lg:items-center lg:gap-10">
            {/* Left Editorial Column (houses title + blueprint checklist on desktop/landscape, zero overlap over 3D stack!) */}
            <div className="flex h-full flex-col justify-between [@media(min-width:640px)_and_(max-height:520px)]:h-auto [@media(min-width:640px)_and_(max-height:520px)]:justify-center [@media(min-width:640px)_and_(max-height:520px)]:space-y-2.5 lg:h-auto lg:justify-center lg:space-y-6">
              <div
                ref={scene4TextRef}
                style={{ opacity: 0 }}
                className="pt-1 text-center [@media(min-width:640px)_and_(max-height:520px)]:pt-0 [@media(min-width:640px)_and_(max-height:520px)]:text-left lg:pt-0 lg:text-left"
              >
                <span className="mb-1 inline-block font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-[#FFD27A]/85 [@media(max-height:500px)]:hidden">
                  04 · Architecture
                </span>
                <p className="font-display text-2xl font-normal italic leading-[1.12] text-[#FFF7E6] cinematic-text-glow [@media(max-height:500px)]:text-xl sm:text-4xl md:text-[42px]">
                  Turning clarity
                  <span className="block">into a</span>
                  <span className="block cinematic-champagne-text">structured blueprint.</span>
                </p>
                <div
                  className="cinematic-hairline mx-auto mt-2.5 w-28 [@media(min-width:640px)_and_(max-height:520px)]:mx-0 [@media(max-height:500px)]:mt-1.5 lg:mx-0"
                  aria-hidden="true"
                />
              </div>

              {/* Open central space on vertical portrait phones/tablets for the 3D blueprint stack */}
              <div
                className="flex-1 [@media(min-width:640px)_and_(max-height:520px)]:hidden lg:hidden"
                aria-hidden="true"
              />

              {/* Blueprint deliverables index */}
              <div
                ref={scene4CardRef}
                className="mx-auto w-full max-w-lg rounded-2xl border border-[#FFD27A]/15 bg-[#160419]/65 px-3.5 py-2.5 text-left backdrop-blur-md [@media(min-width:640px)_and_(max-height:520px)]:mx-0 [@media(min-width:640px)_and_(max-height:520px)]:border-0 [@media(min-width:640px)_and_(max-height:520px)]:bg-transparent [@media(min-width:640px)_and_(max-height:520px)]:p-0 [@media(min-width:640px)_and_(max-height:520px)]:backdrop-blur-none lg:mx-0 lg:max-w-[320px] lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none"
                style={{ opacity: 0 }}
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 [@media(max-height:500px)]:pb-1 lg:pb-2">
                  <div className="flex items-center gap-2">
                    <Layers className="size-3.5 text-[#FFD27A] sm:size-4" aria-hidden="true" />
                    <span className="font-display text-base font-medium italic text-[#FFF7E6] cinematic-text-glow [@media(max-height:500px)]:text-sm sm:text-xl">
                      Project Blueprint
                    </span>
                  </div>
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#FFD27A]/80 [@media(max-height:500px)]:hidden lg:hidden">
                    5 Artifacts
                  </span>
                </div>
                <div
                  className="cinematic-hairline mb-2 w-full [@media(max-height:500px)]:mb-1.5 lg:mb-3 lg:w-52"
                  aria-hidden="true"
                />
                <ul className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-[#FFF3DC] cinematic-text-glow [@media(min-width:640px)_and_(max-height:520px)]:block [@media(min-width:640px)_and_(max-height:520px)]:space-y-1 [@media(max-height:500px)]:text-[11px] lg:block lg:space-y-2.5 lg:text-sm">
                  {BLUEPRINT_ITEMS.map((item, idx) => (
                    <li
                      key={item}
                      ref={(el) => {
                        scene4ItemRefs.current[idx] = el;
                      }}
                      className="flex items-center gap-1.5 lg:gap-2.5"
                    >
                      <CheckCircle2
                        className="size-3.5 shrink-0 text-[#FFD27A] [@media(max-height:500px)]:size-3 lg:size-4"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Right open stage dedicated completely to 3D fanned blueprint sheets & triad */}
            <div className="hidden [@media(min-width:640px)_and_(max-height:520px)]:block lg:block" aria-hidden="true" />
          </div>
        </div>

        {/* ================= SCENE 05: PRECISION FINALE ================= */}
        <div
          ref={scene5WrapRef}
          data-scene="5"
          aria-hidden="true"
          style={{ visibility: "hidden" }}
          className="absolute inset-0 flex flex-col items-center justify-center px-4 pb-6 pt-1 text-center [@media(max-height:500px)]:pb-3 sm:px-8 sm:pb-10"
        >
          <div ref={scene5BrandRef} style={{ opacity: 0 }} className="flex flex-col items-center">
            {/* Emblem with soft keylight halo */}
            <div className="relative flex items-center justify-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute h-32 w-48 rounded-full blur-3xl sm:h-48 sm:w-76"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(255,186,90,0.3) 0%, rgba(232,69,196,0.24) 48%, transparent 74%)",
                }}
              />
              <PrecisionEmblem
                size={235}
                showMonogram
                className="relative z-10 h-auto w-[clamp(96px,25vmin,235px)]"
              />
            </div>

            {/* Unified Newsreader Hero Wordmark + Tagline */}
            <PrecisionWordmark
              size="hero"
              showTagline
              tone="dark"
              className="-mt-2 [@media(max-height:500px)]:-mt-3 sm:-mt-3"
            />

            {/* Single-sentence summary (gracefully hidden on ultra-short mobile landscape < 540px tall) */}
            <p className="mt-2.5 hidden max-w-xl text-xs leading-relaxed text-[#FFF3E0]/95 cinematic-text-glow [@media(min-height:540px)]:block sm:mt-3.5 sm:text-[16px]">
              An AI-powered platform that turns vague project requests
              <span className="block font-medium italic text-[#FFD584]">
                into clear, complete, and development-ready briefs.
              </span>
            </p>

            {/* 4 Journey Tiles Connected by Animated Champagne Beam */}
            <div
              ref={scene5PortalRef}
              style={{ opacity: 0 }}
              className="relative mt-4 grid w-full max-w-[336px] grid-cols-4 items-center gap-2 [@media(max-height:500px)]:mt-2.5 [@media(max-height:500px)]:max-w-lg [@media(max-height:500px)]:gap-3 sm:mt-7 sm:flex sm:max-w-2xl sm:justify-center sm:gap-7"
            >
              <div
                ref={scene5BeamRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 top-1/2 h-px origin-left bg-gradient-to-r from-[#E845C4]/50 via-[#FFD27A]/90 to-[#FFAE42]/50 shadow-[0_0_12px_rgba(255,190,99,0.75)] sm:inset-x-8"
                style={{ transform: "translateY(-50%) scaleX(0.01)" }}
              />

              {JOURNEY_TILES.map((tile, idx) => {
                const Icon = tile.icon;
                return (
                  <div
                    key={tile.id}
                    ref={(el) => {
                      scene5TileRefs.current[idx] = el;
                    }}
                    className="relative flex items-center justify-center"
                  >
                    <div
                      className={cn(
                        "finale-journey-tile flex h-[62px] w-full flex-col items-center justify-center gap-1 rounded-xl px-1 [@media(max-height:500px)]:h-[52px] [@media(max-height:500px)]:w-[86px] [@media(max-height:500px)]:gap-0.5 sm:h-[88px] sm:w-[94px] sm:gap-1.5 sm:px-2",
                        tile.tilt,
                      )}
                    >
                      <Icon
                        className="size-4 text-[#FFE1A4] drop-shadow-[0_0_8px_rgba(255,190,99,0.7)] [@media(max-height:500px)]:size-3.5 sm:size-5"
                        aria-hidden="true"
                      />
                      <span className="text-[9px] font-medium tracking-[0.03em] text-[#FFF7E6] [@media(max-height:500px)]:text-[10px] sm:text-xs">
                        {tile.label}
                      </span>
                    </div>

                    {idx < JOURNEY_TILES.length - 1 ? (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-4 top-1/2 z-10 hidden size-2 -translate-y-1/2 rounded-full bg-[#FFE2A0] shadow-[0_0_12px_4px_rgba(255,190,99,0.65)] sm:block"
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Chapter Rail & Accessible Scrubber */}
      <footer className="relative z-40 flex flex-col items-center gap-1.5 px-4 pb-3.5 sm:pb-5">
        <div
          className="flex items-center gap-1 sm:gap-3"
          role="group"
          aria-label="Intro scene chapters"
        >
          {INTRO_SCENES.map((sc) => {
            const isActive = activeScene === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onSeekScene(sc.id)}
                className="group inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#E6CADB] transition-colors hover:text-[#FFF7E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD27A] sm:min-h-8 sm:min-w-0 sm:px-1.5"
                aria-label={`Jump to scene ${sc.id}: ${sc.label}`}
                aria-current={isActive ? "step" : undefined}
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-all",
                    isActive
                      ? "w-6 bg-[#FFD27A] shadow-[0_0_12px_rgba(255,190,99,0.85)]"
                      : "w-2 bg-[#E6CADB]/40 group-hover:bg-[#FFD27A]/80 sm:w-1.5",
                  )}
                />
                <span
                  className={cn("hidden sm:inline", isActive ? "text-[#FFD27A]" : "opacity-65")}
                >
                  {sc.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative flex h-6 w-56 items-center sm:w-72">
          <div className="relative h-[3px] w-full overflow-hidden rounded-full bg-[#FFF3DC]/18">
            <div
              ref={progressFillRef}
              className="h-full w-full origin-left bg-gradient-to-r from-[#D92EB2] via-[#FFAE42] to-[#FFF0CE]"
              style={{ transform: "scaleX(0)" }}
            />
          </div>
          <div
            ref={progressThumbRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFF5DC] shadow-[0_0_10px_rgba(255,190,99,0.85)] transition-transform"
            style={{ left: "0%" }}
          />
          <input
            ref={scrubberInputRef}
            type="range"
            min={0}
            max={INTRO_TOTAL_DURATION}
            step={0.05}
            defaultValue={0}
            onChange={(e) => onSeekTime(Number(e.target.value))}
            aria-label="Intro timeline scrubber"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 focus-visible:opacity-100"
          />
        </div>
      </footer>
    </div>
  );
}
