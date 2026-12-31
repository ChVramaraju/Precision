/**
 * Transparently labeled, deterministic client-side sample analyzer for the
 * interactive landing-page preview. No live LLM or backend API is invoked.
 *
 * Uses UNICODE_CODEPOINT offsets with an explicit JS UTF-16 conversion helper,
 * strictly enforcing Precision's 3-state vocabulary (CONFIRMED / UNCLEAR / MISSING)
 * and separating AI proposals (PROPOSED) from confirmed scope.
 */

export type SampleRequirementState = "CONFIRMED" | "UNCLEAR" | "MISSING";

export interface SampleEvidenceSpan {
  readonly exactQuote: string;
  readonly startOffset: number; // UNICODE_CODEPOINT, 0-based inclusive
  readonly endOffset: number; // UNICODE_CODEPOINT, exclusive
  readonly offsetUnit: "UNICODE_CODEPOINT";
}

export interface SampleItem {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly state: SampleRequirementState;
  readonly evidence?: SampleEvidenceSpan;
}

export interface SampleProposal {
  readonly id: string;
  readonly title: string;
  readonly rationale: string;
  readonly status: "PROPOSED";
}

export interface SampleAnalysisResult {
  readonly rawText: string;
  readonly items: readonly SampleItem[];
  readonly proposals: readonly SampleProposal[];
  readonly questions: readonly string[];
}

export const COLLEGE_SAMPLE_REQUEST =
  "I need a college management system where students can check attendance and marks, faculty can update student information, and parents can receive updates.";

/** Convert a 0-based half-open UNICODE_CODEPOINT span into JS UTF-16 slice indices. */
export function codePointRangeToUtf16(
  text: string,
  startCp: number,
  endCp: number,
): [number, number] | null {
  if (startCp < 0 || endCp <= startCp) return null;
  let cp = 0;
  let u16 = 0;
  let startU16 = -1;
  let endU16 = -1;
  for (const ch of text) {
    if (cp === startCp) startU16 = u16;
    cp += 1;
    u16 += ch.length;
    if (cp === endCp) {
      endU16 = u16;
      break;
    }
  }
  if (startU16 < 0 || endU16 < 0) return null;
  return [startU16, endU16];
}

function findCodePointSpan(text: string, needle: string): SampleEvidenceSpan | undefined {
  const lowerText = text.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  const u16Index = lowerText.indexOf(lowerNeedle);
  if (u16Index === -1) return undefined;

  const prefixCodePoints = Array.from(text.slice(0, u16Index)).length;
  const quoteRaw = text.slice(u16Index, u16Index + needle.length);
  const quoteCodePoints = Array.from(quoteRaw).length;

  return {
    exactQuote: quoteRaw,
    startOffset: prefixCodePoints,
    endOffset: prefixCodePoints + quoteCodePoints,
    offsetUnit: "UNICODE_CODEPOINT",
  };
}

/**
 * Run a fast, honest, deterministic keyword/phrase preview over the pasted text.
 * Never fabricates client quotes: every CONFIRMED / UNCLEAR item requires an exact span match.
 */
export function analyzeSampleRequest(rawText: string): SampleAnalysisResult {
  const trimmed = rawText.trim();
  const items: SampleItem[] = [];
  const proposals: SampleProposal[] = [];
  const questions: string[] = [];

  if (!trimmed) {
    return { rawText: trimmed, items, proposals, questions };
  }

  const attendanceSpan = findCodePointSpan(trimmed, "check attendance");
  if (attendanceSpan) {
    items.push({
      id: "REQ-001",
      title: "Student attendance visibility",
      detail: "Explicitly requests that students can check their attendance.",
      state: "CONFIRMED",
      evidence: attendanceSpan,
    });
  }

  const marksSpan = findCodePointSpan(trimmed, "marks");
  if (marksSpan) {
    items.push({
      id: "REQ-002",
      title: "Student marks visibility",
      detail: "Explicitly mentions marks access for students.",
      state: "CONFIRMED",
      evidence: marksSpan,
    });
  }

  const facultySpan = findCodePointSpan(trimmed, "faculty can update student information");
  if (facultySpan) {
    items.push({
      id: "REQ-003",
      title: "Faculty edits student information",
      detail: "Does not specify which fields faculty may edit, validation rules, or audit logs.",
      state: "UNCLEAR",
      evidence: facultySpan,
    });
    questions.push(
      "Which exact student fields can faculty edit (attendance, marks, profile), and who approves changes?",
    );
  }

  const parentSpan = findCodePointSpan(trimmed, "parents can receive updates");
  if (parentSpan) {
    items.push({
      id: "REQ-004",
      title: "Parent update delivery",
      detail: "Channel (email, SMS, WhatsApp, or portal), triggers, and frequency are not defined.",
      state: "UNCLEAR",
      evidence: parentSpan,
    });
    questions.push(
      "Should parent updates arrive via email, SMS, WhatsApp, or a dedicated login portal?",
    );
    proposals.push({
      id: "PROP-001",
      title: "Separate Parent Portal",
      rationale:
        "Optional recommendation — requires explicit approval before entering confirmed scope.",
      status: "PROPOSED",
    });
  }

  // Fallback for arbitrary user-typed project ideas
  if (items.length === 0) {
    const firstSentenceEnd = trimmed.search(/[.!?]|$/);
    const snippet = trimmed
      .slice(0, Math.min(trimmed.length, Math.max(24, firstSentenceEnd)))
      .trim();
    const span = findCodePointSpan(trimmed, snippet);
    if (span) {
      items.push({
        id: "REQ-001",
        title: "Stated primary request",
        detail:
          "Captured verbatim from your pasted text — requires structured backend extraction for deeper breakdown.",
        state: "UNCLEAR",
        evidence: span,
      });
    }
    questions.push("Who are the exact user roles, and what permissions separate each role?");
  }

  // Always highlight genuinely absent foundation decisions as MISSING (no source quote)
  items.push({
    id: "MISS-001",
    title: "Authentication & role permissions",
    detail:
      "Absent from source request. Login method, SSO, and access boundaries must be clarified.",
    state: "MISSING",
  });
  questions.push("How will users authenticate (email/password, institutional SSO, or OTP)?");

  if (!/deadline|timeline|launch|date|week|month/i.test(trimmed)) {
    items.push({
      id: "MISS-002",
      title: "Timeline & delivery milestones",
      detail: "No target launch date, phased milestones, or acceptance criteria provided.",
      state: "MISSING",
    });
  }

  if (proposals.length === 0) {
    proposals.push({
      id: "PROP-001",
      title: "Role-Based Access Shell",
      rationale:
        "Suggested starting module to isolate views by user role — awaiting human approval.",
      status: "PROPOSED",
    });
  }
  proposals.push({
    id: "PROP-002",
    title: "Administrative Oversight Dashboard",
    rationale:
      "Optional recommendation — never treated as committed scope without explicit approval.",
    status: "PROPOSED",
  });

  return { rawText: trimmed, items, proposals, questions };
}
