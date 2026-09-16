import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/layout/AppShell";
import { PztAiChat } from "@/components/ai/PztAiChat";
import { SavedViewsMenu } from "@/components/views/SavedViewsMenu";
import {
  EmptyState,
  Panel,
  PlaceholderBlock,
  SectionHeader,
  StatusDot,
} from "@/components/common/panels";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/pzt-ai")({
  head: () => ({
    meta: [
      { title: "PZT AI — Autonomous LP & Copy LP" },
      {
        name: "description",
        content:
          "The PZT AI department: rule-bound Autonomous LP and wallet-tracking Copy LP, both non-custodial and user-authorised.",
      },
      { property: "og:title", content: "PZT AI — Autonomous LP & Copy LP" },
      {
        property: "og:description",
        content:
          "Autonomous liquidity provision and copy liquidity provision under explicit user authorisation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PztAiPage,
});

/** Autonomous LP is delivered in three explicit maturity phases. */
const PHASES = [
  ["Phase 1 — AI assisted", "The AI recommends, you approve and sign every action.", "Current"],
  ["Phase 2 — Rule bound", "You set explicit rules; the system may act only inside them.", "Planned"],
  [
    "Phase 3 — Advanced autonomy",
    "Enabled only after security, compliance, operational and risk maturity.",
    "Not active",
  ],
] as const;

const AUTONOMOUS_SETTINGS = [
  ["Total authorised capital", "Never exceeded, and revocable at any time."],
  ["Daily allowance", "Upper bound on capital deployed per day."],
  ["Maximum per pool", "Concentration limit for a single pool."],
  ["Maximum simultaneous pools", "Bounded by your subscription capacity."],
  ["Operating mode and frequency", "How often the AI may evaluate opportunities."],
  ["Pool and coin characteristics", "Constraints the AI must respect when selecting."],
] as const;

function PztAiPage() {
  return (
    <PageContainer
      eyebrow="PZT AI"
      title="AI intelligence & automation"
      description="Two separate functions: Autonomous LP and Copy LP. Both are non-custodial — execution always happens from your own connected wallet."
      actions={<SavedViewsMenu surface="PZT AI" />}
    >
      <Alert>
        <AlertTitle>Nothing executes without your authorisation</AlertTitle>
        <AlertDescription>
          Controls are structural until the backend, risk engine and wallet services are connected.
          PZT never takes custody and never asks for a seed phrase, private key or wallet password.
        </AlertDescription>
      </Alert>

      <section aria-labelledby="pzt-ai-chat" className="min-w-0">
        <SectionHeader
          id="pzt-ai-chat"
          title="Ask PZT AI"
          description="Questions on DeFi, crypto, forex, liquidity provision and risk, answered with your own Positions and Discover selection. Never a price prediction, never financial advice."
        />
        <Panel as="div" className="mt-4">
          <PztAiChat
            suggestions={[
              "Summarise my open positions",
              "What risks should I watch in the pool I selected?",
              "Explain how Copy LP differs from Autonomous LP",
            ]}
          />
        </Panel>
      </section>

      <Tabs defaultValue="autonomous" className="min-w-0">
        <TabsList aria-label="PZT AI functions" className="w-full max-w-full overflow-x-auto">
          <TabsTrigger value="autonomous" className="min-h-11 flex-1">
            Autonomous LP
          </TabsTrigger>
          <TabsTrigger value="copy" className="min-h-11 flex-1">
            Copy LP
          </TabsTrigger>
        </TabsList>

        <TabsContent value="autonomous" className="mt-6 flex flex-col gap-[var(--space-section)]">
          <section aria-labelledby="autonomy-phases" className="min-w-0">
            <SectionHeader
              id="autonomy-phases"
              title="Maturity phases"
              description="The current phase is always stated plainly. No later phase is presented as operational before it is."
            />
            <ul className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
              {PHASES.map(([title, note, state]) => (
                <li key={title}>
                  <Panel as="article" className="flex h-full min-w-0 flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-card-title min-w-0">{title}</p>
                      <Badge variant="outline" className="shrink-0 border-gold/40 text-gold">
                        {state}
                      </Badge>
                    </div>
                    <p className="text-support text-muted-foreground">{note}</p>
                  </Panel>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="autonomy-master" className="min-w-0">
            <SectionHeader
              id="autonomy-master"
              title="Authorisation"
              description="A single on/off switch, plus the limits the AI must operate within. Settings persist until you change them."
              action={<StatusDot tone="muted" label="Off" />}
            />
            <Panel as="div" className="mt-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border pb-4">
                <div className="min-w-0">
                  <Label htmlFor="autonomous-lp" className="text-sm font-medium">
                    Autonomous LP
                  </Label>
                  <p className="text-support mt-1 text-muted-foreground">
                    Turning this on never grants custody or unlimited spending.
                  </p>
                </div>
                <Switch id="autonomous-lp" disabled />
              </div>
              <ul className="flex flex-col divide-y divide-border">
                {AUTONOMOUS_SETTINGS.map(([name, note]) => (
                  <li
                    key={name}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{name}</p>
                      <p className="text-support mt-1 text-muted-foreground">{note}</p>
                    </div>
                    <StatusDot tone="muted" label="Not set" />
                  </li>
                ))}
              </ul>
            </Panel>
          </section>

          <section aria-labelledby="autonomy-audit" className="min-w-0">
            <SectionHeader
              id="autonomy-audit"
              title="Decision history"
              description="Every autonomous action records what was researched, why the pool, range and entry were chosen, why an exit or rebalance happened, the outcome, the risk and the lesson."
            />
            <Panel as="div" className="mt-4">
              <EmptyState
                title="No autonomous activity"
                description="History is written from authoritative records only — never reconstructed or estimated."
              />
            </Panel>
          </section>
        </TabsContent>

        <TabsContent value="copy" className="mt-6 flex flex-col gap-[var(--space-section)]">
          <section aria-labelledby="copy-tracking" className="min-w-0">
            <SectionHeader
              id="copy-tracking"
              title="Wallet tracking"
              description="Track wallets and their LP activity, and get alerts on new positions. Copying uses your own capital, your own limits and your own wallet."
              action={<StatusDot tone="warning" label="On-chain data not connected" />}
            />
            <Panel as="div" className="mt-4">
              <EmptyState
                title="No tracked wallets"
                description="Add wallets to follow once on-chain data services are connected."
              />
            </Panel>
          </section>

          <section aria-labelledby="copy-flow" className="min-w-0">
            <SectionHeader
              id="copy-flow"
              title="Copy review"
              description="Before you copy anything, you see the source action, pool, network, available history, risks and trade-offs, plus an AI explanation. Copying a wallet never guarantees the same result."
            />
            <Panel as="div" className="mt-4">
              <PlaceholderBlock
                title="Copy review flow"
                note="Approval and wallet signing steps mount here once wallet services are connected."
                height="lg"
              />
            </Panel>
          </section>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
