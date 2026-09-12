import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/layout/AppShell";
import { EmptyState, Panel, SectionHeader, StatusDot } from "@/components/common/panels";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const Route = createFileRoute("/picks")({
  head: () => ({
    meta: [
      { title: "PZT Picks — AI-Identified Market Opportunities" },
      {
        name: "description",
        content:
          "AI-identified market opportunities with research, on-chain context, risk information, reasoning and timestamps. No guarantees, no hype.",
      },
      { property: "og:title", content: "PZT Picks — AI-Identified Market Opportunities" },
      {
        property: "og:description",
        content:
          "Research-backed market opportunities with entry zones, risk analysis and AI reasoning.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PicksPage,
});

const FIELDS = [
  "Coin",
  "Market information",
  "Entry / buy zone",
  "Target where appropriate",
  "AI rationale",
  "Risk",
  "Volume",
  "Liquidity",
  "Wallet activity where available",
  "Timestamp",
  "Status",
] as const;

function PicksPage() {
  return (
    <PageContainer
      eyebrow="PZT Picks"
      title="AI-identified market opportunities"
      description="A dedicated opportunity section, separate from Discover and from DeFi pool discovery. Each pick is research, data, risk and reasoning — never a promise."
      actions={<StatusDot tone="warning" label="Data sources not connected" />}
    >
      <Alert>
        <AlertTitle>No guaranteed outcome</AlertTitle>
        <AlertDescription>
          Picks are opportunities identified from market and on-chain data. Nothing here guarantees a
          profit, a target or a return. Blockchain, gas, DEX and protocol fees may apply; PZT charges
          no additional transaction fee under the current model.
        </AlertDescription>
      </Alert>

      <section aria-labelledby="picks-list" className="min-w-0">
        <SectionHeader
          id="picks-list"
          title="Current picks"
          description="Watch, track or deploy. Deploying always runs through amount, exit parameters, AI review, risk, trade-offs, your approval and your own wallet."
        />
        <Panel as="div" className="mt-4">
          <EmptyState
            title="No picks published"
            description="Picks appear only when generated from connected market, on-chain and research sources. Nothing is fabricated to fill this space."
          />
        </Panel>
      </section>

      <section aria-labelledby="picks-fields" className="min-w-0">
        <SectionHeader
          id="picks-fields"
          title="What every pick will show"
          description="A fixed, auditable structure so picks can be compared consistently."
        />
        <Panel as="div" className="mt-4">
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {FIELDS.map((field) => (
              <li
                key={field}
                className="min-w-0 truncate rounded-lg border border-border bg-elevated/40 px-3 py-2 text-sm"
              >
                {field}
              </li>
            ))}
          </ul>
        </Panel>
      </section>
    </PageContainer>
  );
}
