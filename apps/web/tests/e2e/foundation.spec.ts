import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("Precision intro, full landing page, and auth handoff", () => {
  test("controls, skip, full landing sections, interactions, axe audits, and replay", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });

    await page.goto("/");

    // Intro renders with WebGL particle stage + minimal controls
    await expect(page.getByTestId("precision-particle-stage")).toBeVisible();
    await expect(page.getByRole("button", { name: "Pause intro" })).toBeVisible();
    await expect(page.getByRole("button", { name: /soundscape/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Skip Intro" })).toBeVisible();

    // Pause / Resume works
    await page.getByRole("button", { name: "Pause intro" }).click();
    await expect(page.getByRole("button", { name: "Resume intro" })).toBeVisible();
    await page.getByRole("button", { name: "Resume intro" }).click();
    await expect(page.getByRole("button", { name: "Pause intro" })).toBeVisible();

    // Skip reveals the complete separate Precision public landing page
    await page.getByRole("button", { name: "Skip Intro" }).click();
    await expect(page.getByTestId("precision-landing")).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: /From vague ideas to/i }),
    ).toBeVisible();

    // 4-stage interactive Precision Flow tabs
    await page.getByRole("tab", { name: /CLARIFY/i }).click();
    await expect(page.getByText(/Separated UNCLEAR vs\. MISSING registers/i)).toBeVisible();

    // AI Product Architect explicit human review lifecycle
    await page
      .getByRole("group", { name: /Review Faculty Workspace/i })
      .getByRole("button", { name: "Accept" })
      .click();

    // Visual Preview Studio schema toggle
    await page.getByRole("button", { name: "JSON Spec" }).click();
    await expect(page.getByText(/"visual-spec-v1"/)).toBeVisible();

    // Interactive sample request analyzer preserves verbatim source quote
    await page
      .getByLabel(/Describe your project idea/i)
      .fill(
        "Build a clinic booking portal where patients can check attendance and reschedule appointments.",
      );
    await page.getByRole("button", { name: "Analyze Sample" }).click();
    await expect(
      page.getByText(/Original source preserved verbatim:/i).getByText(/reschedule appointments/i),
    ).toBeVisible();

    // Wait for EditorialReveal entrance opacity to settle before measuring contrast
    await expect
      .poll(async () =>
        page.getByText("Client-side demo · No live LLM connected").evaluate((el) => {
          let opacity = 1;
          let cur: HTMLElement | null = el as HTMLElement;
          while (cur) {
            opacity *= parseFloat(getComputedStyle(cur).opacity || "1");
            cur = cur.parentElement;
          }
          return opacity;
        }),
      )
      .toBeGreaterThanOrEqual(0.999);

    // Wait for EditorialReveal entrance opacity to settle before measuring contrast
    await expect
      .poll(async () =>
        page
          .getByText("Client-side demo · No live LLM connected")
          .evaluate((el) => {
            let opacity = 1;
            let cur: HTMLElement | null = el as HTMLElement;
            while (cur) {
              opacity *= parseFloat(getComputedStyle(cur).opacity || "1");
              cur = cur.parentElement;
            }
            return opacity;
          }),
      )
      .toBeGreaterThanOrEqual(0.999);

    // Axe WCAG 2.0/2.1 AA audit in default Light mode
    const axeLight = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(axeLight.violations).toEqual([]);

    // Switch to Dark mode via ThemeToggle and verify WCAG 2.0/2.1 AA audit
    await page.getByRole("button", { name: "Switch to dark theme" }).click();
    await page.waitForTimeout(400); // Allow 300ms sticky header color transition to settle
    const axeDark = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(axeDark.violations).toEqual([]);

    // Zero horizontal overflow
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);

    // Keyboard skip link reveals cleanly on focus
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await skipLink.focus();
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeVisible();

    // Clean authentication handoff route works
    await page.getByRole("link", { name: "Try Precision Now" }).click();
    await expect(page).toHaveURL(/\/login/);
    await expect(
      page.getByRole("heading", { level: 1, name: /Welcome Back to Precision/i }),
    ).toBeVisible();

    // Navigate back and verify Replay Intro restarts cleanly without duplicate canvases
    await page.getByRole("link", { name: /Back to Precision/i }).click();
    await page.getByRole("button", { name: "Skip Intro" }).click();
    await page
      .getByRole("button", { name: /Replay Intro/i })
      .filter({ visible: true })
      .first()
      .click();
    await expect(page.getByRole("button", { name: "Pause intro" })).toBeVisible();
    const canvasCount = await page.locator("canvas").count();
    expect(canvasCount).toBeLessThanOrEqual(2); // WebGL intro canvas only

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("honors prefers-reduced-motion with simplified immediate reveal", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByTestId("reduced-motion-banner")).toBeVisible();
    await expect(page.getByTestId("precision-landing")).toBeVisible();
  });
});
