import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("Precision frontend foundation shell", () => {
  test("renders cleanly without console errors and passes axe accessibility checks", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });

    await page.goto("/");

    await expect(
      page.getByRole("heading", { level: 1, name: /From vague requests to precise products/i }),
    ).toBeVisible();
    await expect(page.getByText("Confirmed by request")).toBeVisible();
    await expect(page.getByText("AI proposal — awaiting approval")).toBeVisible();

    // Verify light theme accessibility
    const lightResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(lightResults.violations).toEqual([]);

    // Toggle to dark theme and verify meta + accessibility
    const toggleToDark = page.getByRole("button", { name: "Switch to dark theme" });
    await toggleToDark.click();
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "dark");

    const darkResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(darkResults.violations).toEqual([]);

    // Check horizontal overflow does not occur at current viewport
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);

    // Check keyboard navigation reaches the skip link and toggle with visible outline
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeFocused();
    const outlineStyle = await skipLink.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outlineStyle).not.toBe("none");

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
