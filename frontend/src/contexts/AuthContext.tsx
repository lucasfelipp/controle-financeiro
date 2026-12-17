import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { api } from "../lib/api";
import type { User } from "../types";

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  setup: (name: string, username: string, password: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({} as AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const token = localStorage.getItem("cf_token");
    if (!token) { setUser(null); return; }
    try {
      const r = await api.get<User>("/auth/me");
      setUser(r.data);
    } catch {
      setUser(null);
    }
  }

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  async function login(username: string, password: string) {
    const r = await api.post("/auth/login", { username, password });
    localStorage.setItem("cf_token", r.data.access_token);
    await refresh();
  }

  async function setup(name: string, username: string, password: string) {
    const r = await api.post("/auth/setup", { name, username, password });
    localStorage.setItem("cf_token", r.data.access_token);
    await refresh();
  }

  function logout() {
    localStorage.removeItem("cf_token");
    setUser(null);
  }

  return (
    <Ctx.Provider value={{ user, loading, login, setup, logout, refresh }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);