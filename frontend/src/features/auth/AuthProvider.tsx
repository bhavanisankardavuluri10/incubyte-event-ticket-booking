import { useEffect, useState, type ReactNode } from "react";
import {
  api,
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from "../../lib/api";
import type { User } from "../../types/api";
import { AuthContext } from "./auth-context";

type AuthResponse = {
  accessToken: string;
  user: User;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(getAccessToken()));

  useEffect(() => {
    let isCurrent = true;
    const token = getAccessToken();
    if (!token) {
      return () => {
        isCurrent = false;
      };
    }

    void api
      .get<{ user: User }>("/auth/me")
      .then(({ user: currentUser }) => {
        if (isCurrent) setUser(currentUser);
      })
      .catch(() => {
        clearAccessToken();
        if (isCurrent) setUser(null);
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  async function login(email: string, password: string): Promise<void> {
    const result = await api.post<AuthResponse>("/auth/login", {
      email,
      password,
    });
    setAccessToken(result.accessToken);
    setUser(result.user);
  }

  async function register(
    name: string,
    email: string,
    password: string,
  ): Promise<void> {
    await api.post<{ user: User }>("/auth/register", { name, email, password });
  }

  async function verifyEmail(email: string, code: string): Promise<void> {
    await api.post<{ verified: true }>("/auth/verify-email", { email, code });
  }

  function logout(): void {
    clearAccessToken();
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, register, verifyEmail, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
