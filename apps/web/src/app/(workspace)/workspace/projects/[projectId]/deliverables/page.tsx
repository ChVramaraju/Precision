import type { Metadata } from "next";
import { DeliverablesView } from "@/features/workspace/deliverables-view";

export const metadata: Metadata = { title: "Deliverables" };

export default async function ProjectDeliverablesPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <DeliverablesView projectId={projectId} />;
}
