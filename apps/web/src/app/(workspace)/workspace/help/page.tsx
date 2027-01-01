import type { Metadata } from "next";
import { HelpView } from "@/features/workspace/settings-help-views";

export const metadata: Metadata = { title: "Help & Support" };

export default function HelpPage() {
  return <HelpView />;
}
