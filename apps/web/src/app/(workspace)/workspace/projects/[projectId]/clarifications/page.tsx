import type { Metadata } from "next";
import { ClarificationsView } from "@/features/workspace/clarifications-view";

export const metadata: Metadata = { title: "Clarifications" };

export default async function ProjectClarificationsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <ClarificationsView projectId={projectId} />;
}
