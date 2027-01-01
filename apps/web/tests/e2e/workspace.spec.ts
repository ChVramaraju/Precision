import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("Precision customer workspace & Priya assistant", () => {
  test("dashboard, Priya resizing parity, readable long responses, full journey, and axe audits", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });

    await page.goto("/workspace");
    await expect(
      page.getByRole("heading", { level: 1, name: /Welcome to Precision/i }),
    ).toBeVisible();
    await expect(page.getByText("Continue Your Work")).toBeVisible();

    const viewport = page.viewportSize();
    const isDesktopXl = Boolean(viewport && viewport.width >= 1280);

    if (isDesktopXl) {
      // Canonical Priya portrait loads cleanly
      const priyaImg = page.getByAltText(/Priya — Official Precision AI Assistant/i);
      await expect(priyaImg).toBeVisible();
      const loaded = await priyaImg.evaluate(
        (img) => img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0,
      );
      expect(loaded).toBe(true);

      // REGRESSION 1: Overview resizes cleanly when Priya closes & re-opens
      const main = page.getByTestId("workspace-main");
      const openOverviewWidth = (await main.boundingBox())!.width;

      await page.getByRole("button", { name: "Minimize Priya assistant" }).click();
      await page.waitForTimeout(320); // Wait for 220ms transition
      const closedOverviewWidth = (await main.boundingBox())!.width;
      expect(closedOverviewWidth).toBeGreaterThan(openOverviewWidth + 320);

      // REGRESSION 2: Other routes match Overview width identically (closed persists via preference)
      await page.goto("/workspace/projects/proj-college/requirements");
      await page.waitForTimeout(420);
      const closedReqWidth = (await main.boundingBox())!.width;
      expect(Math.abs(closedReqWidth - closedOverviewWidth)).toBeLessThanOrEqual(2);

      await page.getByRole("button", { name: "Toggle Priya assistant" }).click();
      await page.waitForTimeout(420);
      const openReqWidth = (await main.boundingBox())!.width;
      expect(Math.abs(openReqWidth - openOverviewWidth)).toBeLessThanOrEqual(2);

      // Return to Overview with Priya open and verify typography + long-response scroll
      await page.goto("/workspace");
      await expect(
        page.getByRole("heading", { level: 1, name: /Welcome to Precision/i }),
      ).toBeVisible();

      const desktopRail = page.getByTestId("priya-desktop-rail");
      const composer = desktopRail.getByLabel(/Ask Priya about your active project/i);
      await composer.fill("What is missing?");
      await composer.press("Enter");
      await expect(
        desktopRail.getByTestId("priya-conversation").getByText(/Recommended next steps/i),
      ).toBeVisible();

      await composer.fill("Give me a full project summary");
      await composer.press("Enter");
      await expect(
        desktopRail.getByTestId("priya-conversation").getByText(/Here is a full snapshot/i),
      ).toBeVisible();

      const msgMetrics = await desktopRail
        .getByTestId("priya-conversation")
        .locator('article[data-role="assistant"]')
        .last()
        .evaluate((el) => {
          const style = getComputedStyle(el);
          return {
            fontSize: parseFloat(style.fontSize),
            lineHeight: parseFloat(style.lineHeight),
          };
        });
      expect(msgMetrics.fontSize).toBeGreaterThanOrEqual(14);
      expect(msgMetrics.lineHeight / msgMetrics.fontSize).toBeGreaterThanOrEqual(1.5);

      // Verify multiline Shift+Enter does NOT prematurely submit
      await composer.fill("Line 1");
      await composer.press("Shift+Enter");
      await composer.type("Line 2");
      await expect(composer).toHaveValue("Line 1\nLine 2");
      await composer.fill("");

      // Verify conversation box scrolls to show latest reply
      const scrollState = await desktopRail.getByTestId("priya-conversation").evaluate((el) => ({
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        scrollTop: el.scrollTop,
      }));
      expect(scrollState.scrollHeight).toBeGreaterThan(scrollState.clientHeight);
      expect(scrollState.scrollTop).toBeGreaterThan(0);
    } else {
      // Mobile: Priya drawer opens on tap and closes cleanly
      await page.getByRole("button", { name: "Toggle Priya assistant" }).click();
      const drawer = page.getByRole("dialog", { name: "Priya AI Assistant" });
      await expect(drawer).toBeVisible();
      await drawer.getByRole("button", { name: "Minimize Priya assistant" }).click();
      await expect(drawer).toBeHidden();
    }

    // Axe WCAG 2.0/2.1 AA audit in Light & Dark modes
    const axeLight = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(axeLight.violations).toEqual([]);

    await page.getByRole("button", { name: "Switch to dark theme" }).click();
    await page.waitForTimeout(300);
    const axeDark = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(axeDark.violations).toEqual([]);

    // Navigate directly through core project workflow screens
    await page.goto("/workspace/projects/proj-college/requirements");
    await expect(
      page.getByRole("heading", { level: 1, name: /Requirement Intelligence/i }),
    ).toBeVisible();
    await page.getByRole("tab", { name: /MISSING/i }).click();
    await expect(
      page.getByRole("button", { name: /REQ-006.*Authentication & SSO rules/i }),
    ).toBeVisible();

    await page.goto("/workspace/projects/proj-college/clarifications");
    await expect(
      page.getByRole("heading", { level: 1, name: /Client Clarification Center/i }),
    ).toBeVisible();

    await page.goto("/workspace/projects/proj-college/architecture");
    await expect(
      page.getByRole("heading", { level: 1, name: /AI Product Architect/i }),
    ).toBeVisible();

    await page.goto("/workspace/projects/proj-college/preview");
    await expect(
      page.getByRole("heading", { level: 1, name: /Visual Preview Studio/i }),
    ).toBeVisible();
    await expect(page.getByText(/Spec Valid \(v1\)/i)).toBeVisible();
    await page.getByRole("button", { name: "JSON Spec" }).click();
    await expect(page.getByText(/"visual-spec-v1"/)).toBeVisible();

    await page.goto("/workspace/projects/proj-college/blueprint");
    await expect(
      page.getByRole("heading", { level: 1, name: /Unified Project Blueprint/i }),
    ).toBeVisible();

    await page.goto("/workspace/projects/proj-college/brief");
    await expect(page.getByRole("heading", { level: 1, name: /Brief Builder/i })).toBeVisible();

    await page.goto("/workspace/projects/proj-college/deliverables");
    await expect(
      page.getByText(/Proposed Deliverables \(Separate from Official Scope\)/i),
    ).toBeVisible();

    await page.goto("/workspace/projects/proj-college/exports");
    await expect(page.getByRole("button", { name: /Download \.md/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Download \.json/i })).toBeVisible();

    await page.goto("/workspace/projects/proj-college/history");
    await expect(page.getByRole("heading", { level: 1, name: /Version History/i })).toBeVisible();

    await page.goto("/workspace/settings");
    await expect(
      page.getByRole("heading", { level: 1, name: /Account Settings & Privacy/i }),
    ).toBeVisible();

    await page.goto("/workspace/help");
    await expect(page.getByRole("heading", { level: 1, name: /Help & Support/i })).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
