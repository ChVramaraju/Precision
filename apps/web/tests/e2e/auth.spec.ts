import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

function isSupabaseConfiguredForE2E(): boolean {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  ) {
    return true;
  }
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envLocalPath)) return false;
  const raw = fs.readFileSync(envLocalPath, "utf8");
  const hasUrl = /^\s*NEXT_PUBLIC_SUPABASE_URL\s*=\s*\S+/m.test(raw);
  const hasKey = /^\s*NEXT_PUBLIC_SUPABASE_ANON_KEY\s*=\s*\S+/m.test(raw);
  return hasUrl && hasKey;
}

test.describe("Precision authentication routes", () => {
  test("login, signup, recovery, reset, verify-email, redirects, and axe audits", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const supabaseConfigured = isSupabaseConfiguredForE2E();
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });

    // Unauthenticated /workspace fails closed and redirects to /login?returnTo=%2Fworkspace
    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/login\?.*returnTo=%2Fworkspace/);

    // Legacy /get-started redirects cleanly to /login
    await page.goto("/get-started");
    await expect(page).toHaveURL(/\/login/);
    await expect(
      page.getByRole("heading", { level: 1, name: /Welcome Back to Precision/i }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Continue with Google/i })).toBeVisible();

    // Password visibility toggle works accessibly
    const pwInput = page.getByLabel("Password", { exact: true });
    await pwInput.fill("Precision!2026");
    await page.getByRole("button", { name: /Show password/i }).click();
    await expect(pwInput).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: /Hide password/i }).click();
    await expect(pwInput).toHaveAttribute("type", "password");

    // Inline email validation fires on submit
    await page.getByLabel(/Email address/i).fill("not-an-email");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(
      page.getByText(/Enter an email address in the format you@example.com/i),
    ).toBeVisible();

    if (supabaseConfigured) {
      // Configured mode: never show the pending-configuration banner
      await expect(page.getByText(/Google OAuth awaiting configuration/i)).toHaveCount(0);
    } else {
      // Unconfigured mode: honest Google OAuth pending state (zero fake login)
      await page.getByRole("button", { name: /Continue with Google/i }).click();
      await expect(page.getByText(/Google OAuth awaiting configuration/i)).toBeVisible();
    }

    // Axe WCAG 2.0/2.1 AA audit in Light & Dark modes on /login
    const axeLoginLight = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(axeLoginLight.violations).toEqual([]);

    await page.getByRole("button", { name: "Switch to dark theme" }).click();
    const axeLoginDark = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(axeLoginDark.violations).toEqual([]);

    // Navigate to /signup and verify strength meter + axe
    await page.getByRole("link", { name: "Create Account" }).click();
    await expect(page).toHaveURL(/\/signup/);
    await expect(
      page.getByRole("heading", { level: 1, name: /Create Your Precision Account/i }),
    ).toBeVisible();
    await page.getByLabel("Password", { exact: true }).fill("Precision!2026");
    await expect(page.getByText("Strong")).toBeVisible();

    const axeSignupDark = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(axeSignupDark.violations).toEqual([]);

    // Navigate to /forgot-password (avoid triggering external email in configured mode)
    await page.goto("/forgot-password");
    await expect(
      page.getByRole("heading", { level: 1, name: /Forgot Your Password/i }),
    ).toBeVisible();
    if (!supabaseConfigured) {
      await page.getByLabel(/Registered email address/i).fill("alex@example.com");
      await page.getByRole("button", { name: /Send Reset Link/i }).click();
      await expect(page.getByText(/Recovery email service pending/i)).toBeVisible();
    }

    // Navigate to /reset-password without token -> blocked honestly
    await page.goto("/reset-password");
    await expect(
      page.getByRole("heading", { level: 1, name: /Set a New Password/i }),
    ).toBeVisible();
    await expect(page.getByText(/Reset token required/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Reset Password/i })).toBeDisabled();

    // Navigate to /verify-email with email param -> masked display & resend button present
    await page.goto("/verify-email?email=sanjeeth@precision.app");
    await expect(page.getByText("sa•••h@precision.app")).toBeVisible();
    if (!supabaseConfigured) {
      await page.getByRole("button", { name: /Resend Verification Email/i }).click();
      await expect(page.getByText(/Verification delivery pending/i)).toBeVisible();
      await expect(
        page.getByRole("button", { name: /Resend Verification Email \(/i }),
      ).toBeDisabled();
    } else {
      await expect(page.getByRole("button", { name: /Resend Verification Email/i })).toBeVisible();
    }

    // Zero horizontal overflow across auth pages
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
