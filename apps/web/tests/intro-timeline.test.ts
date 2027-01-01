import { describe, expect, it } from "vitest";
import { buildFilamentCurves, buildParticleFormations } from "@/features/intro/formations";
import {
  analyzeSampleRequest,
  codePointRangeToUtf16,
  COLLEGE_SAMPLE_REQUEST,
} from "@/features/intro/sample-analyzer";
import { INTRO_SCENES, INTRO_TOTAL_DURATION, sampleTimeline } from "@/features/intro/timeline";

describe("Precision cinematic intro timeline & formations", () => {
  it("spans all 5 continuous scenes with no gaps or overlaps in scene index", () => {
    expect(INTRO_SCENES).toHaveLength(5);
    expect(INTRO_SCENES[0]?.start).toBe(0);
    expect(INTRO_SCENES[4]?.end).toBe(INTRO_TOTAL_DURATION);

    for (let t = 0; t <= INTRO_TOTAL_DURATION; t += 0.25) {
      const s = sampleTimeline(t);
      expect(s.normalized).toBeGreaterThanOrEqual(0);
      expect(s.normalized).toBeLessThanOrEqual(1);
      expect(s.m01).toBeGreaterThanOrEqual(0);
      expect(s.m01).toBeLessThanOrEqual(1);
      expect(s.m12).toBeGreaterThanOrEqual(0);
      expect(s.m12).toBeLessThanOrEqual(1);
      expect(s.m23).toBeGreaterThanOrEqual(0);
      expect(s.m23).toBeLessThanOrEqual(1);
      expect(s.m34).toBeGreaterThanOrEqual(0);
      expect(s.m34).toBeLessThanOrEqual(1);
      expect(s.activeScene).toBeGreaterThanOrEqual(1);
      expect(s.activeScene).toBeLessThanOrEqual(5);
    }
  });

  it("clamps invalid/negative/overflow times deterministically", () => {
    expect(sampleTimeline(-10).time).toBe(0);
    expect(sampleTimeline(Number.NaN).time).toBe(0);
    expect(sampleTimeline(999).complete).toBe(true);
    expect(sampleTimeline(999).appReveal).toBe(1);
    expect(sampleTimeline(999).m45).toBe(1);
  });

  it("never overlaps Scene 05 Part A brand/portal reveal with Part B landing reveal", () => {
    for (let t = 25.0; t <= INTRO_TOTAL_DURATION; t += 0.05) {
      const s = sampleTimeline(t);
      if (s.appReveal > 0) {
        expect(s.scene5Brand).toBe(0);
        expect(s.scene5Portal).toBe(0);
        expect(s.scene5Beam).toBe(0);
      }
      if (s.scene5Brand > 0 || s.scene5Portal > 0 || s.scene5Beam > 0) {
        expect(s.appReveal).toBe(0);
      }
    }
  });

  it("generates finite 3D coordinates, full-world motion deltas, and colors for all formations", () => {
    const data = buildParticleFormations(1500);
    expect(data.count).toBe(1500);
    for (const arr of [
      data.pos0,
      data.pos1,
      data.pos2,
      data.pos3,
      data.pos4,
      data.pos5,
      data.col0,
      data.col4,
      data.meta,
    ]) {
      expect(arr.length).toBe(1500 * 3);
      for (let i = 0; i < arr.length; i++) {
        expect(Number.isFinite(arr[i])).toBe(true);
      }
    }

    // Verify the ENTIRE universe genuinely transforms (not a frozen wallpaper!)
    let moved01 = 0;
    let moved12 = 0;
    let moved23 = 0;
    let moved34 = 0;
    for (let i = 0; i < 1500; i++) {
      const o = i * 3;
      if (Math.hypot(data.pos1[o]! - data.pos0[o]!, data.pos1[o + 1]! - data.pos0[o + 1]!) > 0.8)
        moved01 += 1;
      if (Math.hypot(data.pos2[o]! - data.pos1[o]!, data.pos2[o + 1]! - data.pos1[o + 1]!) > 0.8)
        moved12 += 1;
      if (Math.hypot(data.pos3[o]! - data.pos2[o]!, data.pos3[o + 1]! - data.pos2[o + 1]!) > 0.8)
        moved23 += 1;
      if (Math.hypot(data.pos4[o]! - data.pos3[o]!, data.pos4[o + 1]! - data.pos3[o + 1]!) > 0.8)
        moved34 += 1;
    }
    expect(moved01 / 1500).toBeGreaterThan(0.8);
    expect(moved12 / 1500).toBeGreaterThan(0.8);
    expect(moved23 / 1500).toBeGreaterThan(0.8);
    expect(moved34 / 1500).toBeGreaterThan(0.8);
  });

  it("generates valid filament curves across scenes", () => {
    const curves = buildFilamentCurves();
    expect(curves.length).toBeGreaterThanOrEqual(12);
    const groups = new Set(curves.map((c) => c.group));
    expect(groups.has("terrain0")).toBe(true);
    expect(groups.has("threads1")).toBe(true);
    expect(groups.has("stream3")).toBe(true);
    expect(groups.has("engine3")).toBe(true);
    expect(groups.has("grid4")).toBe(true);
    expect(groups.has("orbit5")).toBe(true);
  });

  it("converts UNICODE_CODEPOINT spans accurately around astral-plane emojis", () => {
    const text = "🚀 Launch: students can check attendance today.";
    const res = analyzeSampleRequest(text);
    const req = res.items.find((i) => i.id === "REQ-001");
    expect(req?.evidence?.offsetUnit).toBe("UNICODE_CODEPOINT");
    const range = codePointRangeToUtf16(text, req!.evidence!.startOffset, req!.evidence!.endOffset);
    expect(range).not.toBeNull();
    expect(text.slice(range![0], range![1])).toBe("check attendance");
  });

  it("separates CONFIRMED/UNCLEAR/MISSING from PROPOSED on the college request", () => {
    const res = analyzeSampleRequest(COLLEGE_SAMPLE_REQUEST);
    const states = new Set(res.items.map((i) => i.state));
    expect(states).toEqual(new Set(["CONFIRMED", "UNCLEAR", "MISSING"]));
    expect(res.proposals.every((p) => p.status === "PROPOSED")).toBe(true);
    expect(res.items.filter((i) => i.state === "MISSING").every((i) => !i.evidence)).toBe(true);
    expect(
      res.items
        .filter((i) => i.state === "CONFIRMED" || i.state === "UNCLEAR")
        .every((i) => Boolean(i.evidence)),
    ).toBe(true);
  });
});
