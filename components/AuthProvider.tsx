"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import { api, setUnauthorizedHandler, ApiError } from "@/lib/api";
import type { User } from "@/lib/types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  refreshUser: () => Promise<User | null>;
  logout: () => Promise<void>;
}

// Anonymous visitors may browse the homepage and labs; everything else needs a session.
const PUBLIC_PATHS = ["/", "/login", "/labs"];
function isProtectedPath(pathname: string): boolean {
  return !PUBLIC_PATHS.some((p) => pathname === p || (p !== "/" && pathname.startsWith(`${p}/`)));
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const router = useRouter();
  const pathname = usePathname();

  // Redirecting is left to the route-protection effect, so public pages stay put and
  // concurrent 401s don't each push /login.
  const handleUnauthorized = useCallback(() => setUser(null), []);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const me = await api.getMe();
      setUser(me);
      return me;
    } catch (err: unknown) {
      setUser(null);
      // 401 just means signed out; anything else (backend down) is worth a log line.
      if (!(err instanceof ApiError && err.status === 401)) console.warn("Auth check failed:", err);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      setUser(null);
      router.push("/login");
    }
  }, [router]);

  useEffect(() => {
    setUnauthorizedHandler(handleUnauthorized);
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [handleUnauthorized]);

  // Initial load
  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Route protection
  useEffect(() => {
    if (loading) return;

    if (!user && isProtectedPath(pathname)) {
      router.push("/login");
    } else if (user && pathname === "/login") {
      router.push("/");
    }
  }, [user, loading, pathname, router]);

  // Hold page render (and its API calls) until /v1/me resolves; protected pages also need a user.
  const ready = !loading && (user || !isProtectedPath(pathname));

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, logout }}>
      {ready || pathname === "/login" ? (
        children
      ) : (
        <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-emerald-500/30 border-t-emerald-500 animate-spin" />
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
