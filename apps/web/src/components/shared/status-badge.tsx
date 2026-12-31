import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  HelpCircle,
  Loader2,
  MinusCircle,
  PencilLine,
  Sparkles,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { SEMANTIC_STATUS_LABELS, type SemanticStatus } from "@/types/status";
import { cn } from "@/lib/utils";

type StatusTone = "confirmed" | "unclear" | "missing" | "proposed" | "neutral";

const STATUS_META: Record<SemanticStatus, { tone: StatusTone; icon: LucideIcon }> = {
  CONFIRMED: { tone: "confirmed", icon: CheckCircle2 },
  ACCEPTED: { tone: "confirmed", icon: CheckCircle2 },
  UNCLEAR: { tone: "unclear", icon: HelpCircle },
  NEEDS_REVIEW: { tone: "unclear", icon: Eye },
  MISSING: { tone: "missing", icon: MinusCircle },
  FAILED: { tone: "missing", icon: AlertCircle },
  REJECTED: { tone: "missing", icon: XCircle },
  PROPOSED: { tone: "proposed", icon: Sparkles },
  EDITED: { tone: "proposed", icon: PencilLine },
  PENDING: { tone: "neutral", icon: Clock },
  PROCESSING: { tone: "neutral", icon: Loader2 },
};

const TONE_CLASSES: Record<StatusTone, string> = {
  confirmed:
    "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]",
  unclear:
    "border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-fg)]",
  missing:
    "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-fg)]",
  proposed:
    "border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] text-[var(--status-proposed-fg)]",
  neutral:
    "border-[var(--status-neutral-border)] bg-[var(--status-neutral-bg)] text-[var(--status-neutral-fg)]",
};

interface StatusBadgeProps {
  status: SemanticStatus;
  className?: string;
}

/**
 * Accessible semantic status badge pairing explicit wording and iconography
 * with color tokens — never conveys state through color alone (WCAG 1.4.1).
 */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  const { tone, icon: Icon } = STATUS_META[status];
  const label = SEMANTIC_STATUS_LABELS[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-none tracking-[0.01em]",
        TONE_CLASSES[tone],
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
