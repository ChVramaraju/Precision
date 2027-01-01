"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

type ColorScheme = "light" | "dark";
const STORAGE_KEY = "color-scheme";

function getSystemScheme(): ColorScheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readStoredScheme(): ColorScheme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function applySchemeMeta(scheme: ColorScheme | null): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", scheme ?? "light dark");
  }
}

interface ThemeToggleProps {
  className?: string;
}

/**
 * Accessible two-state color-scheme override toggle following Modern Web Guidance:
 * defaults to system preference, pins only when diverging from system, and removes
 * the stored override when returning to system preference.
 */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const [renderedScheme, setRenderedScheme] = useState<ColorScheme>("light");

  useEffect(() => {
    const sync = () => {
      const stored = readStoredScheme();
      applySchemeMeta(stored);
      setRenderedScheme(stored ?? getSystemScheme());
    };

    sync();

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = () => {
      if (readStoredScheme() === null) {
        setRenderedScheme(media.matches ? "dark" : "light");
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) {
        sync();
      }
    };

    media.addEventListener("change", handleMediaChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      media.removeEventListener("change", handleMediaChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  function handleToggle() {
    const current = readStoredScheme() ?? getSystemScheme();
    const target: ColorScheme = current === "dark" ? "light" : "dark";
    const system = getSystemScheme();
    const nextStored: ColorScheme | null = target === system ? null : target;

    try {
      if (nextStored === null) {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, nextStored);
      }
    } catch {
      // Storage blocked; still update the in-memory meta tag for this session.
    }

    applySchemeMeta(nextStored);
    setRenderedScheme(target);
  }

  const nextLabel = renderedScheme === "dark" ? "Switch to light theme" : "Switch to dark theme";

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={nextLabel}
      className={cn(
        "inline-flex min-h-9 min-w-9 items-center justify-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--fg)] transition-colors hover:bg-[var(--surface-elevated)]",
        className,
      )}
    >
      <span className="theme-icon-dark" aria-hidden="true">
        <Moon className="size-4" />
      </span>
      <span className="theme-icon-light" aria-hidden="true">
        <Sun className="size-4" />
      </span>
      <span className="hidden sm:inline">{renderedScheme === "dark" ? "Dark" : "Light"}</span>
    </button>
  );
}
