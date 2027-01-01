"""Repeatable deterministic AI evaluation harness over Precision's synthetic golden dataset.

Computes:
- Exact state classification accuracy (CONFIRMED / UNCLEAR / MISSING)
- Verified UNICODE_CODEPOINT evidence span exact-match rate
- Hallucination downgrade rate (unverified CONFIRMED/UNCLEAR downgraded to MISSING)
- Zero fabricated evidence rate on MISSING items
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.domain.enums import RequirementState
from app.services.intelligence_service import validate_extracted_candidates


def evaluate_golden_dataset(path: Path) -> dict[str, float | int]:
    data = json.loads(path.read_text(encoding="utf-8"))
    total = 0
    state_ok = 0
    span_required = 0
    span_verified = 0
    missing_clean = 0
    missing_total = 0
    hallucinations_caught = 0

    for case in data["cases"]:
        accepted, notes = validate_extracted_candidates(
            source_text=case["source_text"],
            raw_items=case["model_candidates"],
        )
        hallucinations_caught += sum(1 for n in notes if "Downgraded" in n)
        for cand, span in accepted:
            total += 1
            if cand.state.value == case["expected_states"][cand.external_key]:
                state_ok += 1
            if cand.state in {RequirementState.CONFIRMED, RequirementState.UNCLEAR}:
                span_required += 1
                if span is not None:
                    span_verified += 1
            else:
                missing_total += 1
                if span is None and cand.evidence_quote is None:
                    missing_clean += 1

    return {
        "cases": len(data["cases"]),
        "total_candidates": total,
        "state_accuracy": round(state_ok / max(1, total), 4),
        "evidence_exact_match_rate": round(span_verified / max(1, span_required), 4),
        "missing_zero_fabrication_rate": round(missing_clean / max(1, missing_total), 4),
        "hallucinations_downgraded": hallucinations_caught,
    }


if __name__ == "__main__":
    dataset_path = Path(__file__).resolve().parents[1] / "tests" / "eval" / "golden_dataset.json"
    report = evaluate_golden_dataset(dataset_path)
    print(json.dumps(report, indent=2))
    if (
        report["state_accuracy"] < 1.0
        or report["evidence_exact_match_rate"] < 1.0
        or report["missing_zero_fabrication_rate"] < 1.0
    ):
        raise SystemExit(1)
