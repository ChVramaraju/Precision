"use client";

import { useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import { NAV_LINKS } from "./landing-data";
import { LandingNavbar } from "./landing-navbar";
import { LandingUniverseCanvas } from "./landing-universe";
import { LandingHero } from "./landing-hero";
import { LandingProblem } from "./landing-problem";
import { LandingFlow } from "./landing-flow";
import { LandingIntelligence } from "./landing-intelligence";
import { LandingStudio } from "./landing-studio";
import { LandingBlueprint } from "./landing-blueprint";
import { LandingDemo } from "./landing-demo";
import { LandingUseCases } from "./landing-use-cases";
import { LandingCtaFooter } from "./landing-cta-footer";

interface LandingPageProps {
  onReplayIntro: () => void;
  /** Opacity reveal (0..1) during Scene 05 Part B handoff; always 1 once settled. */
  revealOpacity?: number;
}

/**
 * Complete public-facing Precision SaaS landing page.
 * Separate architectural module from the cinematic intro engine.
 */
export function LandingPage({ onReplayIntro, revealOpacity = 1 }: LandingPageProps) {
  const [activeSection, setActiveSection] = useState<string>("home");

  // Scrollspy tracking for active navigation link indicator
  useEffect(() => {
    const ids = NAV_LINKS.map((l) => l.id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0.05 },
    );
    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-testid="precision-landing"
        className="precision-landing-shell relative z-10 flex min-h-dvh flex-col"
        style={{ opacity: revealOpacity }}
      >
        <LandingUniverseCanvas />

        <a
          href="#main-content"
          className="visually-hidden fixed start-4 top-4 z-50 rounded-md bg-[var(--landing-cta-bg)] px-4 py-2 text-sm font-semibold text-[var(--landing-cta-fg)]"
        >
          Skip to main content
        </a>

        <div className="relative z-10 flex flex-1 flex-col">
          <LandingNavbar onReplayIntro={onReplayIntro} activeSection={activeSection} />

          <main className="flex-1">
            <LandingHero />
            <LandingProblem />
            <LandingFlow />
            <LandingIntelligence />
            <LandingStudio />
            <LandingBlueprint />
            <LandingUseCases />
            <LandingDemo />
            <LandingCtaFooter onReplayIntro={onReplayIntro} />
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
