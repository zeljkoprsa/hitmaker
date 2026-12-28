import { Session, User } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { initialAuthLink, isSupabaseConfigured, supabase } from '../lib/supabase';
import { AuthLink } from '../utils/authLink';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  /** False when auth is bypassed (local dev), because the mock user has no
   *  real Supabase identity, or when Supabase isn't configured. */
  cloudSyncEnabled: boolean;
  /** Set while the app is open from a password-reset email. */
  authLink: AuthLink;
  clearAuthLink: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const BYPASS_AUTH = import.meta.env.REACT_APP_BYPASS_AUTH === 'true';

const mockUser: User = {
  id: 'local-dev-user',
  email: 'dev@local.test',
  created_at: '2024-01-01T00:00:00.000Z',
  app_metadata: {},
  user_metadata: {},
  aud: 'authenticated',
  role: 'authenticated',
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(BYPASS_AUTH ? mockUser : null);
  const [loading, setLoading] = useState(!BYPASS_AUTH);
  const [authLink, setAuthLink] = useState<AuthLink>(initialAuthLink);
  const navigate = useNavigate();

  useEffect(() => {
    if (BYPASS_AUTH) return;

    // Check active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // Listen for changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const clearAuthLink = useCallback(() => {
    setAuthLink(null);
    // Drop /reset-password and any error fragment, so a reload starts clean
    navigate('/', { replace: true });
  }, [navigate]);

  const signOut = async () => {
    if (BYPASS_AUTH) return;
    await supabase.auth.signOut();
  };

  const value = {
    session,
    user,
    loading,
    cloudSyncEnabled: isSupabaseConfigured && !BYPASS_AUTH,
    authLink,
    clearAuthLink,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
