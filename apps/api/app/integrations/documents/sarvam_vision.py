"""Sarvam Document AI (Vision) async adapter (`POST /doc-ai/v1/job/parse`).

Strictly gated on `SARVAM_VISION_ENABLED=true` + `SARVAM_API_KEY` + explicit caller
cloud-OCR opt-in. Local Tesseract 5.4.0 remains the privacy-first default for OCR.
"""

from __future__ import annotations

import asyncio
import time

import httpx

from app.core.config import Settings
from app.integrations.ai.telemetry import UsageEvent, global_provider_telemetry
from app.integrations.ports import DocumentExtractionResult
from app.observability.logging import request_id_ctx

_DOC_AI_BASE = "https://api.sarvam.ai/doc-ai/v1"


class SarvamVisionDocumentAdapter:
    """Submits scanned PDF/image jobs to Sarvam Document AI v1 and polls safely."""

    def __init__(
        self,
        *,
        api_key: str,
        timeout_seconds: float = 60.0,
        poll_interval_seconds: float = 1.5,
        max_polls: int = 20,
    ) -> None:
        self._api_key = api_key
        self._timeout = timeout_seconds
        self._poll_interval = poll_interval_seconds
        self._max_polls = max_polls

    @property
    def is_configured(self) -> bool:
        return bool(self._api_key)

    def _headers(self) -> dict[str, str]:
        return {"api-subscription-key": self._api_key}

    async def parse_document(
        self, *, content: bytes, filename: str, content_type: str, language_code: str = "en-IN"
    ) -> DocumentExtractionResult:
        t0 = time.monotonic()
        async with httpx.AsyncClient(timeout=self._timeout) as client:
            submit = await client.post(
                f"{_DOC_AI_BASE}/job/parse",
                headers=self._headers(),
                files={"file": (filename, content, content_type)},
                data={"language_code": language_code, "output_format": "md"},
            )
            if submit.status_code >= 400:
                return DocumentExtractionResult(
                    extracted_text="",
                    extractor_provider="sarvam_doc_ai",
                    status="FAILED",
                    error_message=f"Sarvam Document AI submit failed (HTTP {submit.status_code}).",
                )
            job_id = str(submit.json().get("job_id", "")).strip()
            if not job_id:
                return DocumentExtractionResult(
                    extracted_text="",
                    extractor_provider="sarvam_doc_ai",
                    status="FAILED",
                    error_message="Sarvam Document AI did not return a job_id.",
                )

            status_val = "PENDING"
            for _ in range(self._max_polls):
                await asyncio.sleep(self._poll_interval)
                st = await client.get(
                    f"{_DOC_AI_BASE}/job/{job_id}/status", headers=self._headers()
                )
                if st.status_code >= 400:
                    continue
                status_val = str(st.json().get("status", "")).upper()
                if status_val in {"COMPLETED", "SUCCEEDED", "FAILED"}:
                    break

            if status_val not in {"COMPLETED", "SUCCEEDED"}:
                return DocumentExtractionResult(
                    extracted_text="",
                    extractor_provider="sarvam_doc_ai",
                    status="NEEDS_REVIEW",
                    confidence_note=f"Sarvam Document AI job {job_id} ended in state {status_val}.",
                )

            res = await client.get(f"{_DOC_AI_BASE}/job/{job_id}/results", headers=self._headers())
            latency_ms = int((time.monotonic() - t0) * 1000)
            if res.status_code >= 400:
                return DocumentExtractionResult(
                    extracted_text="",
                    extractor_provider="sarvam_doc_ai",
                    status="FAILED",
                    error_message=f"Sarvam Document AI results fetch failed ({res.status_code}).",
                )
            body = res.json()
            md = str(body.get("markdown", body.get("text", ""))).strip()
            pages_out: list[dict[str, object]] = (
                body.get("pages", []) if isinstance(body.get("pages"), list) else []
            )
            if not md and isinstance(body.get("documents"), list):
                text_chunks: list[str] = []
                pages_out = []
                for doc in body["documents"]:
                    if not isinstance(doc, dict):
                        continue
                    for page in doc.get("pages", []) if isinstance(doc.get("pages"), list) else []:
                        if not isinstance(page, dict):
                            continue
                        raw_blocks = page.get("blocks")
                        blocks = (
                            sorted(
                                (b for b in raw_blocks if isinstance(b, dict)),
                                key=lambda b: int(b.get("reading_order", 0)),
                            )
                            if isinstance(raw_blocks, list)
                            else []
                        )
                        page_text = "\n".join(
                            str(b.get("text", "")).strip()
                            for b in blocks
                            if str(b.get("text", "")).strip()
                        )
                        if page_text:
                            text_chunks.append(page_text)
                        pages_out.append(
                            {
                                "page_num": page.get("page_num"),
                                "block_count": len(blocks),
                                "text": page_text,
                            }
                        )
                md = "\n\n".join(text_chunks).strip()
            global_provider_telemetry.record(
                UsageEvent(
                    provider="sarvam",
                    model="doc-ai-v1",
                    operation="doc_vision_ocr",
                    request_id=request_id_ctx.get(),
                    latency_ms=latency_ms,
                    success=bool(md),
                )
            )
            return DocumentExtractionResult(
                extracted_text=md,
                extractor_provider="sarvam_doc_ai",
                status="NEEDS_REVIEW",
                pages=pages_out,
                confidence_note=(
                    "Extracted via Sarvam Document AI (cloud). Verify wording before confirming "
                    "requirements."
                ),
            )


def build_sarvam_vision_adapter(settings: Settings) -> SarvamVisionDocumentAdapter | None:
    if settings.sarvam_vision_enabled and settings.sarvam_api_key:
        raw = settings.sarvam_api_key.get_secret_value().strip()
        if raw:
            return SarvamVisionDocumentAdapter(api_key=raw)
    return None
