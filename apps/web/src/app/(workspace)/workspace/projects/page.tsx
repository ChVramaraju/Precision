import type { Metadata } from "next";
import { ProjectsView } from "@/features/workspace/projects-view";

export const metadata: Metadata = { title: "My Projects" };

export default function ProjectsPage() {
  return <ProjectsView />;
}
