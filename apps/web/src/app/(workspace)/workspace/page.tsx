import type { Metadata } from "next";
import { OverviewDashboard } from "@/features/workspace/overview-dashboard";

export const metadata: Metadata = {
  title: "Workspace Overview",
};

export default function WorkspaceOverviewPage() {
  return <OverviewDashboard />;
}
