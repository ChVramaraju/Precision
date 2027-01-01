import type { Metadata } from "next";
import { DecisionsView } from "@/features/workspace/decisions-view";

export const metadata: Metadata = { title: "Decision Intelligence" };

export default async function ProjectDecisionsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <DecisionsView projectId={projectId} />;
}
