"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AUTH_BACKEND_ENDPOINTS, getAuthIntegrationStatus } from "./auth-config";
import {
  fetchBackendAuth,
  signOutUser,
  toAuthUser,
  type AuthUser,
  type BackendMeResponse,
  type BackendProfileResponse,
} from "./auth-service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface AuthContextValue {
  user: AuthUser | null;
  backendMe: BackendMeResponse | null;
  profile: BackendProfileResponse | null;
  loading: boolean;
  isConfigured: boolean;
  setProfile: (profile: BackendProfileResponse | null) => void;
  refreshBackendIdentity: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  backendMe: null,
  profile: null,
  loading: false,
  isConfigured: false,
  setProfile: () => {},
  refreshBackendIdentity: async () => {},
  refreshProfile: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const integration = getAuthIntegrationStatus();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [backendMe, setBackendMe] = useState<BackendMeResponse | null>(null);
  const [profile, setProfile] = useState<BackendProfileResponse | null>(null);
  const [loading, setLoading] = useState(integration.isBackendConfigured);
  const meInFlightRef = useRef<Promise<BackendMeResponse | null> | null>(null);
  const profileInFlightRef = useRef<Promise<BackendProfileResponse | null> | null>(null);
  const lastLoadedUserIdRef = useRef<string | null>(null);

  const refreshProfile = useCallback(async () => {
    if (!profileInFlightRef.current) {
      profileInFlightRef.current = fetchBackendAuth<BackendProfileResponse>(
        AUTH_BACKEND_ENDPOINTS.profile,
      )
        .then((res) => (res.ok && res.data ? res.data : null))
        .finally(() => {
          profileInFlightRef.current = null;
        });
    }
    const data = await profileInFlightRef.current;
    if (data) {
      setProfile(data);
    }
  }, []);

  const refreshBackendIdentity = useCallback(async () => {
    if (!meInFlightRef.current) {
      meInFlightRef.current = fetchBackendAuth<BackendMeResponse>(AUTH_BACKEND_ENDPOINTS.me)
        .then((res) => (res.ok && res.data ? res.data : null))
        .finally(() => {
          meInFlightRef.current = null;
        });
    }
    const me = await meInFlightRef.current;
    setBackendMe(me);
    if (me?.persistence_backed) {
      await refreshProfile();
    } else {
      setProfile(null);
    }
  }, [refreshProfile]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return;
    }

    let mounted = true;

    supabase.auth.getUser().then(async ({ data, error }) => {
      if (!mounted) return;
      if (!error && data.user) {
        lastLoadedUserIdRef.current = data.user.id;
        setUser(toAuthUser(data.user));
        await refreshBackendIdentity();
      } else {
        lastLoadedUserIdRef.current = null;
        setUser(null);
        setBackendMe(null);
        setProfile(null);
      }
      setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === "INITIAL_SESSION") {
        // Already handled by the explicit getUser() check above — avoids duplicate /auth/me calls.
        return;
      }
      if (session?.user) {
        const isSameUser = lastLoadedUserIdRef.current === session.user.id;
        lastLoadedUserIdRef.current = session.user.id;
        setUser(toAuthUser(session.user));
        if (event === "SIGNED_IN" && isSameUser) {
          return;
        }
        void refreshBackendIdentity();
      } else {
        lastLoadedUserIdRef.current = null;
        setUser(null);
        setBackendMe(null);
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [refreshBackendIdentity]);

  const signOut = useCallback(async () => {
    await signOutUser();
    setUser(null);
    setBackendMe(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        backendMe,
        profile,
        loading,
        isConfigured: integration.isBackendConfigured,
        setProfile,
        refreshBackendIdentity,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
