import type { Metadata } from "next";
import { ArchitectureView } from "@/features/workspace/architecture-view";

export const metadata: Metadata = { title: "Product Architecture" };

export default async function ProjectArchitecturePage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <ArchitectureView projectId={projectId} />;
}
