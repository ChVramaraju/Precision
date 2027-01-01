import type { Metadata } from "next";
import { NewProjectView } from "@/features/workspace/new-project-view";

export const metadata: Metadata = { title: "New Project" };

export default function NewProjectPage() {
  return <NewProjectView />;
}
