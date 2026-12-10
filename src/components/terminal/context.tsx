'use client';

/**
 * Terminal workspace context — the focused/selected token shared across
 * panels (Token Focus, Holders, Whale Feed, Liquidity, Risk).
 */

import * as React from 'react';
import type { TokenData } from '@/lib/types';

export interface TerminalContextValue {
  selectedToken: TokenData | null;
  selectToken: (token: TokenData | null) => void;
}

const TerminalContext = React.createContext<TerminalContextValue>({
  selectedToken: null,
  selectToken: () => undefined,
});

export function TerminalProvider({ children }: { children: React.ReactNode }) {
  const [selectedToken, setSelectedToken] = React.useState<TokenData | null>(null);
  const value = React.useMemo(
    () => ({ selectedToken, selectToken: setSelectedToken }),
    [selectedToken],
  );
  return <TerminalContext.Provider value={value}>{children}</TerminalContext.Provider>;
}

export function useTerminal(): TerminalContextValue {
  return React.useContext(TerminalContext);
}
