import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/layout/AppShell";
import { EmptyState, Panel, PlaceholderBlock, SectionHeader } from "@/components/common/panels";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/academy")({
  head: () => ({
    meta: [
      { title: "PZT AI Academy — Web3, DeFi & Risk Education" },
      {
        name: "description",
        content:
          "Structured crypto, forex, DeFi, LP and risk-management education with an AI mentor and a personal knowledge vault.",
      },
      { property: "og:title", content: "PZT AI Academy — Web3, DeFi & Risk Education" },
      {
        property: "og:description",
        content:
          "Courses, lessons, assessments, certificates and contextual AI explanations for Web3 markets.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AcademyPage,
});

const SUBJECTS = [
  ["Crypto fundamentals", "beginner"],
  ["Forex and macro context", "beginner"],
  ["DeFi and DEX mechanics", "intermediate"],
  ["Liquidity provision: AMM, CLMM, DLMM", "intermediate"],
  ["Impermanent loss and range strategy", "advanced"],
  ["Risk management", "intermediate"],
  ["Wallet security", "beginner"],
  ["Reading AI analysis critically", "advanced"],
] as const;

function AcademyPage() {
  return (
    <PageContainer
      eyebrow="PZT AI Academy"
      title="Learn the markets you operate in"
      description="Education is governed: every lesson has a source, curriculum, version and review date. The AI mentor teaches from approved material and never invents authoritative financial guidance."
      actions={<Badge variant="outline" className="border-gold/40 text-gold">Curriculum in preparation</Badge>}
    >
      <section aria-labelledby="progress" className="min-w-0">
        <SectionHeader
          id="progress"
          title="Your learning dashboard"
          description="Progress, achievements, badges and certificate status appear here once lessons are published."
        />
        <Panel as="div" className="mt-4">
          <EmptyState
            title="No learning activity yet"
            description="Course progress is recorded against your account, never estimated or simulated."
          />
        </Panel>
      </section>

      <section aria-labelledby="subjects" className="min-w-0">
        <SectionHeader
          id="subjects"
          title="Subjects"
          description="Each subject carries beginner, intermediate and advanced levels with examples, quizzes and risk warnings."
        />
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {SUBJECTS.map(([title, level]) => (
            <li key={title}>
              <Panel as="article" className="flex h-full min-w-0 flex-col gap-2">
                <p className="text-card-title">{title}</p>
                <p className="text-support text-muted-foreground capitalize">{level} level</p>
              </Panel>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid min-w-0 grid-cols-1 gap-[var(--space-section)] lg:grid-cols-2">
        <section aria-labelledby="mentor" className="min-w-0">
          <SectionHeader
            id="mentor"
            title="AI Mentor"
            description="Explains APR, APY, impermanent loss, concentrated liquidity, ranges, fees, volatility, smart-contract risk and exit conditions in context."
          />
          <Panel as="div" className="mt-4">
            <PlaceholderBlock
              title="Mentor not connected"
              note="Explanations are generated only once the governed knowledge base and AI service are connected."
              height="lg"
            />
          </Panel>
        </section>

        <section aria-labelledby="vault" className="min-w-0">
          <SectionHeader
            id="vault"
            title="My Knowledge Vault"
            description="Save AI explanations, lessons, research and risk insights for later study."
          />
          <Panel as="div" className="mt-4">
            <EmptyState
              title="Your vault is empty"
              description="Saved explanations from positions, Discover and the signal terminal collect here."
            />
          </Panel>
        </section>
      </div>

      <section aria-labelledby="certificates" className="min-w-0">
        <SectionHeader
          id="certificates"
          title="Certificates"
          description="Each certificate carries a unique ID, holder, level, issue date and a public verification reference. Certification is not a licence or legal authorisation to trade."
        />
        <Panel as="div" className="mt-4">
          <PlaceholderBlock
            title="Certificate issuance pending"
            note="Certificates are issued and verified by the backend only, against recorded assessment results and payment."
          />
        </Panel>
      </section>
    </PageContainer>
  );
}
