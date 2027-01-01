"""Tenant-safe, project-scoped RAG retrieval (lexical fallback + EmbeddingProviderPort ready).

Security guarantees:
- Operates EXCLUSIVELY on an already RLS-authorized ProjectBundleResponse.
- Never retrieves across workspaces or projects.
- Returns explicit source provenance (source_type, source_id, title, snippet).
"""

from __future__ import annotations

import math
import re
from collections import Counter

from app.schemas.precision import ProjectBundleResponse
from app.schemas.stage3 import RetrievalHitResponse

_TOKEN_RE = re.compile(r"[a-zA-Z0-9_]+")
_STOPWORDS = frozenset(
    {
        "the",
        "and",
        "for",
        "with",
        "that",
        "this",
        "from",
        "are",
        "was",
        "were",
        "what",
        "how",
        "can",
        "will",
        "should",
        "into",
        "about",
        "your",
        "have",
        "has",
    }
)


def _tokenize(text: str) -> list[str]:
    return [
        t.lower() for t in _TOKEN_RE.findall(text) if len(t) > 1 and t.lower() not in _STOPWORDS
    ]


def retrieve_project_context(
    *,
    bundle: ProjectBundleResponse,
    query: str,
    top_k: int = 6,
) -> list[RetrievalHitResponse]:
    """Deterministic BM25-inspired lexical retrieval scoped strictly to one project bundle."""
    docs: list[tuple[str, str, str, str]] = []
    for src in bundle.source_requests:
        docs.append(
            ("SOURCE_REQUEST", src.id, f"Source Request v{src.version_number}", src.original_text)
        )
    for req in bundle.requirements:
        docs.append(
            (
                "REQUIREMENT",
                req.id,
                f"{req.external_key} [{req.state.value}] {req.title}",
                f"{req.title} {req.description}",
            )
        )
    for gap in bundle.gaps:
        docs.append(
            (
                "GAP",
                gap.id,
                f"{gap.external_key} [{gap.kind.value}] {gap.title}",
                f"{gap.title} {gap.description} {gap.why_it_matters}",
            )
        )
    for q in bundle.clarifications:
        docs.append(
            (
                "CLARIFICATION",
                q.id,
                f"{q.external_key} [{q.status.value}]",
                f"{q.question_text} {q.reason} {q.client_answer}",
            )
        )
    for node in bundle.architecture_nodes:
        docs.append(
            (
                "ARCHITECTURE",
                node.id,
                f"{node.external_key} [{node.kind.value}/{node.proposal_status.value}] {node.name}",
                f"{node.name} {node.summary} {node.technical_rationale}",
            )
        )
    for dec in bundle.decisions:
        docs.append(
            (
                "DECISION",
                dec.id,
                f"{dec.external_key} [{dec.status.value}] {dec.title}",
                f"{dec.title} {dec.description} {dec.rationale}",
            )
        )
    for deliv in bundle.deliverables:
        docs.append(
            (
                "DELIVERABLE",
                deliv.id,
                f"{deliv.external_key} [{deliv.approval_state.value}/{deliv.priority.value}] "
                f"{deliv.title}",
                f"{deliv.title} {deliv.description} {deliv.notes}",
            )
        )
    for preview in bundle.visual_previews:
        docs.append(
            (
                "VISUAL_PREVIEW",
                preview.id,
                f"Preview {preview.route_path} ({preview.title})",
                f"{preview.title} {preview.route_path} v{preview.version_number} "
                f"valid={preview.validation_valid}",
            )
        )
    for ver in bundle.blueprint_versions[:3]:
        docs.append(
            (
                "BLUEPRINT_VERSION",
                ver.id,
                f"Blueprint v{ver.version_number}",
                f"{ver.change_summary} {ver.change_reason}",
            )
        )
    if bundle.briefs:
        for sec in bundle.briefs[0].sections:
            if sec.content_markdown.strip():
                docs.append(("BRIEF_SECTION", sec.id, sec.section_title, sec.content_markdown))

    if not docs:
        return []

    q_tokens = _tokenize(query)
    if not q_tokens:
        return [
            RetrievalHitResponse(
                source_type=t,
                source_id=sid,
                title=title,
                snippet=text[:240],
                score=0.0,
            )
            for t, sid, title, text in docs[:top_k]
        ]

    tokenized = [_tokenize(text + " " + title) for _, _, title, text in docs]
    n_docs = len(docs)
    df: Counter[str] = Counter()
    for toks in tokenized:
        for tok in set(toks):
            df[tok] += 1

    scored: list[tuple[float, int]] = []
    avg_len = sum(len(t) for t in tokenized) / max(1, n_docs)
    for idx, toks in enumerate(tokenized):
        counts = Counter(toks)
        doc_len = len(toks) or 1
        score = 0.0
        for qt in q_tokens:
            tf = counts.get(qt, 0)
            if tf == 0:
                continue
            idf = math.log(1.0 + (n_docs - df[qt] + 0.5) / (df[qt] + 0.5))
            denom = tf + 1.5 * (1.0 - 0.75 + 0.75 * doc_len / max(1.0, avg_len))
            score += idf * (tf * 2.5) / denom
        if score > 0:
            scored.append((score, idx))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [
        RetrievalHitResponse(
            source_type=docs[idx][0],
            source_id=docs[idx][1],
            title=docs[idx][2],
            snippet=docs[idx][3][:260],
            score=round(score, 4),
        )
        for score, idx in scored[:top_k]
    ]
