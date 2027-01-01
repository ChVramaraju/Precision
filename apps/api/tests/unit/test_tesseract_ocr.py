"""Tests for local Tesseract OCR adapter (PNG, blank/low-conf, and scanned PDF images)."""

from __future__ import annotations

import io
from pathlib import Path

import pytest
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from app.core.config import Settings
from app.integrations.documents.extractor import extract_document_bytes
from app.integrations.documents.ocr import build_ocr_engine

_TESS_DEFAULT = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")


def test_tesseract_unconfigured_fails_honestly() -> None:
    eng = build_ocr_engine(Settings(ocr_enabled=False))
    assert not eng.is_configured
    res = extract_document_bytes(content=b"fake", content_type="image/png", ocr_engine=eng)
    assert res.status == "NEEDS_REVIEW"
    assert res.extractor_provider == "unconfigured_ocr"


@pytest.mark.skipif(not _TESS_DEFAULT.is_file(), reason="Tesseract binary not installed.")
def test_local_tesseract_png_blank_and_scanned_pdf() -> None:
    eng = build_ocr_engine(Settings(ocr_enabled=True, ocr_tesseract_cmd=str(_TESS_DEFAULT)))
    assert eng.is_configured

    img = Image.new("RGB", (1200, 260), "white")
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype(r"C:\Windows\Fonts\arial.ttf", 34)
    except OSError:
        font = ImageFont.load_default()
    draw.text((40, 60), "Client requires SSO login and audit logs.", fill="black", font=font)
    draw.text((40, 140), "Timeline and budget are still pending.", fill="black", font=font)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    png_bytes = buf.getvalue()

    res = extract_document_bytes(content=png_bytes, content_type="image/png", ocr_engine=eng)
    assert res.status == "COMPLETED"
    assert res.extractor_provider == "local_tesseract"
    assert "sso login" in res.extracted_text.lower()
    assert res.pages[0]["mean_confidence"] >= 75.0

    # Blank image must flag NEEDS_REVIEW
    blank = Image.new("RGB", (320, 100), "white")
    bbuf = io.BytesIO()
    blank.save(bbuf, format="PNG")
    res_blank = extract_document_bytes(
        content=bbuf.getvalue(), content_type="image/png", ocr_engine=eng
    )
    assert res_blank.status == "NEEDS_REVIEW"

    # Scanned image-only PDF must extract via embedded image OCR
    pbuf = io.BytesIO()
    cv = canvas.Canvas(pbuf, pagesize=(612, 260))
    cv.drawImage(ImageReader(io.BytesIO(png_bytes)), 10, 40, width=590, height=130)
    cv.save()
    res_pdf = extract_document_bytes(
        content=pbuf.getvalue(), content_type="application/pdf", ocr_engine=eng
    )
    assert res_pdf.status in {"COMPLETED", "NEEDS_REVIEW"}
    assert res_pdf.extractor_provider == "local_tesseract_pdf_images"
    assert "audit logs" in res_pdf.extracted_text.lower()
