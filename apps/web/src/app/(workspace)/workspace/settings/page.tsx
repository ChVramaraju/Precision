import type { Metadata } from "next";
import { SettingsView } from "@/features/workspace/settings-help-views";

export const metadata: Metadata = { title: "Settings & Privacy" };

export default function SettingsPage() {
  return <SettingsView />;
}
