import type { Metadata } from "next";
import { PreviewStudioView } from "@/features/workspace/preview-studio-view";

export const metadata: Metadata = { title: "Visual Preview Studio" };

export default async function ProjectPreviewPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <PreviewStudioView projectId={projectId} />;
}
