import { useId } from "react";
import { cn } from "@/lib/utils";

interface PrecisionEmblemProps {
  className?: string;
  size?: number;
  decorative?: boolean;
  showMonogram?: boolean;
}

/**
 * Official Precision brand emblem:
 * - Three fanned luminous magenta-to-gold blueprint sheets
 * - Folded top-right amber corner & crisp glowing checkmarks
 * - Embedded wireframe mini-card
 * - Optional slanted champagne-gold "P" monogram overlapping front-center
 * - Blazing electric-magenta & molten-gold orbital arc sweeping around the emblem
 * Uses React useId() so multiple emblems never collide on SVG <defs> IDs.
 */
export function PrecisionEmblem({
  className,
  size = 210,
  decorative = true,
  showMonogram = false,
}: PrecisionEmblemProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, "");
  const softGlowId = `${uid}-soft-glow`;
  const goldGlowId = `${uid}-gold-glow`;
  const frontEdgeId = `${uid}-front-edge`;
  const backMagentaId = `${uid}-back-magenta`;
  const frontFillId = `${uid}-front-fill`;
  const orbitId = `${uid}-orbit`;
  const foldId = `${uid}-fold`;
  const monogramId = `${uid}-monogram-p`;

  return (
    <svg
      width={size}
      height={Math.round(size * 0.82)}
      viewBox="0 0 260 212"
      fill="none"
      className={cn("select-none overflow-visible", className)}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Precision emblem"}
      aria-hidden={decorative ? true : undefined}
    >
      <defs>
        <filter id={softGlowId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={goldGlowId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient
          id={frontEdgeId}
          x1="76"
          y1="20"
          x2="188"
          y2="160"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFF2CE" />
          <stop offset="38%" stopColor="#FFBA5A" />
          <stop offset="78%" stopColor="#E446BE" />
          <stop offset="100%" stopColor="#A6208F" />
        </linearGradient>
        <linearGradient
          id={backMagentaId}
          x1="28"
          y1="40"
          x2="112"
          y2="162"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#D62EB0" stopOpacity="0.95" />
          <stop offset="60%" stopColor="#6D125E" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#260626" stopOpacity="0.96" />
        </linearGradient>
        <linearGradient
          id={frontFillId}
          x1="82"
          y1="24"
          x2="180"
          y2="148"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#5B1454" stopOpacity="0.94" />
          <stop offset="55%" stopColor="#2A092B" stopOpacity="0.94" />
          <stop offset="100%" stopColor="#140416" stopOpacity="0.97" />
        </linearGradient>
        <linearGradient
          id={orbitId}
          x1="18"
          y1="126"
          x2="246"
          y2="78"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FF8E3C" stopOpacity="0.08" />
          <stop offset="20%" stopColor="#E845C4" stopOpacity="0.92" />
          <stop offset="58%" stopColor="#FFD27A" stopOpacity="1" />
          <stop offset="88%" stopColor="#FFAE42" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#FFF5DC" stopOpacity="0.08" />
        </linearGradient>
        <linearGradient
          id={foldId}
          x1="146"
          y1="18"
          x2="184"
          y2="54"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFF8E2" />
          <stop offset="55%" stopColor="#FFBE63" />
          <stop offset="100%" stopColor="#E062A8" />
        </linearGradient>
        <linearGradient
          id={monogramId}
          x1="96"
          y1="100"
          x2="156"
          y2="176"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFF6DF" />
          <stop offset="45%" stopColor="#FFCA72" />
          <stop offset="100%" stopColor="#E94FC0" />
        </linearGradient>
      </defs>

      {/* Back left orbital arc */}
      <path
        d="M36 128 C26 76, 86 38, 166 42"
        stroke={`url(#${orbitId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.45"
      />

      {/* Fanned back sheet 1 (electric magenta glow) */}
      <g transform="rotate(-21 96 126)">
        <rect
          x="48"
          y="46"
          width="84"
          height="108"
          rx="11"
          fill={`url(#${backMagentaId})`}
          stroke="#F05ED0"
          strokeOpacity="0.88"
          strokeWidth="1.8"
        />
      </g>

      {/* Fanned middle sheet 2 */}
      <g transform="rotate(-10 108 118)">
        <rect
          x="60"
          y="36"
          width="94"
          height="114"
          rx="11"
          fill="#4A0F49"
          fillOpacity="0.92"
          stroke="#E874B8"
          strokeOpacity="0.85"
          strokeWidth="1.8"
        />
      </g>

      {/* Hero front folded-corner sheet */}
      <path
        d="M84 22 H152 L184 54 V134 C184 141.7 177.7 148 170 148 H84 C76.3 148 70 141.7 70 134 V36 C70 28.3 76.3 22 84 22 Z"
        fill={`url(#${frontFillId})`}
        stroke={`url(#${frontEdgeId})`}
        strokeWidth="2.8"
        strokeLinejoin="round"
        filter={`url(#${softGlowId})`}
      />

      {/* Blazing folded corner flap */}
      <path
        d="M152 22 V45 C152 50 156 54 161 54 H184 L152 22 Z"
        fill={`url(#${foldId})`}
        stroke="#FFF6DF"
        strokeOpacity="0.85"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />

      {/* Three glowing checklist rows */}
      <g strokeLinecap="round" strokeLinejoin="round">
        <rect x="86" y="42" width="18" height="18" rx="4" stroke="#FFD27A" strokeWidth="2.1" />
        <path d="M90 51 L94 55 L101 47" stroke="#FFF8E6" strokeWidth="2.3" />
        <line x1="112" y1="48" x2="142" y2="48" stroke="#FFE2A0" strokeWidth="2.4" />
        <line
          x1="112"
          y1="56"
          x2="134"
          y2="56"
          stroke="#E68AC4"
          strokeOpacity="0.6"
          strokeWidth="1.8"
        />

        <rect x="86" y="70" width="18" height="18" rx="4" stroke="#FFD27A" strokeWidth="2.1" />
        <path d="M90 79 L94 83 L101 75" stroke="#FFF8E6" strokeWidth="2.3" />
        <line x1="112" y1="76" x2="140" y2="76" stroke="#FFE2A0" strokeWidth="2.4" />
        <line
          x1="112"
          y1="84"
          x2="130"
          y2="84"
          stroke="#E68AC4"
          strokeOpacity="0.6"
          strokeWidth="1.8"
        />

        <rect x="86" y="98" width="18" height="18" rx="4" stroke="#FFD27A" strokeWidth="2.1" />
        <path d="M90 107 L94 111 L101 103" stroke="#FFF8E6" strokeWidth="2.3" />
      </g>

      {/* Embedded wireframe mini-card */}
      <g>
        <rect
          x="134"
          y="74"
          width="58"
          height="46"
          rx="7"
          fill="#260828"
          stroke="#F072D4"
          strokeOpacity="0.9"
          strokeWidth="1.7"
        />
        <line
          x1="134"
          y1="85"
          x2="192"
          y2="85"
          stroke="#F072D4"
          strokeOpacity="0.5"
          strokeWidth="1"
        />
        <circle cx="141" cy="79.5" r="1.6" fill="#FFD27A" />
        <circle cx="147.5" cy="79.5" r="1.6" fill="#F05ED0" />
        <path
          d="M142 111 L151 100 L158 106 L166 96 L172 111 Z"
          fill="#C822A2"
          fillOpacity="0.38"
          stroke="#FFD27A"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <rect x="175" y="98" width="4" height="13" rx="1" fill="#FFBE63" fillOpacity="0.85" />
        <rect x="181.5" y="92" width="4" height="19" rx="1" fill="#F072D4" fillOpacity="0.9" />
      </g>

      {/* Front blazing molten-gold & magenta orbital ribbon */}
      <path
        d="M28 128 C52 172, 198 178, 228 106 C236 86, 224 68, 200 60"
        stroke={`url(#${orbitId})`}
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
        filter={`url(#${goldGlowId})`}
      />
      <path
        d="M28 128 C52 172, 198 178, 228 106"
        stroke="#FFF7E2"
        strokeOpacity="0.8"
        strokeWidth="1.4"
        strokeLinecap="round"
        fill="none"
      />

      {/* Signature slanted glowing "P" monogram overlapping lower-center */}
      {showMonogram ? (
        <g transform="translate(88 104) skewX(-13)" filter={`url(#${goldGlowId})`}>
          <path
            d="M16 74 L30 12 H66 C82 12 90 21 88 36 C86 50 75 58 58 58 H36 L32 74 Z M40 45 H56 C65 45 71 41 72 34 C73 28 69 25 61 25 H45 Z"
            fill="#2A092B"
            fillOpacity="0.88"
            stroke={`url(#${monogramId})`}
            strokeWidth="3.8"
            strokeLinejoin="round"
          />
          <path
            d="M16 74 L30 12 H66 C82 12 90 21 88 36 C86 50 75 58 58 58 H36 L32 74 Z M40 45 H56 C65 45 71 41 72 34 C73 28 69 25 61 25 H45 Z"
            fill={`url(#${monogramId})`}
            fillOpacity="0.22"
          />
        </g>
      ) : null}

      {/* Specular star glint at top-right fold */}
      <g transform="translate(178 36)">
        <circle r="3.6" fill="#FFFDF5" />
        <line x1="-13" y1="0" x2="13" y2="0" stroke="#FFE5A8" strokeWidth="1.2" />
        <line x1="0" y1="-13" x2="0" y2="13" stroke="#FFE5A8" strokeWidth="1.2" />
      </g>
    </svg>
  );
}

interface PrecisionGlyphProps {
  className?: string;
  size?: number;
  tone?: "dark" | "auto";
}

/** Compact 4-pixel ascending cluster glyph matching the Precision brand icon. */
export function PrecisionGlyph({ className, size = 24, tone = "dark" }: PrecisionGlyphProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <rect
        x="3.5"
        y="14.5"
        width="4.5"
        height="4.5"
        rx="1"
        fill={tone === "dark" ? "#FFBE63" : "var(--champagne-decor)"}
      />
      <rect
        x="9.5"
        y="14.5"
        width="4.5"
        height="4.5"
        rx="1"
        fill={tone === "dark" ? "#E845C4" : "var(--emphasis)"}
        opacity="0.95"
      />
      <rect
        x="9.5"
        y="8.5"
        width="4.5"
        height="4.5"
        rx="1"
        fill={tone === "dark" ? "#FFD27A" : "var(--champagne-decor)"}
      />
      <rect
        x="15.5"
        y="4.5"
        width="4.5"
        height="4.5"
        rx="1"
        fill={tone === "dark" ? "#FFF5DC" : "var(--primary)"}
      />
    </svg>
  );
}

interface PrecisionWordmarkProps {
  className?: string;
  size?: "sm" | "md" | "hero";
  showTagline?: boolean;
  tone?: "dark" | "auto";
}

/** Official Precision wordmark (unified Newsreader editorial italic identity across all sizes). */
export function PrecisionWordmark({
  className,
  size = "md",
  showTagline = false,
  tone = "auto",
}: PrecisionWordmarkProps) {
  const glyphSize = size === "hero" ? 38 : size === "sm" ? 20 : 26;

  if (size === "hero") {
    return (
      <span className={cn("inline-flex flex-col items-center", className)}>
        <span className="inline-flex items-center gap-2.5 sm:gap-3.5">
          <PrecisionGlyph
            size={glyphSize}
            tone="dark"
            className="size-7 -skew-x-6 drop-shadow-[0_0_16px_rgba(255,190,99,0.55)] sm:size-9 md:size-[42px]"
          />
          <span
            className="font-display font-semibold italic leading-[0.95] tracking-[-0.025em]"
            style={{
              fontSize: "clamp(2.25rem, min(6.2vw, 10.5vh), 4.75rem)",
              background:
                "linear-gradient(180deg, #FFF7E4 0%, #FFE0A4 46%, #F1A4B8 78%, #D86DB4 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: "drop-shadow(0 4px 24px rgba(232,69,196,0.34))",
            }}
          >
            Precision
          </span>
        </span>
        {showTagline ? (
          <span className="mt-2.5 inline-flex w-full max-w-[22rem] items-center gap-3 sm:mt-3.5 sm:max-w-md sm:gap-3.5">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#FFBE63]/80 to-[#FFE0A4]" />
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[#FFE8BC] sm:text-xs sm:tracking-[0.26em]">
              From complexity to clarity.
            </span>
            <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#FFBE63]/80 to-[#FFE0A4]" />
          </span>
        ) : null}
      </span>
    );
  }

  const textClass = size === "sm" ? "text-lg tracking-[-0.015em]" : "text-xl tracking-[-0.02em]";

  return (
    <span className={cn("inline-flex flex-col items-start", className)}>
      <span className="inline-flex items-center gap-2.5">
        <PrecisionGlyph size={glyphSize} tone={tone} />
        <span
          className={cn(
            "font-display font-semibold italic leading-none",
            textClass,
            tone === "dark" ? "text-[#FAF5EC]" : "text-[var(--fg)]",
          )}
        >
          Precision
        </span>
      </span>
    </span>
  );
}
