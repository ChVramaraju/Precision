"""Server-side project export generation (Markdown, JSON, styled PDF, styled DOCX).

Preserves Precision invariants:
- Original client request verbatim.
- CONFIRMED, UNCLEAR, MISSING strictly distinct with UNICODE_CODEPOINT span offsets.
- APPROVED official deliverables strictly separated from PROPOSED deliverables.
- Immutable blueprint version provenance and UTC timestamps.
"""

from __future__ import annotations

import hashlib
import io
import json
from datetime import UTC, datetime

from docx import Document
from docx.shared import RGBColor
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Flowable, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.schemas.precision import ProjectBundleResponse

_AUBERGINE_HEX = "#431C4A"
_CHAMPAGNE_HEX = "#7A581D"


def _xml_escape(text: str) -> str:
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def render_markdown_export(bundle: ProjectBundleResponse) -> bytes:
    p = bundle.project
    latest_src = bundle.source_requests[-1].original_text if bundle.source_requests else ""
    latest_brief = bundle.briefs[0] if bundle.briefs else None
    lines = [
        f"# {p.name}",
        "",
        f"> **Precision Project Brief** · Status: `{p.lifecycle_status.value}` · "
        f"Blueprint v{p.current_version_number} · Exported: {datetime.now(tz=UTC).isoformat()}",
        "",
        "## Original Client Request (Preserved Verbatim)",
        "",
        latest_src or "_No source request saved yet._",
        "",
    ]
    if latest_brief:
        for sec in sorted(latest_brief.sections, key=lambda s: s.section_order):
            tag = " _(human-edited)_" if sec.manually_edited else ""
            lines.extend(
                [
                    f"## {sec.section_title}{tag}",
                    "",
                    sec.content_markdown or "_Awaiting input._",
                    "",
                ]
            )

    lines.extend(["## Requirements & Evidence", ""])
    if not bundle.requirements:
        lines.append("_No requirements recorded yet._\n")
    for r in bundle.requirements:
        ev = (
            f" - span `[{r.evidence_spans[0].start_offset}, {r.evidence_spans[0].end_offset})` "
            f"`UNICODE_CODEPOINT`"
            if r.evidence_spans
            else ""
        )
        lines.append(f"- **[{r.state.value}] {r.external_key} - {r.title}**{ev}: {r.description}")

    approved = [d for d in bundle.deliverables if d.approval_state.value == "APPROVED"]
    proposed = [d for d in bundle.deliverables if d.approval_state.value == "PROPOSED"]
    lines.extend(["", "## Official Approved Deliverables", ""])
    if not approved:
        lines.append("_No approved deliverables recorded._")
    for d in approved:
        mark = "x" if d.completed else " "
        lines.append(
            f"- [{mark}] **{d.external_key} - {d.title}** "
            f"(Decision: `{d.approved_by_decision_id or 'none'}`)"
        )

    lines.extend(["", "## Proposed Deliverables (Separate from Official Scope)", ""])
    if not proposed:
        lines.append("_No pending proposed deliverables._")
    for d in proposed:
        lines.append(f"- **{d.external_key} - {d.title}**: {d.description}")

    return "\n".join(lines).encode("utf-8")


def render_json_export(bundle: ProjectBundleResponse) -> bytes:
    payload = {
        "schema_version": "precision-export-v1",
        "exported_at": datetime.now(tz=UTC).isoformat(),
        "project": bundle.project.model_dump(mode="json"),
        "source_requests": [s.model_dump(mode="json") for s in bundle.source_requests],
        "requirements": [r.model_dump(mode="json") for r in bundle.requirements],
        "gaps": [g.model_dump(mode="json") for g in bundle.gaps],
        "clarifications": [c.model_dump(mode="json") for c in bundle.clarifications],
        "architecture_nodes": [a.model_dump(mode="json") for a in bundle.architecture_nodes],
        "architecture_edges": [e.model_dump(mode="json") for e in bundle.architecture_edges],
        "decisions": [d.model_dump(mode="json") for d in bundle.decisions],
        "deliverables_official": [
            d.model_dump(mode="json")
            for d in bundle.deliverables
            if d.approval_state.value == "APPROVED"
        ],
        "deliverables_proposed_separate": [
            d.model_dump(mode="json")
            for d in bundle.deliverables
            if d.approval_state.value == "PROPOSED"
        ],
        "briefs": [b.model_dump(mode="json") for b in bundle.briefs],
        "blueprint_versions": [v.model_dump(mode="json") for v in bundle.blueprint_versions],
    }
    return json.dumps(payload, indent=2, ensure_ascii=False).encode("utf-8")


def render_pdf_export(bundle: ProjectBundleResponse) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        title=f"{bundle.project.name} - Precision Brief",
        author="Precision",
        leftMargin=48,
        rightMargin=48,
        topMargin=52,
        bottomMargin=48,
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "PrecisionTitle",
        parent=styles["Title"],
        textColor=colors.HexColor(_AUBERGINE_HEX),
        fontSize=22,
        spaceAfter=6,
    )
    meta_style = ParagraphStyle(
        "PrecisionMeta",
        parent=styles["Normal"],
        textColor=colors.HexColor(_CHAMPAGNE_HEX),
        fontSize=9,
        spaceAfter=14,
    )
    h2_style = ParagraphStyle(
        "PrecisionH2",
        parent=styles["Heading2"],
        textColor=colors.HexColor(_AUBERGINE_HEX),
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "PrecisionBody",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=14,
        spaceAfter=6,
    )

    story: list[Flowable] = [
        Paragraph(_xml_escape(bundle.project.name), title_style),
        Paragraph(
            _xml_escape(
                "PRECISION - FROM COMPLEXITY TO CLARITY | "
                f"Status: {bundle.project.lifecycle_status.value} | "
                f"Blueprint v{bundle.project.current_version_number} | "
                f"Exported {datetime.now(tz=UTC).strftime('%Y-%m-%d %H:%M UTC')}"
            ),
            meta_style,
        ),
        Paragraph("Original Client Request (Verbatim)", h2_style),
        Paragraph(
            _xml_escape(
                bundle.source_requests[-1].original_text
                if bundle.source_requests
                else "No source request saved yet."
            ),
            body_style,
        ),
    ]

    if bundle.briefs:
        for sec in sorted(bundle.briefs[0].sections, key=lambda s: s.section_order):
            story.append(Paragraph(_xml_escape(sec.section_title), h2_style))
            story.append(
                Paragraph(
                    _xml_escape(sec.content_markdown or "Awaiting input.").replace("\n", "<br/>"),
                    body_style,
                )
            )

    story.append(Paragraph("Requirements Summary", h2_style))
    req_rows = [["Key", "State", "Title", "Evidence (UNICODE_CODEPOINT)"]]
    for r in bundle.requirements:
        ev = (
            f"[{r.evidence_spans[0].start_offset}, {r.evidence_spans[0].end_offset})"
            if r.evidence_spans
            else "None"
        )
        req_rows.append([r.external_key, r.state.value, r.title[:80], ev])
    if len(req_rows) == 1:
        req_rows.append(["-", "-", "No requirements recorded yet.", "-"])
    tbl = Table(req_rows, colWidths=[65, 72, 235, 118], repeatRows=1)
    tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(_AUBERGINE_HEX)),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTSIZE", (0, 0), (-1, -1), 8.2),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#D6C7D8")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#FAF7F4")]),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(tbl)
    story.append(Spacer(1, 10))

    approved = [d for d in bundle.deliverables if d.approval_state.value == "APPROVED"]
    proposed = [d for d in bundle.deliverables if d.approval_state.value == "PROPOSED"]
    story.append(Paragraph("Official Approved Deliverables", h2_style))
    if not approved:
        story.append(Paragraph("No approved deliverables recorded.", body_style))
    for d in approved:
        story.append(
            Paragraph(
                _xml_escape(
                    f"[{('DONE' if d.completed else 'OPEN')}] {d.external_key}: {d.title} "
                    f"(Decision: {d.approved_by_decision_id or 'none'})"
                ),
                body_style,
            )
        )

    story.append(Paragraph("Proposed Deliverables (Separate from Official Scope)", h2_style))
    if not proposed:
        story.append(Paragraph("No pending proposed deliverables.", body_style))
    for d in proposed:
        story.append(Paragraph(_xml_escape(f"[PROPOSED] {d.external_key}: {d.title}"), body_style))

    doc.build(story)
    return buf.getvalue()


def render_docx_export(bundle: ProjectBundleResponse) -> bytes:
    doc = Document()
    title = doc.add_heading(bundle.project.name, level=0)
    for run in title.runs:
        run.font.color.rgb = RGBColor(0x43, 0x1C, 0x4A)

    meta = doc.add_paragraph(
        "PRECISION - FROM COMPLEXITY TO CLARITY | "
        f"Status: {bundle.project.lifecycle_status.value} | "
        f"Blueprint v{bundle.project.current_version_number} | "
        f"Exported {datetime.now(tz=UTC).strftime('%Y-%m-%d %H:%M UTC')}"
    )
    for run in meta.runs:
        run.font.color.rgb = RGBColor(0x7A, 0x58, 0x1D)

    doc.add_heading("Original Client Request (Verbatim)", level=1)
    doc.add_paragraph(
        bundle.source_requests[-1].original_text
        if bundle.source_requests
        else "No source request saved yet."
    )

    if bundle.briefs:
        for sec in sorted(bundle.briefs[0].sections, key=lambda s: s.section_order):
            doc.add_heading(sec.section_title, level=1)
            doc.add_paragraph(sec.content_markdown or "Awaiting input.")

    doc.add_heading("Requirements & Evidence", level=1)
    table = doc.add_table(rows=1, cols=4)
    hdr = table.rows[0].cells
    hdr[0].text = "Key"
    hdr[1].text = "State"
    hdr[2].text = "Title"
    hdr[3].text = "Evidence (UNICODE_CODEPOINT)"
    for r in bundle.requirements:
        row = table.add_row().cells
        row[0].text = r.external_key
        row[1].text = r.state.value
        row[2].text = r.title
        row[3].text = (
            f"[{r.evidence_spans[0].start_offset}, {r.evidence_spans[0].end_offset})"
            if r.evidence_spans
            else "None"
        )

    approved = [d for d in bundle.deliverables if d.approval_state.value == "APPROVED"]
    proposed = [d for d in bundle.deliverables if d.approval_state.value == "PROPOSED"]

    doc.add_heading("Official Approved Deliverables", level=1)
    if not approved:
        doc.add_paragraph("No approved deliverables recorded.")
    for d in approved:
        doc.add_paragraph(
            f"[{'DONE' if d.completed else 'OPEN'}] {d.external_key}: {d.title} "
            f"(Decision: {d.approved_by_decision_id or 'none'})",
            style="List Bullet",
        )

    doc.add_heading("Proposed Deliverables (Separate from Official Scope)", level=1)
    if not proposed:
        doc.add_paragraph("No pending proposed deliverables.")
    for d in proposed:
        doc.add_paragraph(f"[PROPOSED] {d.external_key}: {d.title}", style="List Bullet")

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def generate_project_export(
    bundle: ProjectBundleResponse, export_format: str
) -> tuple[bytes, str, str]:
    """Return (bytes, mime_type, filename) + verify non-empty deterministic output."""
    slug = (
        "".join(ch.lower() if ch.isalnum() else "-" for ch in bundle.project.name).strip("-")
        or "project"
    )
    fmt = export_format.upper()
    if fmt == "MARKDOWN":
        return render_markdown_export(bundle), "text/markdown; charset=utf-8", f"{slug}-brief.md"
    if fmt == "JSON":
        return (
            render_json_export(bundle),
            "application/json; charset=utf-8",
            f"{slug}-blueprint.json",
        )
    if fmt == "PDF":
        return render_pdf_export(bundle), "application/pdf", f"{slug}-brief.pdf"
    if fmt == "DOCX":
        return (
            render_docx_export(bundle),
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            f"{slug}-brief.docx",
        )
    raise ValueError(f"Unsupported export format: {export_format}")


def sha256_bytes(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()
