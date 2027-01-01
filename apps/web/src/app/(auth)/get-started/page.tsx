import { redirect } from "next/navigation";

/**
 * Legacy handoff route retained for existing bookmarks and links;
 * forwards directly to the official Precision sign-in route.
 */
export default function GetStartedRedirectPage() {
  redirect("/login");
}
