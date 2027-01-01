import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  buildContextualPriyaReply,
  FormattedPriyaMessage,
  PriyaPanel,
} from "@/features/workspace/priya-panel";
import { INITIAL_SAMPLE_PROJECTS } from "@/features/workspace/workspace-fixtures";

describe("PriyaPanel UX, accessibility, XSS safety, and context helpers", () => {
  it("renders hands-free UI with zero push-to-talk text and accessible live status region", () => {
    render(
      <PriyaPanel
        activeProject={INITIAL_SAMPLE_PROJECTS[0]}
        pathname="/workspace/projects/proj-college/requirements"
      />,
    );
    const panel = screen.getByLabelText("Priya AI Assistant");
    expect(panel.getAttribute("data-voice-state")).toBe("IDLE");
    expect(panel.textContent?.toLowerCase()).not.toContain("push-to-talk");
    expect(panel.textContent?.toLowerCase()).not.toContain("hold to talk");

    const status = screen.getByTestId("priya-voice-state");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.getAttribute("role")).toBe("status");
    expect(screen.getByTestId("priya-live-voice-btn")).toBeTruthy();
    expect(screen.getByText(/REST transcript after pause/i)).toBeTruthy();
  });

  it("renders structured markdown safely without injecting script elements", () => {
    const { container } = render(
      <FormattedPriyaMessage
        content={"**Confirmed:** Safe `code`\n\n- <script>alert(1)</script> item"}
      />,
    );
    expect(container.querySelector("script")).toBeNull();
    expect(container.textContent).toContain("<script>alert(1)</script>");
    expect(container.querySelector("strong")?.textContent).toBe("Confirmed:");
    expect(container.querySelector("code")?.textContent).toBe("code");
  });

  it("builds route-aware contextual replies that separate proposals from confirmed scope", () => {
    const proj = INITIAL_SAMPLE_PROJECTS[0];
    const summary = buildContextualPriyaReply(
      "Give me a summary",
      proj,
      "/workspace/projects/proj-college/blueprint",
    );
    expect(summary).toContain("blueprint");
    expect(summary).toContain("CONFIRMED");
    expect(summary).toContain("Proposed architecture");
    expect(buildContextualPriyaReply("What is missing?", proj, "/workspace")).toContain("MISSING");
    expect(buildContextualPriyaReply("Hi", undefined, "/workspace")).toContain(
      "don't have an active project",
    );
  });
});
