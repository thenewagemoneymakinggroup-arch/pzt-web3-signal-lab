import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/layout/AppShell";
import { SavedViewsMenu } from "@/components/views/SavedViewsMenu";
import { Panel, PlaceholderBlock, SectionHeader } from "@/components/common/panels";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/discover")({
  head: () => ({
    meta: [
      { title: "Discover — PZT Web3 Signal Lab" },
      {
        name: "description",
        content:
          "Crypto, forex and liquidity intelligence research surfaces for the PZT Web3 Signal Lab.",
      },
      { property: "og:title", content: "Discover — PZT Web3 Signal Lab" },
      {
        property: "og:description",
        content: "Research and market intelligence structure for the PZT Web3 Signal Lab.",
      },
    ],
  }),
  component: DiscoverPage,
});

const SECTIONS = [
  { id: "crypto", label: "Crypto", note: "Multi-chain asset and sector analysis." },
  { id: "forex", label: "Forex", note: "Macro and currency-pair intelligence." },
  { id: "liquidity", label: "Liquidity", note: "Depth, flow and venue liquidity intelligence." },
];

function DiscoverPage() {
  return (
    <PageContainer
      eyebrow="Discover"
      title="Market intelligence"
      description="Research architecture only. No data provider is connected in this phase."
    >
      <div className="mb-4 flex flex-wrap justify-end gap-2">
        <SavedViewsMenu surface="Discover" />
      </div>
      <Tabs defaultValue="crypto" className="min-w-0">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 p-1">
          {SECTIONS.map((s) => (
            <TabsTrigger key={s.id} value={s.id} className="min-h-10 px-4">
              {s.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {SECTIONS.map((s) => (
          <TabsContent key={s.id} value={s.id} className="mt-4 min-w-0">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Panel as="div">
                <SectionHeader title={`${s.label} overview`} description={s.note} />
                <div className="mt-4">
                  <PlaceholderBlock title="Chart container" note="Resizes to its container width." height="lg" />
                </div>
              </Panel>
              <Panel as="div">
                <SectionHeader title="Screener" description="Filterable research table planned." />
                <div className="mt-4">
                  <PlaceholderBlock title="Screener module" height="lg" />
                </div>
              </Panel>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </PageContainer>
  );
}
