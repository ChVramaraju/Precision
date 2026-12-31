import type { Metadata } from "next";
import { HistoryView } from "@/features/workspace/history-view";

export const metadata: Metadata = { title: "Version History" };

export default async function ProjectHistoryPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <HistoryView projectId={projectId} />;
}
