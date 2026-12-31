"use client";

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
import { INTRO_SCENES, INTRO_TOTAL_DURATION, type SceneId, type TimelineSample } from "./timeline";
import { cn } from "@/lib/utils";

interface CinematicIntroProps {
  sample: TimelineSample;
  paused: boolean;
  soundEnabled: boolean;
  onTogglePause: () => void;
  onToggleSound: () => void;
  onSkip: () => void;
  onSeekScene: (sceneId: SceneId) => void;
  onSeekTime: (time: number) => void;
}

const CLASSIFICATION_ANNOTATIONS = [
  {
    id: "CONFIRMED",
    label: "CONFIRMED",
    subtitle: "Clearly specified",
    icon: CheckCircle2,
    fg: "text-[#8EF0BD]",
    ring: "border-[#3ED48B]/80 shadow-[0_0_16px_rgba(62,212,139,0.35)]",
    line: "from-[#3ED48B]/85 to-transparent",
    dash: "",
  },
  {
    id: "UNCLEAR",
    label: "UNCLEAR",
    subtitle: "Needs clarification",
    icon: HelpCircle,
    fg: "text-[#FFD57A]",
    ring: "border-dashed border-[#FFBE45]/85 shadow-[0_0_16px_rgba(255,190,69,0.32)]",
    line: "from-[#FFBE45]/85 to-transparent",
    dash: "border-dashed",
  },
  {
    id: "MISSING",
    label: "MISSING",
    subtitle: "Not provided",
    icon: AlertCircle,
    fg: "text-[#FF9EB1]",
    ring: "border-[#F85676]/85 shadow-[0_0_16px_rgba(248,86,118,0.35)]",
    line: "from-[#F85676]/85 to-transparent",
    dash: "",
  },
  {
    id: "PROPOSED",
    label: "PROPOSED",
    subtitle: "Our intelligent suggestions",
    icon: Sparkles,
    fg: "text-[#F0B0FF]",
    ring: "border-dashed border-[#D66BFF]/85 shadow-[0_0_16px_rgba(214,107,255,0.35)]",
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
  { id: "understand", label: "Understand", icon: MessageSquareMore, tilt: "-rotate-6" },
  { id: "clarify", label: "Clarify", icon: Layers, tilt: "rotate-3" },
  { id: "structure", label: "Structure", icon: GitFork, tilt: "-rotate-3" },
  { id: "blueprint", label: "Blueprint", icon: FileCode2, tilt: "rotate-6" },
] as const;

export function CinematicIntro({
  sample,
  paused,
  soundEnabled,
  onTogglePause,
  onToggleSound,
  onSkip,
  onSeekScene,
  onSeekTime,
}: CinematicIntroProps) {
  const controlPill =
    "inline-flex min-h-9 items-center gap-2 rounded-full border border-[#FFD27A]/35 bg-[#1B061D]/65 px-3.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#FFF3DC] backdrop-blur-md transition-colors hover:border-[#FFD27A]/75 hover:bg-[#360C38]/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD27A]";

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden"
      style={{
        opacity: sample.appReveal > 0.02 ? 0 : 1,
        visibility: sample.appReveal > 0.02 ? "hidden" : "visible",
        pointerEvents: sample.appReveal > 0.02 ? "none" : "auto",
      }}
    >
      {/* Minimal Corner Playback Controls */}
      <header className="relative z-40 flex items-center justify-between gap-2 px-4 pt-4 sm:px-7 sm:pt-6">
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

        <button type="button" onClick={onSkip} className={cn(controlPill, "border-[#FFD27A]/55")}>
          <span>Skip Intro</span>
          <SkipForward className="size-3.5 text-[#FFD27A]" aria-hidden="true" />
        </button>
      </header>

      {/* Center Stage Overlays — integrated directly into the molten magenta-gold particle world */}
      <div className="pointer-events-none relative flex flex-1 items-center justify-center px-5 sm:px-10">
        {/* ================= SCENE 01: TERRAIN ================= */}
        {sample.scene1Text > 0.01 ? (
          <div
            data-scene="1"
            className="absolute inset-x-0 top-[18%] flex flex-col items-center px-6 text-center sm:top-[20%]"
            style={{
              opacity: sample.scene1Text,
              transform: `translate3d(0, ${(1 - sample.scene1Text) * 18}px, 0)`,
            }}
          >
            <h1 className="font-display text-4xl font-normal italic leading-[1.12] tracking-[-0.02em] text-[#FFF7E6] cinematic-text-glow sm:text-5xl md:text-6xl">
              Every idea begins
              <span className="block cinematic-champagne-text">somewhere...</span>
            </h1>
          </div>
        ) : null}

        {/* ================= SCENE 02: ARCHIVE ================= */}
        {sample.scene2Text > 0.01 ? (
          <div
            data-scene="2"
            className="absolute inset-x-6 top-[22%] flex justify-center sm:inset-x-auto sm:right-[9%] sm:top-[38%] sm:justify-end"
            style={{
              opacity: sample.scene2Text,
              transform: `translate3d(${(1 - sample.scene2Text) * 18}px, 0, 0)`,
            }}
          >
            <div className="max-w-xs text-center sm:text-left">
              <p className="font-display text-3xl font-normal italic leading-[1.15] text-[#FFF7E6] cinematic-text-glow sm:text-4xl md:text-5xl">
                From scattered
                <span className="block cinematic-champagne-text">ideas...</span>
              </p>
              <div className="cinematic-hairline mx-auto mt-3 w-28 sm:mx-0" aria-hidden="true" />
            </div>
          </div>
        ) : null}

        {/* ================= SCENE 03: INTELLIGENCE (SEAMLESS, BORDERLESS INTEGRATION!) ================= */}
        {sample.scene3Text > 0.01 || sample.scene3Cards > 0.01 ? (
          <div
            data-scene="3"
            className="absolute inset-0 flex flex-col items-center justify-between px-4 py-3 sm:px-10 sm:py-5"
          >
            <div
              className="max-w-3xl text-center"
              style={{
                opacity: sample.scene3Text,
                transform: `translate3d(0, ${(1 - sample.scene3Text) * -14}px, 0)`,
              }}
            >
              <p className="font-display text-2xl font-normal italic leading-tight text-[#FFF7E6] cinematic-text-glow sm:text-4xl">
                Understanding, Analyzing,
                <span className="block">
                  and <span className="cinematic-champagne-text">Organizing</span> your{" "}
                  <span className="cinematic-champagne-text">requirements...</span>
                </span>
              </p>
              <div className="cinematic-hairline mx-auto mt-2.5 w-36" aria-hidden="true" />
            </div>

            <div
              className="my-auto grid w-full max-w-6xl items-center gap-6 lg:grid-cols-[minmax(220px,280px)_1fr_minmax(220px,270px)]"
              style={{ opacity: sample.scene3Cards }}
            >
              {/* Left Project Request: borderless atmospheric typography resting inside the particle sheet! */}
              <div
                className="relative pl-4 text-left sm:pl-5"
                style={{
                  transform: `translate3d(${(1 - sample.scene3Cards) * -18}px, 0, 0)`,
                  background:
                    "radial-gradient(ellipse 100% 95% at 45% 50%, rgba(28,6,30,0.68) 0%, rgba(28,6,30,0) 76%)",
                }}
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-y-1 left-0 w-[2px] rounded-full bg-gradient-to-b from-transparent via-[#FFD27A]/90 to-[#E845C4]/80 shadow-[0_0_12px_rgba(255,210,122,0.55)]"
                />
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#FFD27A]">
                  Project Request
                </span>
                <p className="mt-2.5 font-display text-sm italic leading-relaxed text-[#FFF6E6] cinematic-text-glow sm:text-[17px]">
                  &ldquo;I need a college management system with student, faculty, attendance, and
                  examination features.&rdquo;
                </p>
              </div>

              {/* Center clear for the blazing magenta-gold hexagonal crystal & neural cortex */}
              <div className="hidden h-48 lg:block" aria-hidden="true" />

              {/* Right 4 Classification States: light floating spatial annotations (NO dashboard cards!) */}
              <ul className="grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-1 lg:gap-y-6">
                {CLASSIFICATION_ANNOTATIONS.map((item, idx) => {
                  const Icon = item.icon;
                  const delayFactor = Math.max(
                    0,
                    Math.min(1, (sample.scene3Cards - idx * 0.08) / 0.72),
                  );
                  return (
                    <li
                      key={item.id}
                      className="flex items-center gap-3"
                      style={{
                        opacity: delayFactor,
                        transform: `translate3d(${(1 - delayFactor) * 16}px, 0, 0)`,
                      }}
                    >
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-full border bg-[#1B061E]/65 backdrop-blur-sm sm:size-9",
                          item.ring,
                          item.dash,
                        )}
                      >
                        <Icon className={cn("size-4", item.fg)} aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "font-mono text-[11px] font-semibold tracking-[0.14em] cinematic-text-glow",
                            item.fg,
                          )}
                        >
                          {item.label}
                        </p>
                        <p className="text-[11px] leading-snug text-[#F4E6EE]/90">
                          {item.subtitle}
                        </p>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "mt-1 block h-px w-full bg-gradient-to-r opacity-75",
                            item.line,
                          )}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="h-4" aria-hidden="true" />
          </div>
        ) : null}

        {/* ================= SCENE 04: BLUEPRINT (ZERO CLUTTER — OPEN BREATHING SPACE!) ================= */}
        {sample.scene4Text > 0.01 || sample.scene4Card > 0.01 ? (
          <div
            data-scene="4"
            className="absolute inset-0 flex items-center justify-center px-5 sm:px-10"
          >
            <div className="grid w-full max-w-6xl items-center gap-6 lg:grid-cols-[1fr_minmax(250px,310px)_1fr]">
              <div
                className="text-center lg:text-left"
                style={{
                  opacity: sample.scene4Text,
                  transform: `translate3d(${(1 - sample.scene4Text) * -16}px, 0, 0)`,
                }}
              >
                <p className="font-display text-3xl font-normal italic leading-[1.15] text-[#FFF7E6] cinematic-text-glow sm:text-4xl md:text-5xl">
                  Turning insights
                  <span className="block">into a</span>
                  <span className="block cinematic-champagne-text">clear blueprint...</span>
                </p>
                <div className="cinematic-hairline mx-auto mt-3 w-28 lg:mx-0" aria-hidden="true" />
              </div>

              {/* Minimal translucent floating blueprint checklist (no heavy opaque card or right-side box clutter!) */}
              <div
                className="mx-auto w-full max-w-[270px] px-4 py-3 text-left"
                style={{
                  opacity: sample.scene4Card,
                  transform: `translate3d(0, ${(1 - sample.scene4Card) * 16}px, 0) rotate(-1.5deg)`,
                  background:
                    "radial-gradient(ellipse 95% 95% at 50% 50%, rgba(28,6,30,0.62) 0%, rgba(28,6,30,0) 78%)",
                }}
              >
                <div className="flex items-center gap-2 pb-2.5">
                  <Layers className="size-4 text-[#FFD27A]" aria-hidden="true" />
                  <span className="font-display text-xl font-medium italic text-[#FFF7E6] cinematic-text-glow">
                    Project Blueprint
                  </span>
                </div>
                <div className="cinematic-hairline mb-3 w-full" aria-hidden="true" />
                <ul className="space-y-2.5 text-sm text-[#FFF3DC] cinematic-text-glow">
                  {BLUEPRINT_ITEMS.map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <CheckCircle2 className="size-4 shrink-0 text-[#FFD27A]" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Right stays completely open so the glowing particle flowchart, DB cylinder, and </> card shine! */}
              <div className="hidden lg:block" aria-hidden="true" />
            </div>
          </div>
        ) : null}

        {/* ================= SCENE 05: NEW APPROVED SCREENSHOT 04 FINALE! ================= */}
        {sample.scene5Brand > 0.01 && sample.appReveal <= 0.01 ? (
          <div
            data-scene="5"
            className="absolute inset-0 flex flex-col items-center justify-center px-5 pb-10 pt-2 text-center sm:px-8"
          >
            <div
              className="flex flex-col items-center"
              style={{
                opacity: sample.scene5Brand,
                transform: `scale(${0.94 + sample.scene5Brand * 0.06}) translate3d(0, ${(1 - sample.scene5Brand) * 14}px, 0)`,
              }}
            >
              {/* Refined Stacked-Sheet + Wireframe + Blazing Golden "P" Monogram Emblem */}
              <div className="relative flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-44 w-64 rounded-full blur-3xl sm:h-52 sm:w-80"
                  style={{
                    background:
                      "radial-gradient(ellipse at center, rgba(255,186,90,0.28) 0%, rgba(232,69,196,0.26) 48%, transparent 74%)",
                  }}
                />
                <PrecisionEmblem size={235} showMonogram className="relative z-10" />
              </div>

              {/* Metallic Slanted Champagne-Rose Wordmark + Tagline */}
              <PrecisionWordmark size="hero" showTagline tone="dark" className="-mt-3" />

              {/* Concise Product Explanation */}
              <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-[#FFF3E0]/95 cinematic-text-glow sm:text-[17px]">
                An AI-powered platform that turns vague project requests
                <span className="block font-medium italic text-[#FFD584]">
                  into clear, complete, and development-ready briefs.
                </span>
              </p>

              {/* Four Minimal Glowing Journey Tiles Connected by Luminous Champagne Beam */}
              <div
                className="relative mt-7 flex w-full max-w-2xl items-center justify-center gap-3 sm:mt-8 sm:gap-8"
                style={{
                  opacity: sample.scene5Portal,
                  transform: `translate3d(0, ${(1 - sample.scene5Portal) * 16}px, 0)`,
                }}
              >
                {/* Continuous horizontal light line behind the 4 tiles */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-[#FFD27A]/80 to-transparent shadow-[0_0_12px_rgba(255,190,99,0.75)] sm:inset-x-8"
                />

                {JOURNEY_TILES.map((tile, idx) => {
                  const Icon = tile.icon;
                  return (
                    <div key={tile.id} className="relative flex items-center">
                      <div
                        className={cn(
                          "finale-journey-tile flex h-[74px] w-[74px] flex-col items-center justify-center gap-1.5 rounded-xl px-1.5 sm:h-[92px] sm:w-[96px]",
                          tile.tilt,
                        )}
                      >
                        <Icon
                          className="size-5 text-[#FFE1A4] drop-shadow-[0_0_8px_rgba(255,190,99,0.7)] sm:size-6"
                          aria-hidden="true"
                        />
                        <span className="text-[10px] font-medium tracking-[0.04em] text-[#FFF7E6] sm:text-xs">
                          {tile.label}
                        </span>
                      </div>

                      {idx < JOURNEY_TILES.length - 1 ? (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -right-2.5 top-1/2 z-10 hidden size-2 -translate-y-1/2 rounded-full bg-[#FFE2A0] shadow-[0_0_12px_4px_rgba(255,190,99,0.65)] sm:-right-[20px] sm:block"
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Bottom Minimal Chapter Timeline Rail & Accessible Scrubber */}
      <footer className="relative z-40 flex flex-col items-center gap-2 px-4 pb-5 sm:pb-6">
        <div className="flex items-center gap-3" role="group" aria-label="Intro scene chapters">
          {INTRO_SCENES.map((sc) => {
            const isActive = sample.activeScene === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onSeekScene(sc.id)}
                className="group flex items-center gap-1.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#E6CADB] transition-colors hover:text-[#FFF7E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD27A]"
                aria-label={`Jump to scene ${sc.id}: ${sc.label}`}
                aria-current={isActive ? "step" : undefined}
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-all",
                    isActive
                      ? "w-6 bg-[#FFD27A] shadow-[0_0_12px_rgba(255,190,99,0.85)]"
                      : "w-1.5 bg-[#E6CADB]/40 group-hover:bg-[#FFD27A]/80",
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
        <div className="relative flex w-56 items-center sm:w-72">
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#FFF3DC]/15">
            <div
              className="h-full bg-gradient-to-r from-[#D92EB2] via-[#FFAE42] to-[#FFF0CE]"
              style={{ width: `${sample.normalized * 100}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={INTRO_TOTAL_DURATION}
            step={0.05}
            value={sample.time}
            onChange={(e) => onSeekTime(Number(e.target.value))}
            aria-label="Intro timeline scrubber"
            className="absolute inset-0 h-5 w-full cursor-pointer opacity-0"
          />
        </div>
      </footer>
    </div>
  );
}
