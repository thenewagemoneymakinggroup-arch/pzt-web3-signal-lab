import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/layout/AppShell";
import { SavedViewsMenu } from "@/components/views/SavedViewsMenu";
import { Panel, PlaceholderBlock, SectionHeader, StatusDot } from "@/components/common/panels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWallet } from "@/components/wallet/wallet-context";
import { AcademyLeaderboard } from "@/components/academy/AcademyLeaderboard";
import { LearnerProgressPanel } from "@/components/academy/LearnerProgressPanel";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile & Security — PZT Web3 Signal Lab" },
      {
        name: "description",
        content:
          "Profile details, subscription tier, entitlements, connected non-custodial wallets, certificate status and security for the PZT Web3 Signal Lab.",
      },
      { property: "og:title", content: "Profile & Security — PZT Web3 Signal Lab" },
      {
        property: "og:description",
        content: "Account, wallet, entitlement and security centre for the PZT Web3 Signal Lab.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { status, connect } = useWallet();

  return (
    <PageContainer
      eyebrow="Profile"
      title="Profile & security"
      description="Your account, subscription state, entitlements, certificate status and connected wallets. Subscription and entitlement state is always read from the backend."
    >
      <div className="mb-4 flex flex-wrap justify-end gap-2">
        <SavedViewsMenu surface="Profile" />
      </div>

      <section aria-labelledby="subscription" className="min-w-0">
        <SectionHeader
          id="subscription"
          title="Subscription & entitlements"
          description="Tier controls quantity and capacity only. The professional AI experience is identical on every paid tier."
          action={<StatusDot tone="muted" label="Billing not enabled" />}
        />
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(
            [
              ["Current tier", "—", "Read from the backend"],
              ["AI research remaining", "—", "Counted server-side per window"],
              ["LP capacity remaining", "—", "Counted server-side per day"],
              ["Certificate status", "—", "Execution gate, $20 fee"],
            ] as const
          ).map(([label, value, hint]) => (
            <Panel key={label} as="div" className="flex min-h-24 flex-col justify-between gap-2">
              <p className="text-label text-muted-foreground">{label}</p>
              <div>
                <p className="text-figure">{value}</p>
                <p className="text-support mt-1 text-muted-foreground">{hint}</p>
              </div>
            </Panel>
          ))}
        </div>
      </section>

      <div className="grid min-w-0 grid-cols-1 gap-[var(--space-section)] lg:grid-cols-2">
        <section aria-labelledby="profile-details" className="min-w-0">
          <SectionHeader
            id="profile-details"
            title="Profile details"
            description="Not yet persisted anywhere."
          />
          <Panel as="div" className="mt-4">
            <form className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-2">
                <Label htmlFor="display-name">Display name</Label>
                <Input id="display-name" name="display-name" className="h-11" autoComplete="name" />
              </div>
              <div className="flex min-w-0 flex-col gap-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" className="h-11" autoComplete="email" />
              </div>
              <div className="flex min-w-0 flex-col gap-2 sm:col-span-2">
                <Label htmlFor="base-currency">Reporting currency</Label>
                <Select>
                  <SelectTrigger id="base-currency" className="h-11 w-full">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="usd">USD</SelectItem>
                    <SelectItem value="eur">EUR</SelectItem>
                    <SelectItem value="ngn">NGN</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-11 w-full sm:w-auto"
                  disabled
                >
                  Save (not connected)
                </Button>
              </div>
            </form>
          </Panel>
        </section>

        <section aria-labelledby="wallets" className="min-w-0">
          <SectionHeader
            id="wallets"
            title="Connected wallets"
            description="Non-custodial. PZT never asks for and never stores a seed phrase, private key or wallet password."
            action={<StatusDot tone="muted" label="None connected" />}
          />
          <Panel as="div" className="mt-4 flex flex-col gap-4">
            <div className="rounded-lg border border-dashed border-border-strong bg-elevated/40 px-4 py-6 text-center">
              <p className="text-card-title">No wallet connected</p>
              <p className="text-support mt-1 text-muted-foreground">
                Wallet adapters ship in a later phase. Your wallet remains the execution wallet at
                all times.
              </p>
              <Button onClick={connect} className="mt-4 h-11 w-full sm:w-auto" variant="outline">
                Connect wallet
              </Button>
              {status === "unavailable" ? (
                <p role="status" className="text-support mt-3 text-warning">
                  Wallet connectivity is not available yet.
                </p>
              ) : null}
            </div>
          </Panel>
        </section>
      </div>

      <LearnerProgressPanel />

      <AcademyLeaderboard />

      <div className="grid min-w-0 grid-cols-1 gap-[var(--space-section)] md:grid-cols-3">
        {(
          [
            ["Security", "Sessions, devices, 2FA and recovery."],
            ["Referrals", "Referral records come from the backend ledger."],
            ["Account statistics", "Recorded activity only; never estimated."],
          ] as const
        ).map(([title, note]) => (
          <section key={title} className="min-w-0">
            <SectionHeader title={title} />
            <div className="mt-4">
              <PlaceholderBlock title={title} note={note} height="sm" />
            </div>
          </section>
        ))}
      </div>
    </PageContainer>
  );
}
