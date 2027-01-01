import type { QueryClient } from "@tanstack/react-query";

/**
 * Lightweight shared handle to the active TanStack QueryClient so Zustand live
 * mutations can invalidate server-backed Precision queries without prop drilling.
 * Returns a Promise that resolves once active refetches finish (preventing UI races).
 */
let activeQueryClient: QueryClient | null = null;

export function registerPrecisionQueryClient(client: QueryClient | null): void {
  activeQueryClient = client;
}

export async function invalidatePrecisionWorkspaceQueries(): Promise<void> {
  const client = activeQueryClient;
  if (!client) return;
  await Promise.all([
    client.invalidateQueries({ queryKey: ["precision", "workspaces"] }),
    client.invalidateQueries({ queryKey: ["precision", "projects"] }),
    client.invalidateQueries({ queryKey: ["precision", "workspace-activity"] }),
  ]);
}

export async function invalidatePrecisionProjectQueries(projectId: string): Promise<void> {
  const client = activeQueryClient;
  if (!client) return;
  const bundleKey = ["precision", "project-bundle", projectId] as const;
  await Promise.all([
    client.invalidateQueries({ queryKey: bundleKey }),
    client.invalidateQueries({ queryKey: ["precision", "projects"] }),
    client.invalidateQueries({ queryKey: ["precision", "workspace-activity"] }),
  ]);
  await client.refetchQueries({ queryKey: bundleKey, type: "active" }, { cancelRefetch: true });
}
