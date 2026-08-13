import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

/**
 * Wallet state architecture placeholder.
 * No wallet adapters, no keys, no balances, no chain calls.
 * Future non-custodial adapters plug into `connect`.
 */
export type WalletStatus = "disconnected" | "unavailable";

export type WalletState = {
  status: WalletStatus;
  address: string | null;
  chain: string | null;
  connect: () => void;
  disconnect: () => void;
};

const WalletContext = createContext<WalletState | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<WalletStatus>("disconnected");

  const connect = useCallback(() => setStatus("unavailable"), []);
  const disconnect = useCallback(() => setStatus("disconnected"), []);

  const value = useMemo<WalletState>(
    () => ({ status, address: null, chain: null, connect, disconnect }),
    [status, connect, disconnect],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletState {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used within a WalletProvider");
  return ctx;
}
