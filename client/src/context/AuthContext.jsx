import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, {
  clearStoredSession,
  getStoredToken,
  setStoredSession,
  setUnauthorizedHandler
} from '../api/client';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

const mapSupabaseUser = (sbUser) => {
  if (!sbUser) return null;
  const providers = Array.isArray(sbUser.app_metadata?.providers)
    ? sbUser.app_metadata.providers
    : [];
  const hasPassword =
    providers.includes('email') ||
    (providers.length === 0 && sbUser.app_metadata?.provider === 'email');

  return {
    id: sbUser.id,
    email: sbUser.email,
    full_name:
      sbUser.user_metadata?.full_name ||
      sbUser.user_metadata?.name ||
      null,
    avatar_url: sbUser.user_metadata?.avatar_url || null,
    provider: sbUser.app_metadata?.provider || 'email',
    providers,
    has_password: hasPassword
  };
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [session, setAuthSession] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearAuth = useCallback(() => {
    clearStoredSession();
    supabase?.auth.signOut({ scope: 'local' }).catch(() => {});
    setAuthSession(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearAuth);
    return () => setUnauthorizedHandler(null);
  }, [clearAuth]);

  const applySession = useCallback((nextSession, nextUser) => {
    if (nextSession) {
      setStoredSession(nextSession);
      setAuthSession(nextSession);
      // Sync email/OTP sessions into the shared Supabase client so both auth paths share one state
      if (supabase && nextSession.access_token && nextSession.refresh_token) {
        supabase.auth
          .setSession({
            access_token: nextSession.access_token,
            refresh_token: nextSession.refresh_token
          })
          .catch(() => {});
      }
    }
    if (nextUser) {
      setUser(nextUser);
    } else if (nextSession?.user) {
      setUser(mapSupabaseUser(nextSession.user));
    }
  }, []);

  const refreshUser = useCallback(async () => {
    let token = getStoredToken();

    if (supabase) {
      try {
        const { data } = await supabase.auth.getSession();
        if (data?.session) {
          setStoredSession(data.session);
          setAuthSession(data.session);
          token = data.session.access_token;
          setUser((prev) => prev || mapSupabaseUser(data.session.user));
        }
      } catch {
        // Fall through to stored token check
      }
    }

    if (!token) {
      setAuthSession(null);
      setUser(null);
      setLoading(false);
      return null;
    }

    // Avoid racing with /auth/callback which handles profile fetch + error display directly
    if (window.location.pathname === '/auth/callback') {
      setLoading(false);
      return null;
    }

    try {
      const { data } = await api.get('/auth/me');
      const fetchedUser = data?.data?.user || null;
      setUser(fetchedUser);
      return fetchedUser;
    } catch {
      clearStoredSession();
      setAuthSession(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Keep AuthProvider in sync with all Supabase auth events (PKCE callback, refresh, sign-out)
  useEffect(() => {
    if (!supabase) return undefined;

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_OUT') {
        clearStoredSession();
        setAuthSession(null);
        setUser(null);
        return;
      }

      if (nextSession) {
        setStoredSession(nextSession);
        setAuthSession(nextSession);
        setUser((prev) => {
          const mapped = mapSupabaseUser(nextSession.user);
          if (prev?.id === mapped?.id) {
            return {
              ...prev,
              ...mapped,
              full_name: mapped.full_name || prev.full_name || null
            };
          }
          return mapped;
        });
      }
    });

    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await api.post('/auth/logout', { scope: 'global' });
      }
    } catch {
      // Clear local session even if server token already expired
    } finally {
      clearAuth();
    }
  }, [clearAuth]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isAuthenticated: Boolean(user),
        setSession: applySession,
        setUser,
        refreshUser,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
