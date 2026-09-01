import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/layout/AppShell";
import { SavedViewsMenu } from "@/components/views/SavedViewsMenu";
import { Panel, PlaceholderBlock, SectionHeader, StatusDot } from "@/components/common/panels";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/bot")({
  head: () => ({
    meta: [
      { title: "Bot & Risk Controls — PZT Web3 Signal Lab" },
      {
        name: "description",
        content:
          "Autonomy and risk control interface foundation. No autonomous or real-money trading is enabled.",
      },
      { property: "og:title", content: "Bot & Risk Controls — PZT Web3 Signal Lab" },
      {
        property: "og:description",
        content: "Risk and autonomy control structure for the PZT Web3 Signal Lab.",
      },
    ],
  }),
  component: BotPage,
});

const CONTROLS: [string, string][] = [
  ["Autonomous execution", "Disabled in this phase."],
  ["Signal-assisted alerts", "Planned notification layer."],
  ["Daily loss limit", "Risk parameter, not yet active."],
  ["Per-trade exposure cap", "Risk parameter, not yet active."],
];

function BotPage() {
  return (
    <PageContainer
      eyebrow="Bot"
      title="Autonomy & risk controls"
      description="Interface structure only. No trading logic, permissions or blockchain execution exist yet."
    >
      <div className="mb-4 flex flex-wrap justify-end gap-2">
        <SavedViewsMenu surface="Bot" />
      </div>
      <Alert>
        <AlertTitle>No autonomous trading is available</AlertTitle>
        <AlertDescription>
          Controls below are inert placeholders. Execution capability will only ship after audited,
          explicitly authorised phases.
        </AlertDescription>
      </Alert>

      <section aria-labelledby="controls" className="min-w-0">
        <SectionHeader
          id="controls"
          title="Control surface"
          description="Every control is disabled by design."
          action={<StatusDot tone="muted" label="Inactive" />}
        />
        <Panel as="div" className="mt-4">
          <ul className="flex flex-col divide-y divide-border">
            {CONTROLS.map(([name, note]) => (
              <li
                key={name}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <Label htmlFor={`ctl-${name}`} className="text-sm font-medium">
                    {name}
                  </Label>
                  <p className="text-support mt-1 text-muted-foreground">{note}</p>
                </div>
                <Switch id={`ctl-${name}`} disabled aria-describedby={undefined} />
              </li>
            ))}
          </ul>
        </Panel>
      </section>

      <section aria-labelledby="strategy" className="min-w-0">
        <SectionHeader id="strategy" title="Strategy workspace" />
        <Panel as="div" className="mt-4">
          <PlaceholderBlock
            title="Strategy configuration module"
            note="Future home of parameterised, user-authorised automation."
            height="lg"
          />
        </Panel>
      </section>
    </PageContainer>
  );
}
