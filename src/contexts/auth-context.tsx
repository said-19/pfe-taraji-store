"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { authApi, type AuthUser } from "../lib/api";

const TOKEN_KEY = "taraji_access_token";

type AuthState = {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    firstName?: string;
    lastName?: string;
    email: string;
    password: string;
  }) => Promise<{ message: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (body: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    currentPassword?: string;
    newPassword?: string;
  }) => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const readToken = useCallback((): string | null => {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(TOKEN_KEY);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = readToken();
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const profile = await authApi.me(token);
      setUser(profile);
    } catch {
      window.localStorage.removeItem(TOKEN_KEY);
      setUser(null);
    }
  }, [readToken]);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      await refreshUser();
      setLoading(false);
    })();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    window.localStorage.setItem(TOKEN_KEY, res.access_token);
    setUser(res.user);
  }, []);

  const register = useCallback(
    async (input: {
      firstName?: string;
      lastName?: string;
      email: string;
      password: string;
    }) => {
      return authApi.register(input);
    },
    [],
  );

  const updateProfile = useCallback(
    async (body: {
      firstName?: string;
      lastName?: string;
      phone?: string;
      currentPassword?: string;
      newPassword?: string;
    }) => {
      const u = await authApi.patchMe(body);
      setUser(u);
    },
    [],
  );

  const logout = useCallback(async () => {
    const token = readToken();
    if (token) {
      try {
        await authApi.logout();
      } catch {
        /* jeton invalide */
      }
    }
    window.localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, [readToken]);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
    }),
    [user, loading, login, register, logout, refreshUser, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé sous AuthProvider");
  return ctx;
}
