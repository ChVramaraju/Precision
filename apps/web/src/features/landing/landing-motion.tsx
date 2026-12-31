"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

/**
 * Refined editorial entrance reveal powered by Motion.
 * Always obeys <MotionConfig reducedMotion="user"> and uses amount: "some"
 * so tall sections never stall invisible on short mobile viewports.
 */
export function EditorialReveal({ children, className, delay = 0, y = 18 }: RevealProps) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  accent?: string;
  description?: string;
  align?: "left" | "center";
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  accent,
  description,
  align = "left",
  className,
}: SectionHeadingProps) {
  return (
    <EditorialReveal
      className={
        align === "center"
          ? `mx-auto max-w-3xl text-center ${className ?? ""}`
          : `max-w-2xl ${className ?? ""}`
      }
    >
      <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)]">
        {eyebrow}
      </p>
      <h2 className="mt-3 font-display text-3xl font-normal leading-[1.14] tracking-[-0.02em] text-[var(--fg)] sm:text-4xl lg:text-[44px]">
        {title}
        {accent ? (
          <>
            {" "}
            <span className="italic text-[var(--accent)]">{accent}</span>
          </>
        ) : null}
      </h2>
      {description ? (
        <p className="mt-4 text-base leading-relaxed text-[var(--fg-secondary)]">{description}</p>
      ) : null}
    </EditorialReveal>
  );
}
