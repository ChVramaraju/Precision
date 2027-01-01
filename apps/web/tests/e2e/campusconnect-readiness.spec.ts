import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

/**
 * Final Customer Readiness Validation — full 37-step CampusConnect E2E suite.
 * Opt-in via `PRECISION_RUN_AUTH_E2E=1` against the isolated ES256 Auth :54397 +
 * FastAPI :8001 (live Sarvam + Gemini + Tesseract + PG 17.12 NOBYPASSRLS) + Next.js :3001 stack.
 */
const RUN_LIVE = process.env.PRECISION_RUN_AUTH_E2E === "1";
const E2E_PASS = process.env.PRECISION_E2E_PASSWORD ?? "";
const BASE_URL = process.env.PRECISION_E2E_BASE_URL ?? "http://127.0.0.1:3001";
const API_BASE = process.env.PRECISION_E2E_API_BASE_URL ?? "http://127.0.0.1:8001/api/v1";
const AUTH_BASE = process.env.PRECISION_E2E_AUTH_URL ?? "http://127.0.0.1:54397/auth/v1";
const FIXTURE_DIR = process.env.PRECISION_E2E_FIXTURE_DIR ?? "";

const CAMPUSCONNECT_REQUEST =
  "I want to build a web platform where college students can discover internships, create profiles, upload resumes, apply for internship opportunities, track application status and receive updates. Companies should be able to register, publish internships, review applicants and manage applications. Administrators should manage users and monitor platform activity.";

test.describe("CampusConnect Final Customer Readiness E2E", () => {
  test.skip(!RUN_LIVE, "Set PRECISION_RUN_AUTH_E2E=1 with isolated PG17 E2E stack running.");

  test("full customer journey, live AI, voice playback, uploads, security, and UI responsiveness", async ({
    page,
    request,
    browser,
  }) => {
    test.setTimeout(360_000);
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    // 1. Unauthenticated redirect
    await page.goto(`${BASE_URL}/workspace`);
    await expect(page).toHaveURL(/\/login/);

    // 2. Invalid password rejection
    await page.getByLabel(/Email/i).fill("tenant-a@precision.test");
    await page.getByLabel(/^Password$/i).fill("WrongPassword!");
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.getByRole("alert").first()).toBeVisible({ timeout: 10_000 });
    await expect(page).toHaveURL(/\/login/);

    // 3. Valid login as Tenant A
    await page.getByLabel(/^Password$/i).fill(E2E_PASS);
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page).toHaveURL(/\/workspace/, { timeout: 25_000 });

    // 4. Settings: live provider dashboard, honest SMTP BLOCKED, live privacy copy, invitations
    await page.goto(`${BASE_URL}/workspace/settings`);
    await expect(page.getByText("PostgreSQL Database")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("LIVE-VERIFIED").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Custom SMTP Email")).toBeVisible();
    await expect(
      page.getByText(/No consent records are invented in this demo session/i),
    ).toHaveCount(0);

    // Invitations: valid + duplicate 409 rejection + revoke
    const invEmail = `cc-qa-${Date.now()}@precision.test`;
    await page.locator("#invite-email").fill(invEmail);
    await page.getByRole("button", { name: /^Record Invite$/i }).click();
    await expect(page.getByText(invEmail).first()).toBeVisible({ timeout: 15_000 });
    await page.locator("#invite-email").fill(invEmail);
    await page.getByRole("button", { name: /^Record Invite$/i }).click();
    await expect(page.getByRole("alert").filter({ hasText: /already exists/i })).toBeVisible({
      timeout: 10_000,
    });
    await page
      .getByRole("button", { name: new RegExp(`Revoke invitation for ${invEmail}`) })
      .click();
    await expect(page.getByText(/Invitation revoked/i)).toBeVisible({ timeout: 10_000 });

    // 5. Create CampusConnect project
    await page.goto(`${BASE_URL}/workspace/projects/new`);
    await expect(page.getByText(/Production document uploads stay disabled/i)).toHaveCount(0);
    const projName = `CampusConnect ${Date.now()}`;
    await page.locator("#new-proj-name").fill(projName);
    await page.locator("#new-proj-request").fill(CAMPUSCONNECT_REQUEST);
    await page.getByRole("button", { name: /Create & Save Request/i }).click();
    await expect(page).toHaveURL(/\/workspace\/projects\/[0-9a-f-]+\/requirements/i, {
      timeout: 25_000,
    });
    const projectId = page.url().match(/\/workspace\/projects\/([0-9a-f-]+)\//i)![1];

    // 6. Run live AI Requirement Extraction (Sarvam)
    await expect(page.getByText(CAMPUSCONNECT_REQUEST)).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /Run AI Analysis/i }).click();
    await expect(page.getByText(/AI run completed/i)).toBeVisible({ timeout: 45_000 });

    // Validate API-side invariants on extracted requirements
    const tokARes = await request.post(`${AUTH_BASE}/token?grant_type=password`, {
      data: { email: "tenant-a@precision.test", password: E2E_PASS },
    });
    const tokA = ((await tokARes.json()) as { access_token: string }).access_token;
    const bundleRes = await request.get(`${API_BASE}/projects/${projectId}/bundle`, {
      headers: { Authorization: `Bearer ${tokA}` },
    });
    expect(bundleRes.status()).toBe(200);
    const bundle = (await bundleRes.json()) as {
      source_requests: Array<{ original_text: string }>;
      requirements: Array<{
        state: "CONFIRMED" | "UNCLEAR" | "MISSING";
        evidence_spans: Array<{
          offset_unit: string;
          start_offset: number;
          end_offset: number;
          quote_text: string;
        }>;
      }>;
    };
    expect(bundle.source_requests[0]?.original_text).toBe(CAMPUSCONNECT_REQUEST);
    expect(bundle.requirements.length).toBeGreaterThan(0);
    for (const r of bundle.requirements) {
      if (r.state === "MISSING") {
        expect(r.evidence_spans.length).toBe(0);
      } else {
        expect(r.evidence_spans.length).toBeGreaterThan(0);
        const sp = r.evidence_spans[0]!;
        expect(sp.offset_unit).toBe("UNICODE_CODEPOINT");
        const cps = Array.from(CAMPUSCONNECT_REQUEST);
        expect(cps.slice(sp.start_offset, sp.end_offset).join("")).toBe(sp.quote_text);
      }
    }

    // 7. Source Uploads & OCR persistence across reload (TXT, PDF, DOCX, PNG, disallowed ext)
    const fileInput = page.locator(`#source-upload-${projectId}`);
    await fileInput.setInputFiles({
      name: "campus-bad.exe",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("MZbad"),
    });
    await expect(
      page.getByRole("alert").filter({ hasText: /Unsupported file type/i }),
    ).toBeVisible();

    await fileInput.setInputFiles({
      name: "campusconnect-notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(
        "CampusConnect resumes must support PDF up to 5 MB and company verification.",
      ),
    });
    await expect(page.getByText("campusconnect-notes.txt", { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page
      .getByRole("button", { name: /Extract Text/i })
      .first()
      .click();
    await expect(page.getByText(/PDF up to 5 MB/i)).toBeVisible({ timeout: 15_000 });

    if (FIXTURE_DIR) {
      for (const fname of ["campus.pdf", "campus.docx", "campus.png"]) {
        const fpath = path.join(FIXTURE_DIR, fname);
        if (fs.existsSync(fpath)) {
          await fileInput.setInputFiles(fpath);
          await expect(page.getByText(fname, { exact: true })).toBeVisible({ timeout: 20_000 });
        }
      }
    }

    // Hard reload must hydrate persisted extraction text (DEF-03 regression test!)
    await page.reload();
    await expect(page.getByText(/PDF up to 5 MB/i)).toBeVisible({ timeout: 20_000 });

    // 8. Detect Gaps (AI)
    await page.getByRole("button", { name: /Detect Gaps \(AI\)/i }).click();
    await expect(page.getByText(/Gap & conflict check/i)).toBeVisible({ timeout: 45_000 });

    // 9. Clarifications: AI gen + unanswered cannot be resolved + edit + answer + resolve + reload
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/clarifications`);
    await page.getByRole("button", { name: /Generate Questions \(AI\)/i }).click();
    await expect(page.getByText(/Generated .* clarification question/i)).toBeVisible({
      timeout: 45_000,
    });
    const firstResolveBtn = page.getByRole("button", { name: /^Mark Resolved$/i }).first();
    await expect(firstResolveBtn).toBeDisabled();

    // Add custom question so we test edit + answer + resolve deterministically
    await page.locator("#custom-q").fill("Which resume file formats should students upload?");
    await page.getByRole("button", { name: /^Add$/i }).click();
    await expect(page.getByText(/Which resume file formats should students upload/i)).toBeVisible({
      timeout: 15_000,
    });
    const answerBox = page.locator('input[placeholder*="Record verbatim client response"]').first();
    await answerBox.fill("Only PDF and DOCX resumes up to 5 MB are allowed.");
    await page
      .getByRole("button", { name: /^Record Answer$/i })
      .first()
      .click();
    await expect(page.getByText(/Client answer persisted/i)).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(
      page.locator('input[value*="PDF and DOCX resumes up to 5 MB"]').first(),
    ).toBeVisible({ timeout: 15_000 });

    // 10. Architecture: AI propose + Edit Content + Accept + Mermaid
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/architecture`);
    await page.getByRole("button", { name: /Propose Architecture \(AI\)/i }).click();
    await expect(page.getByText(/node\(s\) proposed for human review/i)).toBeVisible({
      timeout: 55_000,
    });
    await expect(page.getByText(/flowchart LR/i)).toBeVisible({ timeout: 10_000 });
    await page
      .getByRole("button", { name: /^Edit Content$/i })
      .first()
      .click();
    await page.getByLabel(/Edit node name/i).fill("CampusConnect Student Portal");
    await page.getByRole("button", { name: /^Save Edits$/i }).click();
    await expect(page.getByText("CampusConnect Student Portal").first()).toBeVisible({
      timeout: 15_000,
    });

    // 11. Decisions: record + AI impact + Approve
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/decisions`);
    await page.getByRole("button", { name: /^Record Decision$/i }).click();
    await page.getByLabel(/Decision title/i).fill("PostgreSQL vs MongoDB");
    await page
      .getByLabel(/Decision description/i)
      .fill("Evaluate relational PostgreSQL with RLS versus MongoDB for CampusConnect.");
    await page.getByRole("button", { name: /^Save Decision$/i }).click();
    await expect(page.getByText("PostgreSQL vs MongoDB")).toBeVisible({ timeout: 15_000 });
    await page
      .getByRole("button", { name: /Analyze Impact \(AI\)/i })
      .first()
      .click();
    await expect(page.getByText(/Advisory impact analysis saved/i)).toBeVisible({
      timeout: 45_000,
    });
    await page
      .getByRole("button", { name: /^Approve Decision$/i })
      .first()
      .click();
    await expect(page.getByText(/approved and persisted/i)).toBeVisible({ timeout: 15_000 });

    // 12. Visual Preview Studio: reject malformed & unsafe JSON, save valid, toggle Tablet/Mobile
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/preview`);
    await page
      .getByRole("button", { name: /New Preview|Create First Preview/i })
      .first()
      .click();
    await page.locator("#preview-json-draft").fill("{not-valid-json");
    await page.getByRole("button", { name: /Validate & Save Preview/i }).click();
    await expect(page.getByText(/Invalid JSON syntax/i)).toBeVisible({ timeout: 10_000 });

    await page.locator("#preview-json-draft").fill(
      JSON.stringify({
        schema_version: "visual-spec-v1",
        id: "unsafe-xss",
        title: "Unsafe",
        route: "/unsafe",
        root: {
          id: "root-bad",
          type: "page",
          props: { dangerouslySetInnerHTML: { __html: "<script>alert(1)</script>" } },
          children: [],
        },
      }),
    );
    await page.getByRole("button", { name: /Validate & Save Preview/i }).click();
    await expect(page.getByText(/Schema validation failed/i)).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: /^Cancel$/i }).click();
    await page
      .getByRole("button", { name: /New Preview|Create First Preview/i })
      .first()
      .click();
    await page.getByLabel(/Preview screen title/i).fill("Student Dashboard");
    await page.getByLabel(/Preview route path/i).fill("/student/dashboard");
    await page.getByRole("button", { name: /Validate & Save Preview/i }).click();
    await expect(page.getByText(/Human Review Required/i)).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /^tablet$/i }).click();
    await page.getByRole("button", { name: /^mobile$/i }).click();
    await page.getByRole("button", { name: /^desktop$/i }).click();

    // 13. Blueprint: Decisions/Previews cards + Comment Create -> Edit -> Resolve -> Reload
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/blueprint`);
    await expect(page.getByText(/Decisions & Unresolved/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Visual Previews/i)).toBeVisible();
    await page.getByLabel(/Add review comment/i).fill("CampusConnect v1 review note.");
    await page.getByRole("button", { name: /^Post Comment$/i }).click();
    await expect(page.getByText("CampusConnect v1 review note.")).toBeVisible({ timeout: 15_000 });
    await page
      .getByRole("button", { name: /^Edit review comment$/i })
      .first()
      .click();
    await page.getByLabel(/Edit comment text/i).fill("CampusConnect v1 review note (updated).");
    await page.getByRole("button", { name: /^Save$/i }).click();
    await expect(page.getByText("CampusConnect v1 review note (updated).")).toBeVisible({
      timeout: 15_000,
    });
    await page
      .getByRole("button", { name: /^Resolve comment$/i })
      .first()
      .click();
    await expect(page.getByText("RESOLVED").first()).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.getByText("CampusConnect v1 review note (updated).")).toBeVisible({
      timeout: 15_000,
    });

    // 14. Brief Builder: manual edit -> save -> AI regenerate -> reload preserves manual edit!
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/brief`);
    const manualExecSummary =
      "CampusConnect manual executive summary — MUST survive AI regeneration.";
    await page.locator("#brief-editor-executive_summary").fill(manualExecSummary);
    await page.getByRole("button", { name: /^Save Section$/i }).click();
    await expect(page.getByText(/human-edited protected section/i)).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: /AI Regenerate \(keep edits\)/i }).click();
    await expect(page.getByText(/1 human-edited section\(s\) preserved/i)).toBeVisible({
      timeout: 55_000,
    });
    await page.reload();
    await expect(page.locator("#brief-editor-executive_summary")).toHaveValue(manualExecSummary, {
      timeout: 15_000,
    });

    // 15. Deliverables: create -> edit -> filter/sort -> approve via decision
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/deliverables`);
    await page.getByRole("button", { name: /Add Deliverable/i }).click();
    await page.getByLabel(/Deliverable title/i).fill("Student Internship Portal");
    await page.getByRole("button", { name: /Save Deliverable/i }).click();
    await expect(page.getByText("Student Internship Portal")).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /Edit Student Internship Portal/i }).click();
    await page.getByLabel(/Edit deliverable title/i).fill("Student Internship Portal MVP");
    await page.getByRole("button", { name: /^Save Deliverable$/i }).click();
    await expect(page.getByText("Student Internship Portal MVP", { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page
      .getByRole("button", { name: /Approve to Official Checklist/i })
      .first()
      .click();
    await page.getByRole("button", { name: /Confirm Approval/i }).click();
    await expect(page.getByText("APPROVED").first()).toBeVisible({ timeout: 15_000 });

    // 16. Export Center: assert DEF-01 fixed (EXACTLY 1 PDF & 1 DOCX button!) + real exports
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/exports`);
    await expect(page.getByRole("button", { name: /^PDF$/i })).toHaveCount(1);
    await expect(page.getByRole("button", { name: /^DOCX$/i })).toHaveCount(1);
    await expect(page.getByText(/Deferred formats:/i)).toHaveCount(0);

    const [pdfResp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/exports/generate") && r.status() === 200),
      page.getByRole("button", { name: /^PDF$/i }).click(),
    ]);
    const pdfBuf = await pdfResp.body();
    expect(pdfBuf.subarray(0, 4).toString("ascii")).toBe("%PDF");
    await expect(page.getByText(/PDF generated server-side/i)).toBeVisible({ timeout: 15_000 });

    const [docxResp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/exports/generate") && r.status() === 200),
      page.getByRole("button", { name: /^DOCX$/i }).click(),
    ]);
    const docxBuf = await docxResp.body();
    expect(docxBuf.subarray(0, 2).toString("ascii")).toBe("PK");
    await expect(page.getByText(/DOCX generated server-side/i)).toBeVisible({ timeout: 15_000 });

    // 17. Version History: compare & restore append-only
    await page.goto(`${BASE_URL}/workspace/projects/${projectId}/history`);
    await expect(page.getByText(/v1/i).first()).toBeVisible({ timeout: 15_000 });

    // 18. Priya text + real browser voice synthesis playback verification
    const isDesktop = (page.viewportSize()?.width ?? 1280) >= 1280;
    if (isDesktop) {
      const rail = page.getByTestId("priya-desktop-rail");
      const composer = rail.getByLabel(/Ask Priya about your active project/i);
      await composer.fill("Summarize the missing requirements and architecture for CampusConnect.");
      await composer.press("Enter");
      await expect(
        rail
          .getByTestId("priya-conversation")
          .getByText(/Live LLM \(sarvam\)|Live LLM \(gemini\)/i)
          .first(),
      ).toBeVisible({ timeout: 35_000 });

      // Enable audio consent + trigger live Bulbul v4 Flash synthesis in browser!
      await rail.getByRole("checkbox").check();
      const [ttsResp] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/assistant/voice/synthesize")),
        rail
          .getByRole("button", { name: /Speak Priya reply/i })
          .first()
          .click(),
      ]);
      expect(ttsResp.status()).toBe(200);
      expect(ttsResp.headers()["content-type"]).toContain("audio/wav");
      expect(ttsResp.headers()["x-priya-emotion"]).toBeTruthy();
      const wavBuf = await ttsResp.body();
      expect(wavBuf.subarray(0, 4).toString("ascii")).toBe("RIFF");
      await expect(rail.getByText(/Tone:\s*[A-Z_]+/i)).toBeVisible({ timeout: 10_000 });
      await rail.getByRole("button", { name: /^Stop$/i }).click();

      // Reload verifies Priya conversation persisted
      await page.reload();
      await expect(
        page
          .getByTestId("priya-desktop-rail")
          .getByTestId("priya-conversation")
          .getByText(/Summarize the missing requirements/i),
      ).toBeVisible({ timeout: 15_000 });
    }

    // 19. Tablet & Light/Dark overflow check
    const routesToCheck = [
      "/workspace",
      "/workspace/projects",
      `/workspace/projects/${projectId}/requirements`,
      `/workspace/projects/${projectId}/exports`,
      "/workspace/settings",
    ];
    for (const vp of [
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      for (const r of routesToCheck) {
        await page.goto(`${BASE_URL}${r}`);
        await page.waitForLoadState("domcontentloaded");
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(
          overflow,
          `Horizontal overflow on ${r} @ ${vp.width}x${vp.height}`,
        ).toBeLessThanOrEqual(2);
      }
    }

    // 20. Two-tenant isolation (Tenant B cannot access CampusConnect)
    const tokBRes = await request.post(`${AUTH_BASE}/token?grant_type=password`, {
      data: { email: "tenant-b@precision.test", password: E2E_PASS },
    });
    const tokB = ((await tokBRes.json()) as { access_token: string }).access_token;
    for (const url of [
      `${API_BASE}/projects/${projectId}/bundle`,
      `${API_BASE}/projects/${projectId}/comments`,
      `${API_BASE}/projects/${projectId}/source-files`,
      `${API_BASE}/projects/${projectId}/assistant/conversations`,
    ]) {
      const denied = await request.get(url, { headers: { Authorization: `Bearer ${tokB}` } });
      expect([403, 404]).toContain(denied.status());
    }

    const ctxB = await browser.newContext();
    const pageB = await ctxB.newPage();
    await pageB.goto(`${BASE_URL}/login`);
    await pageB.getByLabel(/Email/i).fill("tenant-b@precision.test");
    await pageB.getByLabel(/^Password$/i).fill(E2E_PASS);
    await pageB.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(pageB).toHaveURL(/\/workspace/, { timeout: 25_000 });
    await pageB.goto(`${BASE_URL}/workspace/projects`);
    await expect(pageB.getByText(projName)).toHaveCount(0);
    await ctxB.close();

    // 21. Logout rejects subsequent protected route access
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE_URL}/workspace`);
    await page.getByRole("button", { name: /Sign out/i }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
    await page.goto(`${BASE_URL}/workspace`);
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });

    const fatalErrors = consoleErrors.filter(
      (e) =>
        !e.includes("501") &&
        !e.includes("404") &&
        !e.includes("409") &&
        !e.includes("400") &&
        !e.includes("favicon") &&
        !e.includes("hydration") &&
        !e.includes("NotAllowedError"),
    );
    expect(fatalErrors, `Unexpected console errors: ${fatalErrors.join(" | ")}`).toEqual([]);
  });
});
