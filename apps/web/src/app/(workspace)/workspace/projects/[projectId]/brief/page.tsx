import type { Metadata } from "next";
import { BriefBuilderView } from "@/features/workspace/brief-builder-view";

export const metadata: Metadata = { title: "Brief Builder" };

export default async function ProjectBriefPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <BriefBuilderView projectId={projectId} />;
}
