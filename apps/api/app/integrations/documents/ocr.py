"""Local Tesseract OCR adapter (zero paid cloud dependency, honest confidence handling).

Never classifies OCR text as CONFIRMED evidence automatically: every OCR output carries
an explicit confidence score and marks `NEEDS_REVIEW` when mean word confidence < 75%.
"""

from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path

from app.core.config import Settings
from app.integrations.ports import (
    DocumentExtractionResult,
    OcrEnginePort,
    UnconfiguredOcrEngine,
)

_MIN_AUTO_QUALITY_CONFIDENCE = 75.0


class LocalTesseractOcrEngine:
    """Runs local Tesseract CLI safely via argument list (never shell=True)."""

    def __init__(self, *, command_path: str, timeout_seconds: float = 30.0) -> None:
        self._cmd = command_path
        self._timeout = timeout_seconds

    @property
    def is_configured(self) -> bool:
        return bool(self._cmd and Path(self._cmd).is_file())

    def extract_sync(self, *, content: bytes, mime_type: str) -> DocumentExtractionResult:
        if not self.is_configured:
            return DocumentExtractionResult(
                extracted_text="",
                extractor_provider="tesseract_missing",
                status="NEEDS_REVIEW",
                confidence_note="Configured OCR binary was not found on disk.",
            )
        suffix = ".png"
        if "jpeg" in mime_type:
            suffix = ".jpg"
        elif "webp" in mime_type:
            suffix = ".webp"
        elif "pdf" in mime_type:
            suffix = ".pdf"

        with tempfile.TemporaryDirectory() as tmp:
            inp = Path(tmp) / f"input{suffix}"
            inp.write_bytes(content)
            try:
                proc = subprocess.run(  # noqa: S603
                    [self._cmd, str(inp), "stdout", "--psm", "3", "tsv"],
                    capture_output=True,
                    text=True,
                    timeout=self._timeout,
                    check=False,
                )
            except (subprocess.TimeoutExpired, OSError) as exc:
                return DocumentExtractionResult(
                    extracted_text="",
                    extractor_provider="local_tesseract",
                    status="FAILED",
                    error_message=f"Tesseract execution failed: {type(exc).__name__}",
                )

            if proc.returncode != 0:
                return DocumentExtractionResult(
                    extracted_text="",
                    extractor_provider="local_tesseract",
                    status="FAILED",
                    error_message=f"Tesseract exited with code {proc.returncode}.",
                )

            words: list[str] = []
            confs: list[float] = []
            lines = proc.stdout.splitlines()
            for row in lines[1:]:
                cols = row.split("\t")
                if len(cols) >= 12:
                    txt = cols[11].strip()
                    if not txt:
                        continue
                    try:
                        cf = float(cols[10])
                    except ValueError:
                        cf = -1.0
                    words.append(txt)
                    if cf >= 0.0:
                        confs.append(cf)

            extracted = " ".join(words).strip()
            mean_conf = (sum(confs) / len(confs)) if confs else 0.0
            status = (
                "COMPLETED"
                if extracted and mean_conf >= _MIN_AUTO_QUALITY_CONFIDENCE
                else "NEEDS_REVIEW"
            )
            return DocumentExtractionResult(
                extracted_text=extracted,
                extractor_provider="local_tesseract",
                status=status,
                pages=[
                    {
                        "page": 1,
                        "char_count": len(extracted),
                        "word_count": len(words),
                        "mean_confidence": round(mean_conf, 1),
                    }
                ],
                confidence_note=(
                    f"Local Tesseract OCR mean confidence: {mean_conf:.1f}% "
                    f"({len(words)} words). Review OCR output before confirming requirements."
                ),
            )

    async def extract_from_image_bytes(
        self, *, content: bytes, mime_type: str
    ) -> DocumentExtractionResult:
        import asyncio

        return await asyncio.to_thread(self.extract_sync, content=content, mime_type=mime_type)


def build_ocr_engine(settings: Settings) -> OcrEnginePort:
    """Resolve local Tesseract OCR when explicitly enabled and installed on disk."""
    if not settings.ocr_enabled:
        return UnconfiguredOcrEngine()
    candidate = settings.ocr_tesseract_cmd or shutil.which("tesseract")
    if candidate and Path(candidate).is_file():
        return LocalTesseractOcrEngine(command_path=candidate)
    return UnconfiguredOcrEngine()
