'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import type { TokenData } from '@/lib/types';

interface AppContextValue {
  /** True when the global Quick Swap modal is open */
  swapModalOpen: boolean;
  /** Token to pre-fill in the swap modal; null = open with no pre-selection */
  selectedToken: TokenData | null;
  openSwapModal: (token?: TokenData | null) => void;
  closeSwapModal: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [swapModalOpen, setSwapModalOpen] = useState(false);
  const [selectedToken, setSelectedToken] = useState<TokenData | null>(null);

  const openSwapModal = useCallback((token: TokenData | null = null) => {
    setSelectedToken(token);
    setSwapModalOpen(true);
  }, []);

  const closeSwapModal = useCallback(() => {
    setSwapModalOpen(false);
    setSelectedToken(null);
  }, []);

  return (
    <AppContext.Provider value={{ swapModalOpen, selectedToken, openSwapModal, closeSwapModal }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
