import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  authApi,
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  registerUnauthorizedHandler,
  setStoredAuth,
} from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  const clearSession = useCallback(() => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(clearSession);
    return () => registerUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    const verifyToken = async () => {
      const currentToken = getStoredToken();
      if (!currentToken) {
        if (active) setLoading(false);
        return;
      }
      try {
        const res = await authApi.getMe();
        if (active && res.data?.user) {
          setUser(res.data.user);
          setStoredAuth(currentToken, res.data.user);
        }
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setLoading(false);
      }
    };
    verifyToken();
    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    const { token: newToken, user: loggedUser } = res.data;
    setStoredAuth(newToken, loggedUser);
    setToken(newToken);
    setUser(loggedUser);
    return loggedUser;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    const { token: newToken, user: createdUser } = res.data;
    setStoredAuth(newToken, createdUser);
    setToken(newToken);
    setUser(createdUser);
    return createdUser;
  };

  const logout = async () => {
    try {
      if (getStoredToken()) {
        await authApi.logout();
      }
    } catch {
      // Clear local session regardless of server response
    } finally {
      clearSession();
    }
  };

  const updateUserState = (updatedUser) => {
    setUser(updatedUser);
    setStoredAuth(getStoredToken(), updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
