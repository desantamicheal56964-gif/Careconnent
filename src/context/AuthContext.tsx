import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ensureSupabaseClient, isSupabaseConfigured } from '../lib/supabase';

interface AuthContextValue {
  loading: boolean;
  supabaseReady: boolean;
  inquiryModalOpen: boolean;
  openInquiryModal: () => void;
  closeInquiryModal: () => void;
  retrySupabaseConfig: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState<boolean>(true);
  const [supabaseReady, setSupabaseReady] = useState<boolean>(isSupabaseConfigured);
  const [inquiryModalOpen, setInquiryModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void ensureSupabaseClient().then((client) => {
      if (cancelled) return;
      setSupabaseReady(Boolean(client));
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const retrySupabaseConfig = useCallback(async (): Promise<boolean> => {
    const client = await ensureSupabaseClient();
    const ready = Boolean(client);
    setSupabaseReady(ready);
    return ready;
  }, []);

  const openInquiryModal = useCallback(() => {
    setInquiryModalOpen(true);
  }, []);

  const closeInquiryModal = useCallback(() => {
    setInquiryModalOpen(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        loading,
        supabaseReady,
        inquiryModalOpen,
        openInquiryModal,
        closeInquiryModal,
        retrySupabaseConfig,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
