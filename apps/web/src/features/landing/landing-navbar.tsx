"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Menu, RotateCcw, X } from "lucide-react";
import { PrecisionWordmark } from "@/components/brand/precision-mark";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NAV_LINKS } from "./landing-data";
import { cn } from "@/lib/utils";

interface LandingNavbarProps {
  onReplayIntro: () => void;
  activeSection: string;
}

export function LandingNavbar({ onReplayIntro, activeSection }: LandingNavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-colors duration-300",
        scrolled
          ? "border-b border-[var(--landing-card-border-subtle)] bg-[var(--landing-header-bg)] backdrop-blur-md"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a
          href="#home"
          className="inline-flex shrink-0 items-center gap-2 rounded-md py-1"
          aria-label="Precision home"
        >
          <PrecisionWordmark size="sm" tone="auto" />
        </a>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <a
                key={link.id}
                href={link.href}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "relative rounded-md px-3 py-2 text-xs font-medium transition-colors",
                  isActive
                    ? "text-[var(--fg)]"
                    : "text-[var(--fg-secondary)] hover:text-[var(--fg)]",
                )}
              >
                {link.label}
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 bottom-1 h-[2px] rounded-full bg-[var(--accent)]"
                  />
                ) : null}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReplayIntro}
            aria-label="Replay Intro"
            className="hidden min-h-9 items-center gap-1.5 rounded-full border border-[var(--landing-panel-border)] bg-[var(--surface)]/80 px-3 text-xs font-medium text-[var(--fg)] transition-colors hover:bg-[var(--surface-elevated)] sm:inline-flex"
          >
            <RotateCcw className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>Replay Intro</span>
          </button>

          <ThemeToggle className="min-h-9 rounded-full border-[var(--landing-panel-border)]" />

          <Link
            href="/login"
            className="hidden min-h-9 items-center gap-1.5 rounded-full bg-[var(--landing-cta-bg)] px-4 text-xs font-semibold text-[var(--landing-cta-fg)] transition-colors hover:bg-[var(--landing-cta-hover)] md:inline-flex"
          >
            <span>Get Started</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full border border-[var(--landing-panel-border)] bg-[var(--surface)] text-[var(--fg)] lg:hidden"
          >
            {menuOpen ? (
              <X className="size-4" aria-hidden="true" />
            ) : (
              <Menu className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen ? (
          <motion.nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="border-b border-[var(--landing-panel-border)] bg-[var(--surface)] px-4 pb-5 pt-3 shadow-lg lg:hidden"
          >
            <ul className="space-y-1">
              {NAV_LINKS.map((link) => {
                const isActive = activeSection === link.id;
                return (
                  <li key={link.id}>
                    <a
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={isActive ? "true" : undefined}
                      className={cn(
                        "flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium",
                        isActive
                          ? "bg-[var(--accent-soft)] text-[var(--fg)]"
                          : "text-[var(--fg-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]",
                      )}
                    >
                      <span>{link.label}</span>
                      {isActive ? (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
                        />
                      ) : null}
                    </a>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 flex flex-col gap-2 border-t border-[var(--border)] pt-4">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onReplayIntro();
                }}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-[var(--landing-panel-border)] px-4 text-sm font-medium text-[var(--fg)]"
              >
                <RotateCcw className="size-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Replay Intro</span>
              </button>
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-[var(--landing-cta-bg)] px-4 text-sm font-semibold text-[var(--landing-cta-fg)]"
              >
                <span>Get Started</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
