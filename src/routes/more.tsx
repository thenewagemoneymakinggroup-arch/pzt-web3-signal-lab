import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/layout/AppShell";
import { SavedViewsMenu } from "@/components/views/SavedViewsMenu";
import { Panel, PlaceholderBlock, SectionHeader } from "@/components/common/panels";
import { Link } from "@tanstack/react-router";
import { BarChart3, Bookmark } from "lucide-react";

export const Route = createFileRoute("/more")({
  head: () => ({
    meta: [
      { title: "More — PZT Web3 Signal Lab" },
      {
        name: "description",
        content:
          "Academy, referrals, subscription tiers and support structure for the PZT Web3 Signal Lab.",
      },
      { property: "og:title", content: "More — PZT Web3 Signal Lab" },
      {
        property: "og:description",
        content: "Supporting modules for the PZT Web3 Signal Lab workspace.",
      },
    ],
  }),
  component: MorePage,
});

const MODULES: [string, string][] = [
  ["Academy", "Structured Web3 and markets knowledge system."],
  ["Referrals", "Programme structure only; no payouts exist."],
  ["Subscription tiers", "Entitlement structure only; no billing enabled."],
  ["AI co-pilot", "Research assistant surface, not connected."],
  ["Multi-chain infrastructure", "Network coverage overview."],
  ["Support & legal", "Documentation, policies and contact."],
];

function MorePage() {
  return (
    <PageContainer
      eyebrow="More"
      title="Workspace modules"
      description="Placeholders for modules scheduled in later, explicitly authorised phases."
    >
      <div className="mb-4 flex flex-wrap justify-end gap-2">
        <SavedViewsMenu surface="More" />
      </div>
      <Panel as="section" className="mb-4 min-w-0">
        <SectionHeader
          title="Reports"
          description="Performance reporting whose filters and charts are saved into your applied view."
        />
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            to="/reports"
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 font-medium focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
          >
            <BarChart3 aria-hidden className="size-4" />
            Open reports
          </Link>
          <Link
            to="/views"
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 font-medium focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
          >
            <Bookmark aria-hidden className="size-4" />
            Views dashboard
          </Link>
        </div>
      </Panel>
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {MODULES.map(([title, note]) => (
          <Panel key={title} as="article" className="min-w-0">
            <SectionHeader title={title} />
            <div className="mt-4">
              <PlaceholderBlock title="Not yet available" note={note} height="sm" />
            </div>
          </Panel>
        ))}
      </div>
    </PageContainer>
  );
}
