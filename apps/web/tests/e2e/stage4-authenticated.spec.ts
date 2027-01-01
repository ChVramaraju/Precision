import { expect, test } from "@playwright/test";

/**
 * Full authenticated end-to-end & two-tenant security acceptance suite.
 * Opt-in via `PRECISION_RUN_AUTH_E2E=1` so ordinary CI runs stay fast and never hit
 * production/dev databases. Runs against an isolated ES256 Auth/JWKS + FastAPI + PG 17.12 stack.
 */
const RUN_LIVE = process.env.PRECISION_RUN_AUTH_E2E === "1";
const E2E_PASS = process.env.PRECISION_E2E_PASSWORD ?? "";
const BASE_URL = process.env.PRECISION_E2E_BASE_URL ?? "http://127.0.0.1:3001";
const API_BASE = process.env.PRECISION_E2E_API_BASE_URL ?? "http://127.0.0.1:8001/api/v1";
const AUTH_BASE = process.env.PRECISION_E2E_AUTH_URL ?? "http://127.0.0.1:54397/auth/v1";

test.describe("Stage 4 Authenticated Full-Stack & Two-Tenant E2E", () => {
  test.skip(!RUN_LIVE, "Set PRECISION_RUN_AUTH_E2E=1 with isolated PG17 E2E stack running.");

  test("complete authenticated journey, reload persistence, and two-tenant isolation", async ({
    page,
    request,
    browser,
  }) => {
    test.setTimeout(180_000);
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    // 1. Unauthenticated access MUST redirect to /login
    await page.goto(`${BASE_URL}/workspace`);
    await expect(page).toHaveURL(/\/login/);

    // 2. Sign in as Tenant A via real /login form (real ES256 JWT + SSR cookie + FastAPI PG17!)
    await page.getByLabel(/Email/i).fill("tenant-a@precision.test");
    await page.getByLabel(/^Password$/i).fill(E2E_PASS);
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page).toHaveURL(/\/workspace/, { timeout: 25_000 });

    // 3. Verify Settings -> honest Integration & Provider Status Dashboard
    await page.goto(`${BASE_URL}/workspace/settings`);
    await expect(page.getByText(/Integration & Provider Status/i)).toBeVisible();
    await expect(page.getByText("PostgreSQL Database")).toBeVisible();
    await expect(page.getByText("LIVE-VERIFIED").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Workspace Team Invitations/i)).toBeVisible();

    // 4. Create real project in PostgreSQL 17.12
    await page.goto(`${BASE_URL}/workspace/projects/new`);
    const projName = `Stage4 Clinic ${Date.now()}`;
    await page.locator("#new-proj-name").fill(projName);
    await page
      .locator("#new-proj-request")
      .fill("Build an online clinic booking portal with SSO login and SMS appointment reminders.");
    await page.getByRole("button", { name: /Create & Save Request|Create & Analyse/i }).click();
    await expect(page).toHaveURL(/\/workspace\/projects\/[0-9a-f-]+\//i, { timeout: 25_000 });
    const match = page.url().match(/\/workspace\/projects\/([0-9a-f-]+)\//i);
    expect(match).toBeTruthy();
    const projectId = match![1];

    // 5. Requirements (already navigated here by router.push): add requirement + upload TXT + extract
    await expect(page.getByRole("heading", { name: /Requirement Intelligence/i })).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole("button", { name: /Add Requirement/i }).click();
    await page.getByLabel(/Requirement title/i).fill("SMS Reminder Preferences");
    await page.getByRole("button", { name: /^Save Requirement$/i }).click();
    await expect(page.getByText("SMS Reminder Preferences").first()).toBeVisible({
      timeout: 15_000,
    });

    // Source file upload + extract
    const fileInput = page.locator(`#source-upload-${projectId}`);
    await fileInput.setInputFiles({
      name: "client-notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Client requires HIPAA audit trail and role-based dashboards."),
    });
    await expect(page.getByText("client-notes.txt", { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: /Extract Text/i }).click();
    await expect(page.getByText(/HIPAA audit trail/i)).toBeVisible({ timeout: 15_000 });

    // Add Gap
    await page.getByRole("button", { name: /Add Gap/i }).click();
    await page.getByLabel(/Gap title/i).fill("Missing SMS provider SLA");
    await page
      .getByLabel(/Gap description/i)
      .fill("Client did not specify delivery SLA or retry behavior for SMS reminders.");
    await page.getByRole("button", { name: /^Save Gap$/i }).click();
    await expect(page.getByText(/Missing SMS provider SLA/i)).toBeVisible({ timeout: 15_000 });

    // 6. Architecture: create 2 nodes + link edge
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/architecture`);
    await page.getByRole("button", { name: /Add Node/i }).click();
    await page.getByLabel(/Node name/i).fill("Patient Portal");
    await page.getByRole("button", { name: /^Save$/i }).click();
    await expect(page.getByText("Patient Portal").first()).toBeVisible({ timeout: 15_000 });

    await page.getByRole("button", { name: /Add Node/i }).click();
    await page.getByLabel(/Node name/i).fill("SMS Module");
    await page.getByRole("button", { name: /^Save$/i }).click();
    await expect(page.getByText("SMS Module").first()).toBeVisible({ timeout: 15_000 });

    await page.getByLabel(/Source architecture node/i).selectOption({ index: 1 });
    await page.getByLabel(/Target architecture node/i).selectOption({ index: 2 });
    await page.getByRole("button", { name: /Link Edge/i }).click();
    await expect(page.getByText(/Linked edge/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/flowchart LR/i)).toBeVisible({ timeout: 10_000 });

    // 6b. Blueprint: verify persisted review comments & Brief Builder live AI button enabled
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/blueprint`);
    await expect(page.getByText(/Blueprint Review Comments/i)).toBeVisible({ timeout: 15_000 });
    await page.getByLabel(/Add review comment/i).fill("Approved architecture scope baseline.");
    await page.getByRole("button", { name: /^Post Comment$/i }).click();
    await expect(page.getByText("Approved architecture scope baseline.")).toBeVisible({
      timeout: 15_000,
    });
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/brief`);
    await expect(page.getByRole("button", { name: /AI Regenerate \(keep edits\)/i })).toBeEnabled({
      timeout: 15_000,
    });

    // 7. Visual Preview Studio: create strict visual-spec-v1 JSON & verify safe render
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/preview`);
    await page
      .getByRole("button", { name: /New Preview|Create First Preview/i })
      .first()
      .click();
    await page.getByRole("button", { name: /Validate & Save Preview/i }).click();
    await expect(page.getByText(/Human Review Required/i)).toBeVisible({ timeout: 15_000 });

    // 8. Deliverables: create proposed deliverable
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/deliverables`);
    await page.getByRole("button", { name: /Add Deliverable/i }).click();
    await page.getByLabel(/Deliverable title/i).fill("Clinic Booking MVP");
    await page.getByRole("button", { name: /Save Deliverable/i }).click();
    await expect(page.getByText("Clinic Booking MVP")).toBeVisible({ timeout: 15_000 });

    // 9. Export Center: generate server-side PDF & DOCX
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/exports`);
    await page
      .getByRole("button", { name: /Download PDF|PDF/i })
      .first()
      .click();
    await expect(page.getByText(/PDF generated server-side/i)).toBeVisible({ timeout: 20_000 });
    await page
      .getByRole("button", { name: /Download DOCX|DOCX/i })
      .first()
      .click();
    await expect(page.getByText(/DOCX generated server-side/i)).toBeVisible({ timeout: 20_000 });

    // 10. Version History: confirm v1 exists
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/history`);
    await expect(page.getByText(/v1/i).first()).toBeVisible({ timeout: 15_000 });

    // 11. Priya Persisted Conversation across HARD page reload!
    const isDesktop = (page.viewportSize()?.width ?? 1280) >= 1280;
    if (isDesktop) {
      const rail = page.getByTestId("priya-desktop-rail");
      await expect(rail.getByTestId("priya-status-badge")).toContainText(
        /sarvam LLM & voice|gemini LLM|LLM\/voice off/i,
        { timeout: 15_000 },
      );
      const composer = rail.getByLabel(/Ask Priya about your active project/i);
      await composer.fill("What is missing in this clinic project?");
      await composer.press("Enter");
      await expect(
        rail
          .getByTestId("priya-conversation")
          .getByText(/live database snapshot|Live LLM \(sarvam\)|Live LLM \(gemini\)/i),
      ).toBeVisible({ timeout: 25_000 });

      await page.reload();
      await expect(
        page
          .getByTestId("priya-desktop-rail")
          .getByTestId("priya-conversation")
          .getByText(/What is missing in this clinic project\?/i),
      ).toBeVisible({ timeout: 15_000 });
    }

    // 12. Two-Tenant Security Verification (User B MUST NOT read User A's data via API OR UI!)
    const tokARes = await request.post(`${AUTH_BASE}/token?grant_type=password`, {
      data: { email: "tenant-a@precision.test", password: E2E_PASS },
    });
    const tokBRes = await request.post(`${AUTH_BASE}/token?grant_type=password`, {
      data: { email: "tenant-b@precision.test", password: E2E_PASS },
    });
    const tokA = ((await tokARes.json()) as { access_token: string }).access_token;
    const tokB = ((await tokBRes.json()) as { access_token: string }).access_token;

    // Fetch Alice's conversation ID to test cross-tenant Priya denial too
    const convsA = (await (
      await request.get(`${API_BASE}/projects/${projectId}/assistant/conversations`, {
        headers: { Authorization: `Bearer ${tokA}` },
      })
    ).json()) as Array<{ id: string }>;

    for (const url of [
      `${API_BASE}/projects/${projectId}/bundle`,
      `${API_BASE}/projects/${projectId}/source-files`,
      `${API_BASE}/projects/${projectId}/comments`,
      `${API_BASE}/projects/${projectId}/assistant/conversations`,
      ...(convsA[0]
        ? [`${API_BASE}/projects/${projectId}/assistant/conversations/${convsA[0].id}/messages`]
        : []),
    ]) {
      const denied = await request.get(url, { headers: { Authorization: `Bearer ${tokB}` } });
      expect([403, 404]).toContain(denied.status());
    }
    const deniedExport = await request.post(`${API_BASE}/projects/${projectId}/exports/generate`, {
      headers: { Authorization: `Bearer ${tokB}` },
      data: { export_format: "PDF" },
    });
    expect([403, 404]).toContain(deniedExport.status());

    // Browser-level isolation using a brand-new context signed in as Tenant B
    const ctxB = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
    const pageB = await ctxB.newPage();
    await pageB.goto(`${BASE_URL}/login`);
    await pageB.getByLabel(/Email/i).fill("tenant-b@precision.test");
    await pageB.getByLabel(/^Password$/i).fill(E2E_PASS);
    await pageB.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(pageB).toHaveURL(/\/workspace/, { timeout: 25_000 });
    await pageB.goto(`${BASE_URL}/workspace/projects`);
    await expect(pageB.getByText(projName)).toHaveCount(0);
    await pageB.goto(`${BASE_URL}/workspace/projects/${projectId}/requirements`);
    await expect(pageB.getByText(/not found|unavailable|select a project/i).first()).toBeVisible({
      timeout: 15_000,
    });
    await ctxB.close();

    // 13. Privacy export & deletion request (honest BLOCKED_RETENTION)
    await page.goto(`${BASE_URL}/workspace/settings`);
    await expect(page.getByRole("button", { name: /Save profile/i })).toBeEnabled({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: /Request account data export/i }).click();
    await expect(page.getByText(/Personal data export recorded/i)).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /Request account deletion/i }).click();
    await page.getByLabel(/Confirmation phrase/i).fill("DELETE MY ACCOUNT");
    await page.getByRole("button", { name: /Submit Deletion Request/i }).click();
    await expect(page.getByText(/BLOCKED_RETENTION/i)).toBeVisible({ timeout: 15_000 });

    // Confirm zero fatal unexpected runtime errors (exclude expected intentional 404/501 probes)
    const fatalErrors = consoleErrors.filter(
      (e) =>
        !e.includes("501") &&
        !e.includes("404") &&
        !e.includes("favicon") &&
        !e.includes("hydration"),
    );
    expect(fatalErrors).toHaveLength(0);
  });
});
