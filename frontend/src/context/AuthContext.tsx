import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { setAuthToken } from "@/api/client";
import { login as loginRequest, register as registerRequest, fetchCurrentUser } from "@/api/auth";
import type { User } from "@/types";
import type { RegisterInput } from "@/api/auth";

const STORAGE_KEY = "erp_token";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(STORAGE_KEY));
  const [user, setUser] = useState<User | null>(null);
  // Starts true because on first mount, if a token exists, we need to
  // verify it (and load the user) before deciding whether to redirect to
  // /login - without this flag every page-refresh would flash the login
  // screen for a logged-in user.
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setAuthToken(token);
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    fetchCurrentUser()
      .then(setUser)
      .catch(() => {
        // Token expired or invalid - clear it so the user lands on /login.
        localStorage.removeItem(STORAGE_KEY);
        setToken(null);
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, [token]);

  async function login(email: string, password: string) {
    const { access_token } = await loginRequest(email, password);
    localStorage.setItem(STORAGE_KEY, access_token);
    setToken(access_token);
  }

  async function register(input: RegisterInput) {
    await registerRequest(input);
    // Registration doesn't return a token, so log in right after with the
    // same credentials rather than making the user type them twice.
    await login(input.email, input.password);
  }

  function logout() {
    localStorage.removeItem(STORAGE_KEY);
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
