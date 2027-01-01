"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/auth-provider";
import { precisionApi } from "@/lib/api/precision-api";
import { registerPrecisionQueryClient } from "@/lib/api/precision-query";
import {
  mapApiActivity,
  mapApiProjectBundle,
  mapApiProjectSummary,
} from "@/lib/api/precision-mapper";
import { useWorkspaceStore } from "./workspace-store";

/**
 * Synchronizes the Precision workspace with real FastAPI + PostgreSQL endpoints
 * via TanStack Query whenever Supabase Auth is backed by PostgreSQL.
 * Clears sample fixtures completely in live mode so fake data never leaks into real accounts.
 */
export function WorkspaceLiveSync() {
  const { user, backendMe, profile, loading: authLoading, isConfigured } = useAuth();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const isLive = Boolean(user && backendMe?.persistence_backed);
  const ownerName = profile?.display_name || user?.fullName || "Workspace Owner";

  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const prepareLiveSession = useWorkspaceStore((s) => s.prepareLiveSession);
  const setLiveWorkspaces = useWorkspaceStore((s) => s.setLiveWorkspaces);
  const hydrateLiveProjects = useWorkspaceStore((s) => s.hydrateLiveProjects);
  const upsertLiveProjectBundle = useWorkspaceStore((s) => s.upsertLiveProjectBundle);
  const setSyncStatus = useWorkspaceStore((s) => s.setSyncStatus);
  const resetToDemoMode = useWorkspaceStore((s) => s.resetToDemoMode);

  const routeMatch = pathname.match(/^\/workspace\/projects\/([^/]+)/);
  const routeProjectId = routeMatch?.[1] && routeMatch[1] !== "new" ? routeMatch[1] : null;

  useEffect(() => {
    if (isConfigured && (authLoading || isLive)) {
      prepareLiveSession();
      return;
    }
    if (!isConfigured) {
      resetToDemoMode();
    }
  }, [isConfigured, authLoading, isLive, prepareLiveSession, resetToDemoMode]);

  const workspacesQuery = useQuery({
    queryKey: ["precision", "workspaces", user?.id],
    queryFn: () => precisionApi.listWorkspaces(),
    enabled: isLive,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!isLive || !workspacesQuery.data) return;
    setLiveWorkspaces(workspacesQuery.data);
  }, [isLive, workspacesQuery.data, setLiveWorkspaces]);

  const effectiveWsId = activeWorkspaceId || workspacesQuery.data?.[0]?.id || "";

  const projectsQuery = useQuery({
    queryKey: ["precision", "projects", effectiveWsId],
    queryFn: () => precisionApi.listWorkspaceProjects(effectiveWsId),
    enabled: isLive && Boolean(effectiveWsId),
    staleTime: 15_000,
  });

  const activityQuery = useQuery({
    queryKey: ["precision", "workspace-activity", effectiveWsId],
    queryFn: () => precisionApi.listWorkspaceActivity(effectiveWsId),
    enabled: isLive && Boolean(effectiveWsId),
    staleTime: 15_000,
  });

  useEffect(() => {
    if (!isLive || !projectsQuery.data) return;
    const mappedProjects = projectsQuery.data.map((p) => mapApiProjectSummary(p, ownerName));
    const projNameById = new Map(mappedProjects.map((p) => [p.id, p.name]));
    const mappedActs = (activityQuery.data ?? []).map((ev) =>
      mapApiActivity(ev, (ev.project_id && projNameById.get(ev.project_id)) || "Workspace"),
    );
    hydrateLiveProjects(mappedProjects, mappedActs);
  }, [isLive, projectsQuery.data, activityQuery.data, ownerName, hydrateLiveProjects]);

  const isUuidLike = Boolean(
    routeProjectId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(routeProjectId),
  );

  const bundleQuery = useQuery({
    queryKey: ["precision", "project-bundle", routeProjectId],
    queryFn: () => precisionApi.getProjectBundle(routeProjectId!),
    enabled: isLive && isUuidLike,
    staleTime: 10_000,
  });

  useEffect(() => {
    if (!isLive || !bundleQuery.data) return;
    const mapped = mapApiProjectBundle(bundleQuery.data, ownerName);
    const briefId = bundleQuery.data.briefs[0]?.id ?? null;
    upsertLiveProjectBundle(mapped, briefId);
  }, [isLive, bundleQuery.data, ownerName, upsertLiveProjectBundle]);

  useEffect(() => {
    if (!isLive) return;
    const loading =
      workspacesQuery.isLoading || projectsQuery.isLoading || (isUuidLike && bundleQuery.isLoading);
    const err = workspacesQuery.error ?? projectsQuery.error ?? bundleQuery.error;
    setSyncStatus(
      loading,
      err instanceof Error ? err.message : err ? "Unable to load live workspace data." : null,
    );
  }, [
    isLive,
    isUuidLike,
    workspacesQuery.isLoading,
    projectsQuery.isLoading,
    bundleQuery.isLoading,
    workspacesQuery.error,
    projectsQuery.error,
    bundleQuery.error,
    setSyncStatus,
  ]);

  useEffect(() => {
    registerPrecisionQueryClient(queryClient);
    return () => registerPrecisionQueryClient(null);
  }, [queryClient]);

  useEffect(() => {
    if (!isLive) {
      queryClient.removeQueries({ queryKey: ["precision"] });
    }
  }, [isLive, queryClient]);

  return null;
}
