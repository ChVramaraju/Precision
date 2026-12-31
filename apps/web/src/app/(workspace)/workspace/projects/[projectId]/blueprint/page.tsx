import type { Metadata } from "next";
import { BlueprintView } from "@/features/workspace/blueprint-view";

export const metadata: Metadata = { title: "Unified Blueprint" };

export default async function ProjectBlueprintPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <BlueprintView projectId={projectId} />;
}
