import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bookmark, History } from "lucide-react";
import { toast } from "sonner";
import { PageContainer } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { SavedViewsMenu } from "@/components/views/SavedViewsMenu";
import { ViewHistoryDialog, type HistoryEntry } from "@/components/views/ViewHistoryDialog";
import { Panel, PlaceholderBlock, SectionHeader } from "@/components/common/panels";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_DEFI,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_REPORT,
  usePositionsViewPrefs,
  type ReportChart,
  type ReportMetric,
  type ReportSettings,
  type ReportTimeframe,
  type SavedView,
} from "@/lib/positions-view-prefs";
import { useSavedViewsSync } from "@/lib/saved-views-sync";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Reports — PZT Web3 Signal Lab" },
      {
        name: "description",
        content:
          "Performance and exposure report structure for the PZT Web3 Signal Lab, with saved views that reapply automatically.",
      },
      { property: "og:title", content: "Reports — PZT Web3 Signal Lab" },
      {
        property: "og:description",
        content:
          "Report filters and charts saved into your views, reapplied every time you reopen the page.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReportsPage,
});

const TIMEFRAMES: { value: ReportTimeframe; label: string }[] = [
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
];

const CHARTS: { value: ReportChart; label: string }[] = [
  { value: "line", label: "Line" },
  { value: "area", label: "Area" },
  { value: "bars", label: "Bars" },
];

const METRICS: { value: ReportMetric; label: string }[] = [
  { value: "pnl", label: "Unrealised P/L" },
  { value: "exposure", label: "Net exposure" },
  { value: "volume", label: "Traded volume" },
];

const labelOf = <T extends string>(list: { value: T; label: string }[], value: T) =>
  list.find((item) => item.value === value)?.label ?? value;

/**
 * Report surface. Its filters and chart choice live inside the applied saved view,
 * so they save automatically as you change them and reapply the next time the
 * page (or that view) is opened — on any device signed in to the same account.
 */
function ReportsPage() {
  const { prefs, setPrefs, hydrated } = usePositionsViewPrefs();
  useSavedViewsSync(prefs, setPrefs, hydrated);
  const appliedView = prefs.savedViews.find((v) => v.id === prefs.activeViewId) ?? null;
  const [status, setStatus] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reopening from history restores the whole view — filters, columns and report
  // settings — and marks it applied everywhere it is listed.
  const reopenFromHistory = (entry: HistoryEntry) => {
    const view = entry.view;
    setPrefs((prev) => {
      const exists = prev.savedViews.some((v) => v.id === view.id);
      return {
        ...prev,
        sortKey: view.sortKey,
        sortDir: view.sortDir,
        statusFilter: view.statusFilter,
        search: view.search,
        hiddenColumns: view.hiddenColumns,
        columnOrder: view.columnOrder,
        activeViewId: view.id,
        lastAppliedViewName: view.name,
        savedViews: exists
          ? prev.savedViews.map((v) =>
              v.id === view.id ? { ...v, ...view, lastAppliedAt: Date.now() } : v,
            )
          : [...prev.savedViews, { ...view, lastAppliedAt: Date.now() }],
      };
    });
    setStatus(`Reopened “${view.name}” from history. Its report settings are applied again.`);
    toast.success(`Reopened “${view.name}”`);
  };

  const report: ReportSettings = appliedView?.report ?? DEFAULT_REPORT;

  // Auto-save: any change is written straight back into the applied saved view.
  const update = (patch: Partial<ReportSettings>) => {
    const next = { ...report, ...patch };
    if (!appliedView) {
      setStatus("Apply a saved view first so these report settings can be saved into it.");
      return;
    }
    setPrefs((prev) => ({
      ...prev,
      savedViews: prev.savedViews.map((v) =>
        v.id === appliedView.id ? { ...v, report: next } : v,
      ),
    }));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setStatus(`Report settings saved into “${appliedView.name}”.`);
    }, 400);
  };

  // Saves the current report settings as their own view, so reports reapply the
  // same way Positions views do.
  const saveReport = () => {
    const base = `Report · ${labelOf(TIMEFRAMES, report.timeframe)} · ${labelOf(METRICS, report.metric)}`;
    const taken = new Set(prefs.savedViews.map((v) => v.name));
    let name = base;
    for (let n = 2; taken.has(name); n += 1) name = `${base} (${n})`;
    const view: SavedView = {
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}`,
      name,
      description: `${labelOf(CHARTS, report.chart)} chart of ${labelOf(METRICS, report.metric)} over ${labelOf(TIMEFRAMES, report.timeframe)}.`,
      sortKey: prefs.sortKey,
      sortDir: prefs.sortDir,
      statusFilter: prefs.statusFilter,
      search: prefs.search,
      hiddenColumns: prefs.hiddenColumns,
      columnOrder: prefs.columnOrder,
      pinned: false,
      lastAppliedAt: Date.now(),
      report,
      defi: appliedView?.defi ?? DEFAULT_DEFI,
    };
    setPrefs((prev) => ({
      ...prev,
      savedViews: [...prev.savedViews, view],
      activeViewId: view.id,
      lastAppliedViewName: view.name,
    }));
    setStatus(`Report saved as “${name}” and applied. It reopens with these settings.`);
    toast.success(`Report saved as “${name}”`);
  };

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <PageContainer
      eyebrow="Reports"
      title="Performance reporting"
      description="Report layout only. Figures are placeholders until a data provider is connected."
    >
      <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
        {/* Captures the current timeframe, metric and chart style as a saved view. */}
        <Button
          size="sm"
          variant="outline"
          aria-label="Save the current report settings — timeframe, metric and chart style — as a saved view"
          onClick={saveReport}
        >
          <Bookmark aria-hidden className="size-4" />
          Save report
        </Button>
        <Button
          size="sm"
          variant="outline"
          aria-label="Open the view history panel to browse and reopen report views you applied before"
          onClick={() => setHistoryOpen(true)}
        >
          <History aria-hidden className="size-4" />
          History
        </Button>
        <SavedViewsMenu surface="Reports" />
      </div>

      <Panel as="section" aria-labelledby="report-filters-heading">
        <SectionHeader
          title="Report filters"
          description={
            appliedView
              ? `Saved automatically into “${appliedView.name}” and reapplied when you reopen this page.`
              : "Apply a saved view to store these settings with it."
          }
        />
        <h2 id="report-filters-heading" className="sr-only">
          Report filters
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="grid gap-2">
            <Label htmlFor="report-timeframe">Timeframe</Label>
            <Select
              value={report.timeframe}
              onValueChange={(value) => update({ timeframe: value as ReportTimeframe })}
            >
              <SelectTrigger id="report-timeframe">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIMEFRAMES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="report-metric">Metric</Label>
            <Select
              value={report.metric}
              onValueChange={(value) => update({ metric: value as ReportMetric })}
            >
              <SelectTrigger id="report-metric">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METRICS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="report-chart">Chart style</Label>
            <Select
              value={report.chart}
              onValueChange={(value) => update({ chart: value as ReportChart })}
            >
              <SelectTrigger id="report-chart">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CHARTS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Panel>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel as="section" aria-labelledby="report-chart-heading">
          <h2 id="report-chart-heading" className="sr-only">
            Report chart
          </h2>
          <SectionHeader
            title={`${labelOf(METRICS, report.metric)} · ${labelOf(TIMEFRAMES, report.timeframe)}`}
            description={`${labelOf(CHARTS, report.chart)} chart placeholder.`}
          />
          <div className="mt-4">
            <PlaceholderBlock
              title={`${labelOf(CHARTS, report.chart)} chart`}
              note="Fills the available width at any screen size."
              height="lg"
            />
          </div>
        </Panel>
        <Panel as="section" aria-labelledby="report-breakdown-heading">
          <h2 id="report-breakdown-heading" className="sr-only">
            Report breakdown
          </h2>
          <SectionHeader
            title="Breakdown"
            description="Per-market summary planned for a later phase."
          />
          <div className="mt-4">
            <PlaceholderBlock title="Breakdown table" note="Placeholder only." height="lg" />
          </div>
        </Panel>
      </div>

      <ViewHistoryDialog
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        onReopen={reopenFromHistory}
      />

      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
    </PageContainer>
  );
}
