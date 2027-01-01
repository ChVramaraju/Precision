"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { WorkspaceShell } from "@/features/workspace/workspace-shell";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <WorkspaceShell>{children}</WorkspaceShell>
    </MotionConfig>
  );
}
