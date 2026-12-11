import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { clearPasswordRecoveryFlag, passwordRecoveryPending, supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: any | null;
  isAdmin: boolean;
  isViewer: boolean;
  isApproved: boolean;
  loading: boolean;
  profileLoading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  passwordRecovery: boolean;
  clearPasswordRecovery: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isViewer, setIsViewer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(passwordRecoveryPending);
  const { toast } = useToast();

  const fetchProfile = async (userId: string) => {
    setProfileLoading(true);
    try {
      const [{ data: profileData }, { data: roles }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).single(),
        supabase.from('user_roles').select('role').eq('user_id', userId),
      ]);

      if (profileData) {
        setProfile(profileData);
        setIsAdmin(roles?.some((r) => r.role === 'admin') || false);
        setIsViewer(roles?.some((r) => r.role === 'viewer') || false);
      }
    } finally {
      setProfileLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  };

  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!mounted) return;

      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);

      if (session?.user) {
        setProfileLoading(true);
        fetchProfile(session.user.id);
      } else {
        setProfile(null);
        setIsAdmin(false);
        setIsViewer(false);
        setProfileLoading(false);
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'PASSWORD_RECOVERY') {
          setPasswordRecovery(true);
        }
        if (event === 'SIGNED_OUT') {
          clearPasswordRecoveryFlag();
          setPasswordRecovery(false);
        }
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);

        if (session?.user) {
          fetchProfile(session.user.id);
        } else {
          setProfile(null);
          setIsAdmin(false);
          setIsViewer(false);
          setProfileLoading(false);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    clearPasswordRecoveryFlag();
    setPasswordRecovery(false);
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    setIsAdmin(false);
    setIsViewer(false);
    setProfileLoading(false);
  };

  const clearPasswordRecovery = () => {
    clearPasswordRecoveryFlag();
    setPasswordRecovery(false);
  };

  const isApproved = profile?.status === 'approved';

  return (
    <AuthContext.Provider value={{ 
      user, 
      session, 
      profile, 
      isAdmin,
      isViewer,
      isApproved,
      loading,
      profileLoading,
      signOut,
      refreshProfile,
      passwordRecovery,
      clearPasswordRecovery,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}