"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, FileText, Loader2, RefreshCw, Sparkles, Upload } from "lucide-react";
import { getAuthIntegrationStatus } from "@/features/auth/auth-config";
import { precisionApi } from "@/lib/api/precision-api";
import { cn } from "@/lib/utils";

const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".txt", ".md", ".png", ".jpg", ".jpeg", ".webp"];
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

interface UploadedFileItem {
  id: string;
  original_filename: string;
  content_type: string;
  byte_size: number;
  storage_provider: string;
  scan_status: string;
  created_at: string;
}

interface ExtractionItem {
  id: string;
  extractor_provider: string;
  extraction_status: "PENDING" | "COMPLETED" | "NEEDS_REVIEW" | "FAILED";
  extracted_text: string;
  page_provenance_json: Array<Record<string, unknown>>;
  confidence_note: string;
  error_message: string | null;
}

export function SourceFilesPanel({
  projectId,
  dataMode,
}: {
  projectId: string;
  dataMode: "live" | "demo";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [extractions, setExtractions] = useState<Record<string, ExtractionItem>>({});

  const hydrateExtractions = useCallback(
    async (list: UploadedFileItem[]) => {
      if (dataMode !== "live" || list.length === 0) return;
      const pairs = await Promise.all(
        list.map(async (f) => {
          try {
            const exList = await precisionApi.listSourceFileExtractions(projectId, f.id);
            return exList[0] ? ([f.id, exList[0]] as const) : null;
          } catch {
            return null;
          }
        }),
      );
      const next: Record<string, ExtractionItem> = {};
      for (const pair of pairs) {
        if (pair) next[pair[0]] = pair[1];
      }
      if (Object.keys(next).length > 0) {
        setExtractions((prev) => ({ ...prev, ...next }));
      }
    },
    [dataMode, projectId],
  );

  const loadFiles = useCallback(async () => {
    if (dataMode !== "live") return;
    setLoading(true);
    try {
      const list = await precisionApi.listSourceFiles(projectId);
      setFiles(list);
      await hydrateExtractions(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load source files.");
    } finally {
      setLoading(false);
    }
  }, [dataMode, hydrateExtractions, projectId]);

  useEffect(() => {
    if (dataMode !== "live") return;
    let active = true;
    void precisionApi
      .listSourceFiles(projectId)
      .then(async (list) => {
        if (!active) return;
        setFiles(list);
        setError(null);
        await hydrateExtractions(list);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load source files.");
        }
      });
    return () => {
      active = false;
    };
  }, [dataMode, hydrateExtractions, projectId]);

  const validateAndUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setNotice(null);
    const lower = file.name.toLowerCase();
    if (!ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
      setError(`Unsupported file type. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}.`);
      return;
    }
    if (file.size === 0) {
      setError("Uploaded file must not be empty.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("File exceeds the 15 MB upload limit.");
      return;
    }
    if (dataMode !== "live") {
      setError("Sign in to a PostgreSQL-backed session to upload private source files.");
      return;
    }

    setUploading(true);
    try {
      const created = await precisionApi.uploadSourceFile(projectId, file);
      setFiles((prev) => [created, ...prev]);
      setNotice(
        `Uploaded "${created.original_filename}" (${Math.ceil(created.byte_size / 1024)} KB) to ${created.storage_provider}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Upload failed. Check OBJECT_STORAGE_PROVIDER configuration.",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleExtract = async (fileId: string) => {
    setError(null);
    setNotice(null);
    setExtractingId(fileId);
    try {
      const res = await precisionApi.extractSourceFile(projectId, fileId);
      setExtractions((prev) => ({ ...prev, [fileId]: res }));
      if (res.extraction_status === "NEEDS_REVIEW") {
        setNotice(
          `Extraction flagged NEEDS_REVIEW (${res.extractor_provider}): ${res.confidence_note || "OCR engine is not configured for scanned PDFs/images."}`,
        );
      } else {
        setNotice(
          `Extracted ${res.extracted_text.length} chars via ${res.extractor_provider} (${res.extraction_status}).`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Text extraction failed.");
    } finally {
      setExtractingId(null);
    }
  };

  const handleSignedDownload = async (fileId: string) => {
    setError(null);
    try {
      const res = await precisionApi.getSourceFileSignedUrl(projectId, fileId);
      const base = getAuthIntegrationStatus().apiBaseUrl;
      const resolvedUrl = res.download_url.startsWith("/")
        ? `${base.replace(/\/api\/v1$/, "")}${res.download_url}`
        : res.download_url;
      window.open(resolvedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate signed download link.");
    }
  };

  return (
    <section
      aria-label="Source documents and extraction"
      className="ws-card space-y-4 rounded-2xl p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="size-4 text-[var(--accent)]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-lg font-medium text-[var(--fg)]">
              Source Files &amp; Extraction
            </h2>
            <p className="text-[11px] text-[var(--fg-muted)]">
              Native extraction for PDF, DOCX, TXT &amp; MD plus Tesseract/cloud OCR for images and
              scanned PDFs (max 15 MB). Falls back to NEEDS_REVIEW when OCR is unavailable.
            </p>
          </div>
        </div>
        {dataMode === "live" ? (
          <button
            type="button"
            onClick={() => void loadFiles()}
            aria-label="Refresh source files"
            className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--ws-border)] px-3 text-[11px] font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]"
          >
            <RefreshCw className="size-3" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        ) : null}
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void validateAndUpload(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 text-center transition-colors",
          dragging
            ? "border-[var(--accent)] bg-[var(--status-proposed-bg)]"
            : "border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)]",
        )}
      >
        <input
          ref={inputRef}
          id={`source-upload-${projectId}`}
          type="file"
          accept={ALLOWED_EXTENSIONS.join(",")}
          className="visually-hidden"
          onChange={(e) => void validateAndUpload(e.target.files?.[0])}
        />
        <Upload className="size-5 text-[var(--accent)]" aria-hidden="true" />
        <p className="text-xs text-[var(--fg)]">
          Drag &amp; drop a client brief here, or{" "}
          <label
            htmlFor={`source-upload-${projectId}`}
            className="cursor-pointer font-semibold text-[var(--accent)] underline-offset-2 hover:underline"
          >
            choose a file
          </label>
        </p>
        <p className="font-mono text-[10px] text-[var(--fg-muted)]">
          PDF · DOCX · TXT · MD · PNG · JPEG · WEBP (private bucket, magic-byte checked)
        </p>
        {uploading ? (
          <p
            role="status"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--accent)]"
          >
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            <span>Uploading securely…</span>
          </p>
        ) : null}
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3.5 py-2 text-xs text-[var(--status-missing-fg)]"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="rounded-xl border border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] px-3.5 py-2 text-xs text-[var(--status-proposed-fg)]"
        >
          {notice}
        </p>
      ) : null}

      {/* File List */}
      {loading ? (
        <p className="text-xs text-[var(--fg-muted)]">Loading uploaded documents…</p>
      ) : files.length === 0 ? (
        <p className="text-xs text-[var(--fg-secondary)]">
          No source files uploaded yet. Paste text requests or upload a document above to begin.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {files.map((f) => {
            const ex = extractions[f.id];
            return (
              <li
                key={f.id}
                className="space-y-2 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[var(--fg)]">{f.original_filename}</p>
                    <p className="font-mono text-[10px] text-[var(--fg-muted)]">
                      {Math.max(1, Math.ceil(f.byte_size / 1024))} KB · {f.content_type} ·{" "}
                      {f.storage_provider}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={extractingId === f.id}
                      onClick={() => void handleExtract(f.id)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--ws-border-strong)] bg-[var(--ws-panel-bg)] px-3 text-[11px] font-medium text-[var(--fg)] disabled:opacity-50"
                    >
                      <Sparkles className="size-3 text-[var(--accent)]" aria-hidden="true" />
                      <span>{extractingId === f.id ? "Extracting…" : "Extract Text"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSignedDownload(f.id)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--ws-border)] px-3 text-[11px] font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]"
                    >
                      <Download className="size-3" aria-hidden="true" />
                      <span>Download</span>
                    </button>
                  </div>
                </div>
                {ex ? (
                  <div className="rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] p-2.5 text-[11px]">
                    <p className="font-mono text-[10px] text-[var(--accent)]">
                      {ex.extraction_status} · {ex.extractor_provider} ·{" "}
                      {ex.page_provenance_json.length} page/block segments
                    </p>
                    {ex.confidence_note ? (
                      <p className="mt-1 text-[var(--fg-muted)]">{ex.confidence_note}</p>
                    ) : null}
                    {ex.extracted_text ? (
                      <pre className="mt-1.5 max-h-28 overflow-auto whitespace-pre-wrap font-sans text-xs text-[var(--fg)]">
                        {ex.extracted_text.slice(0, 800)}
                      </pre>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
