import { ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useWallet } from "@/components/wallet/wallet-context";
import { StatusDot } from "@/components/common/panels";

const PLANNED_WALLETS = ["Browser wallet (EVM)", "WalletConnect", "Solana wallet", "Hardware wallet"];

export function WalletButton() {
  const { status, connect } = useWallet();

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-10 gap-2 border-gold/40 text-foreground">
          <Wallet aria-hidden className="size-4 shrink-0" />
          <span className="hidden sm:inline">Connect wallet</span>
          <span className="sr-only sm:hidden">Connect wallet</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-section-title">Non-custodial wallet</DialogTitle>
          <DialogDescription>
            No wallet is connected. Wallet adapters are not yet enabled in this foundation build.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div className="rounded-lg border border-border bg-elevated/50 p-3">
            <StatusDot tone="muted" label="Status: no wallet connected" />
          </div>

          <ul className="flex flex-col gap-2">
            {PLANNED_WALLETS.map((name) => (
              <li key={name}>
                <Button
                  variant="secondary"
                  onClick={connect}
                  className="h-11 w-full justify-between"
                >
                  <span className="truncate">{name}</span>
                  <span className="text-label shrink-0 text-muted-foreground">Planned</span>
                </Button>
              </li>
            ))}
          </ul>

          {status === "unavailable" ? (
            <p role="status" className="text-support text-warning">
              Wallet connectivity is not available yet. It will be enabled in a later, audited
              phase.
            </p>
          ) : null}

          <p className="text-support flex items-start gap-2 text-muted-foreground">
            <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-positive" />
            PZT never requests seed phrases or private keys, and never takes custody of assets.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
