import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/layout/AppShell";
import { SavedViewsMenu } from "@/components/views/SavedViewsMenu";
import { Panel, PlaceholderBlock, SectionHeader, StatusDot } from "@/components/common/panels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useWallet } from "@/components/wallet/wallet-context";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Account — PZT Web3 Signal Lab" },
      {
        name: "description",
        content:
          "Profile, connected wallets, preferences and security structure for the PZT Web3 Signal Lab.",
      },
      { property: "og:title", content: "Account — PZT Web3 Signal Lab" },
      {
        property: "og:description",
        content: "Account, wallet and security foundation for the PZT Web3 Signal Lab.",
      },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { status, connect } = useWallet();

  return (
    <PageContainer
      eyebrow="Account"
      title="Account & security"
      description="Interface structure only. Authentication, storage and permissions are not yet implemented."
    >
      <div className="mb-4 flex flex-wrap justify-end gap-2">
        <SavedViewsMenu surface="Account" />
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-[var(--space-section)] lg:grid-cols-2">
        <section aria-labelledby="profile" className="min-w-0">
          <SectionHeader id="profile" title="Profile" description="Not yet persisted anywhere." />
          <Panel as="div" className="mt-4">
            <form className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0 flex flex-col gap-2">
                <Label htmlFor="display-name">Display name</Label>
                <Input id="display-name" name="display-name" className="h-11" autoComplete="name" />
              </div>
              <div className="min-w-0 flex flex-col gap-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" className="h-11" autoComplete="email" />
              </div>
              <div className="min-w-0 flex flex-col gap-2 sm:col-span-2">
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
                <Button type="button" variant="secondary" className="h-11 w-full sm:w-auto" disabled>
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
            description="Non-custodial. PZT never stores keys or seed phrases."
            action={<StatusDot tone="muted" label="None connected" />}
          />
          <Panel as="div" className="mt-4 flex flex-col gap-4">
            <div className="rounded-lg border border-dashed border-border-strong bg-elevated/40 px-4 py-6 text-center">
              <p className="text-card-title">No wallet connected</p>
              <p className="text-support mt-1 text-muted-foreground">
                Wallet adapters ship in a later phase.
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

      <div className="grid min-w-0 grid-cols-1 gap-[var(--space-section)] md:grid-cols-2 xl:grid-cols-4">
        {([
          ["Security", "Sessions, device review and recovery."],
          ["Notifications", "Delivery channels and thresholds."],
          ["Data export", "Portable account and activity export."],
          ["Autonomy controls", "Explicit, revocable permissions."],
        ] as const).map(([title, note]) => (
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
