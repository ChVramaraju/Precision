#!/usr/bin/env python3
"""Validate local Markdown links without requiring third-party packages."""
from __future__ import annotations

import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
LINK_RE = re.compile(r"!?(?:\[[^\]]*\])\((<[^>]+>|[^)]+)\)")
SKIP_DIRS = {".git", "node_modules", ".next", "dist", "build", ".venv"}

def markdown_files() -> list[Path]:
    return [
        path for path in ROOT.rglob("*.md")
        if not any(part in SKIP_DIRS for part in path.relative_to(ROOT).parts)
    ]

def main() -> int:
    errors: list[str] = []
    for source in markdown_files():
        text = source.read_text(encoding="utf-8")
        for match in LINK_RE.finditer(text):
            raw = match.group(1).strip().strip("<>")
            if not raw or raw.startswith("#"):
                continue
            parsed = urlsplit(raw)
            if parsed.scheme or parsed.netloc:
                continue
            target_text = unquote(parsed.path)
            if not target_text:
                continue
            target = (source.parent / target_text).resolve()
            try:
                target.relative_to(ROOT)
            except ValueError:
                errors.append(f"{source.relative_to(ROOT)}: link escapes repository: {raw}")
                continue
            if not target.exists():
                line = text.count("\n", 0, match.start()) + 1
                errors.append(f"{source.relative_to(ROOT)}:{line}: missing target: {raw}")
    if errors:
        print("\n".join(errors))
        return 1
    print(f"Markdown link check passed ({len(markdown_files())} files scanned).")
    return 0

if __name__ == "__main__":
    sys.exit(main())
