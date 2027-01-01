import type { Metadata } from "next";
import { ExportsView } from "@/features/workspace/exports-view";

export const metadata: Metadata = { title: "Export Center" };

export default async function ProjectExportsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <ExportsView projectId={projectId} />;
}
