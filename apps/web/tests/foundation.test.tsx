import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StatusBadge } from "@/components/shared/status-badge";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { parsePublicEnv } from "@/lib/env";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import { REQUIREMENT_STATES, SEMANTIC_STATUS_LABELS } from "@/types/status";

function installMatchMedia(matchesDark = false) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("dark") ? matchesDark : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("frontend foundation", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.head.innerHTML = '<meta name="color-scheme" content="light dark">';
    installMatchMedia(false);
    useUiStore.setState({ isSidebarOpen: true });
  });

  it("enforces exactly three requirement states", () => {
    expect(REQUIREMENT_STATES).toEqual(["CONFIRMED", "UNCLEAR", "MISSING"]);
  });

  it("renders accessible status labels paired with decorative icons", () => {
    const { container } = render(<StatusBadge status="PROPOSED" />);
    expect(screen.getByText(SEMANTIC_STATUS_LABELS.PROPOSED)).toBeInTheDocument();
    const icon = container.querySelector("svg");
    expect(icon).toHaveAttribute("aria-hidden", "true");
  });

  it("merges Tailwind classes deterministically via cn()", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });

  it("validates public environment variables and rejects invalid URLs", () => {
    const parsed = parsePublicEnv({});
    expect(parsed.NEXT_PUBLIC_APP_NAME).toBe("Precision");
    expect(parsed.NEXT_PUBLIC_API_BASE_URL).toBe("http://localhost:8000/api/v1");
    expect(() => parsePublicEnv({ NEXT_PUBLIC_API_BASE_URL: "not-a-valid-url" })).toThrow();
  });

  it("toggles transient sidebar UI state in Zustand", () => {
    expect(useUiStore.getState().isSidebarOpen).toBe(true);
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().isSidebarOpen).toBe(false);
  });

  it("switches color-scheme meta tag and removes override when returning to system", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    const meta = document.querySelector('meta[name="color-scheme"]');
    const button = screen.getByRole("button", { name: "Switch to dark theme" });

    await user.click(button);
    expect(meta?.getAttribute("content")).toBe("dark");
    expect(window.localStorage.getItem("color-scheme")).toBe("dark");

    const backButton = screen.getByRole("button", { name: "Switch to light theme" });
    await user.click(backButton);
    expect(meta?.getAttribute("content")).toBe("light dark");
    expect(window.localStorage.getItem("color-scheme")).toBeNull();
  });
});
