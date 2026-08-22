import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { csrfHeaders } from "@/lib/csrf";

export type User = {
  id: string;
  name: string;
  username: string;
  email: string;
  role: "admin" | "instructor" | "user";
  plan: "base" | "pro" | "plus" | "free_trial";
  avatarPreset?: number;
  equippedIcon?: string;
  equippedFrame?: string;
};

type AuthContextType = {
  user: User | null;
  loading: boolean;
  error: string | null;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Debug logs
  useEffect(() => {
    console.log('[AuthContext] loading:', loading, 'user:', user, 'error:', error);
  }, [loading, user, error]);

  const refreshUser = async () => {
    setLoading(true);
    setError(null);
    console.log('[AuthContext] refreshUser called');
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch("/api/auth/me", { credentials: "include", signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        setUser(await res.json());
      } else {
        setUser(null);
        setError("No autenticado o sesión expirada.");
      }
    } catch (e) {
      setUser(null);
      setError("Error de red o autenticación. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { 
        method: "POST", 
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() }
      });
      setUser(null);
      window.location.href = "/login";
    } catch (e) {
      console.error("Logout failed", e);
    }
  };

  useEffect(() => {
    void refreshUser();
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, logout, error }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
