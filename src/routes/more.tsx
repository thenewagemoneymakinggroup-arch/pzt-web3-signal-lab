import { createFileRoute, Link } from "@tanstack/react-router";
import { BarChart3, Bookmark, GraduationCap } from "lucide-react";
import { PageContainer } from "@/components/layout/AppShell";
import { Panel, PlaceholderBlock, SectionHeader } from "@/components/common/panels";

export const Route = createFileRoute("/more")({
  head: () => ({
    meta: [
      { title: "More — Subscription, Academy & Support" },
      {
        name: "description",
        content:
          "Subscription management, PZT AI Academy, notifications, security, reports, saved views and support for the PZT Web3 Signal Lab.",
      },
      { property: "og:title", content: "More — Subscription, Academy & Support" },
      {
        property: "og:description",
        content: "Secondary modules and support for the PZT Web3 Signal Lab workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MorePage,
});

/**
 * Secondary functionality only. Anything that lives in primary navigation
 * (positions, discovery, PZT AI, picks, profile) is deliberately not repeated
 * here.
 */
const MODULES: [string, string][] = [
  ["Subscription management", "Tier, renewal, upgrade and cancellation, read from the backend."],
  ["Subscription tiers", "MVP tiers and their capacity limits."],
  ["Telegram", "Optional alert channel."],
  ["Notifications", "Delivery channels, history and preferences."],
  ["Security & 2FA", "Password, two-factor and device review."],
  ["Support, FAQ & documentation", "Guides, policies and contact."],
  ["Global Pool information", "Programme architecture; no payouts exist yet."],
];

const LINKS = [
  { to: "/academy", label: "PZT AI Academy", icon: GraduationCap },
  { to: "/learn", label: "Learner portal", icon: GraduationCap },
  { to: "/reports", label: "Open reports", icon: BarChart3 },
  { to: "/views", label: "Views dashboard", icon: Bookmark },
] as const;

function MorePage() {
  return (
    <PageContainer
      eyebrow="More"
      title="Secondary modules"
      description="Subscription, education, notifications, security and support. Modules marked as not available are structural until the relevant services are connected."
    >
      <Panel as="section" className="min-w-0">
        <SectionHeader
          title="Quick links"
          description="Academy is also reachable from the floating Academy button on every screen."
        />
        <div className="mt-4 flex flex-wrap gap-2">
          {LINKS.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 font-medium focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
            >
              <Icon aria-hidden className="size-4" />
              {label}
            </Link>
          ))}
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
