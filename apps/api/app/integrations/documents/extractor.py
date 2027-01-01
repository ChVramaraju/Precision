"""Document text extraction (TXT/MD, PDF via pypdf, DOCX via python-docx) with provenance."""

from __future__ import annotations

import io
from typing import Any

from docx import Document
from pypdf import PdfReader

from app.integrations.ports import DocumentExtractionResult, OcrEnginePort


def extract_document_bytes(
    *,
    content: bytes,
    content_type: str,
    ocr_engine: OcrEnginePort | None = None,
) -> DocumentExtractionResult:
    """Extract text and page/section provenance without modifying original source bytes."""
    mime = content_type.split(";", 1)[0].strip().lower()

    if mime in {"text/plain", "text/markdown"}:
        try:
            text = content.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = content.decode("utf-8", errors="replace")
        return DocumentExtractionResult(
            extracted_text=text,
            extractor_provider="native_utf8_text",
            status="COMPLETED" if text.strip() else "NEEDS_REVIEW",
            pages=[{"page": 1, "char_count": len(text)}],
            confidence_note="Direct UTF-8 text decode (lossless).",
        )

    if mime == "application/pdf":
        try:
            reader = PdfReader(io.BytesIO(content))
            pages: list[dict[str, Any]] = []
            chunks: list[str] = []
            for idx, page in enumerate(reader.pages, start=1):
                ptxt = (page.extract_text() or "").strip()
                pages.append({"page": idx, "char_count": len(ptxt)})
                if ptxt:
                    chunks.append(f"[Page {idx}]\n{ptxt}")
            combined = "\n\n".join(chunks)
            if (
                not combined.strip()
                and ocr_engine is not None
                and ocr_engine.is_configured
                and hasattr(ocr_engine, "extract_sync")
            ):
                # Try OCR on embedded raster images inside scanned PDF pages (no poppler required).
                ocr_pages: list[dict[str, Any]] = []
                ocr_chunks: list[str] = []
                conf_values: list[float] = []
                for idx, page in enumerate(reader.pages, start=1):
                    page_texts: list[str] = []
                    for img_file in getattr(page, "images", []):
                        img_data = getattr(img_file, "data", b"")
                        if not img_data:
                            continue
                        img_res: DocumentExtractionResult = ocr_engine.extract_sync(
                            content=img_data, mime_type="image/png"
                        )
                        if img_res.extracted_text:
                            page_texts.append(img_res.extracted_text)
                        if img_res.pages:
                            mc = img_res.pages[0].get("mean_confidence")
                            if isinstance(mc, (int, float)):
                                conf_values.append(float(mc))
                    joined = "\n".join(page_texts).strip()
                    if joined:
                        ocr_chunks.append(f"[Page {idx} - OCR]\n{joined}")
                    ocr_pages.append({"page": idx, "char_count": len(joined), "ocr": True})
                ocr_combined = "\n\n".join(ocr_chunks).strip()
                if ocr_combined:
                    mean_c = (sum(conf_values) / len(conf_values)) if conf_values else 0.0
                    return DocumentExtractionResult(
                        extracted_text=ocr_combined,
                        extractor_provider="local_tesseract_pdf_images",
                        status="COMPLETED" if mean_c >= 75.0 else "NEEDS_REVIEW",
                        pages=ocr_pages,
                        confidence_note=(
                            f"Scanned PDF OCR via local Tesseract (mean confidence "
                            f"{mean_c:.1f}%). Verify wording before confirming requirements."
                        ),
                    )
            if not combined.strip():
                return DocumentExtractionResult(
                    extracted_text="",
                    extractor_provider="pypdf_text",
                    status="NEEDS_REVIEW",
                    pages=pages,
                    confidence_note=(
                        "PDF contains no embedded text layer (likely scanned). "
                        "OCR engine (Tesseract/cloud OCR) is required for visual text."
                    ),
                )
            return DocumentExtractionResult(
                extracted_text=combined,
                extractor_provider="pypdf_text",
                status="COMPLETED",
                pages=pages,
                confidence_note=f"Extracted embedded PDF text from {len(reader.pages)} page(s).",
            )
        except Exception as exc:
            return DocumentExtractionResult(
                extracted_text="",
                extractor_provider="pypdf_text",
                status="FAILED",
                error_message=f"PDF extraction failed: {type(exc).__name__}",
            )

    if mime == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        try:
            doc = Document(io.BytesIO(content))
            sections: list[dict[str, Any]] = []
            lines: list[str] = []
            for idx, para in enumerate(doc.paragraphs, start=1):
                txt = para.text.strip()
                if txt:
                    sections.append({"paragraph": idx, "char_count": len(txt)})
                    lines.append(txt)
            for t_idx, table in enumerate(doc.tables, start=1):
                for row in table.rows:
                    cells = [c.text.strip() for c in row.cells]
                    if any(cells):
                        line = " | ".join(cells)
                        sections.append({"table": t_idx, "char_count": len(line)})
                        lines.append(line)
            combined = "\n".join(lines)
            return DocumentExtractionResult(
                extracted_text=combined,
                extractor_provider="python_docx",
                status="COMPLETED" if combined.strip() else "NEEDS_REVIEW",
                pages=sections[:200],
                confidence_note=f"Extracted {len(lines)} non-empty paragraph/table line(s).",
            )
        except Exception as exc:
            return DocumentExtractionResult(
                extracted_text="",
                extractor_provider="python_docx",
                status="FAILED",
                error_message=f"DOCX extraction failed: {type(exc).__name__}",
            )

    if mime in {"image/png", "image/jpeg", "image/webp"}:
        if ocr_engine is None or not ocr_engine.is_configured:
            return DocumentExtractionResult(
                extracted_text="",
                extractor_provider="unconfigured_ocr",
                status="NEEDS_REVIEW",
                confidence_note=(
                    "Image uploaded safely, but OCR is not configured in this environment "
                    "(Tesseract/cloud OCR binary missing)."
                ),
            )
        if hasattr(ocr_engine, "extract_sync"):
            return ocr_engine.extract_sync(content=content, mime_type=mime)  # type: ignore[no-any-return]
        return DocumentExtractionResult(
            extracted_text="",
            extractor_provider="ocr_async_required",
            status="PENDING",
            confidence_note="OCR extraction queued for configured engine.",
        )

    return DocumentExtractionResult(
        extracted_text="",
        extractor_provider="unsupported",
        status="FAILED",
        error_message=f"Unsupported extraction MIME type: {mime}",
    )
