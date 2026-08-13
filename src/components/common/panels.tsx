import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Panel({
  children,
  className,
  as: As = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
}) {
  return (
    <As
      className={cn(
        "min-w-0 rounded-xl border border-border bg-surface/80 p-4 sm:p-5",
        "shadow-[var(--shadow-panel)] backdrop-blur-[2px]",
        className,
      )}
    >
      {children}
    </As>
  );
}

export function SectionHeader({
  title,
  description,
  action,
  id,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:flex sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h2 id={id} className="text-section-title text-foreground">
          {title}
        </h2>
        {description ? (
          <p className="text-support mt-1 text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "neutral" | "gold" | "positive";
}) {
  return (
    <Panel as="div" className="flex min-h-28 flex-col justify-between gap-3">
      <p className="text-label text-muted-foreground">{label}</p>
      <div className="min-w-0">
        <p
          className={cn(
            "text-figure truncate",
            tone === "gold" && "text-gold",
            tone === "positive" && "text-positive",
          )}
        >
          {value}
        </p>
        {hint ? <p className="text-support mt-1 text-muted-foreground">{hint}</p> : null}
      </div>
    </Panel>
  );
}

export function PlaceholderBlock({
  title,
  note,
  height = "md",
}: {
  title: string;
  note?: string;
  height?: "sm" | "md" | "lg";
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong",
        "bg-elevated/40 px-4 py-6 text-center",
        height === "sm" && "min-h-24",
        height === "md" && "min-h-36",
        height === "lg" && "min-h-52",
      )}
    >
      <p className="text-label text-gold">Placeholder</p>
      <p className="text-card-title text-foreground">{title}</p>
      {note ? <p className="text-support max-w-prose text-muted-foreground">{note}</p> : null}
    </div>
  );
}

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-3 px-4 py-8">
      <Loader2 aria-hidden className="size-4 shrink-0 animate-spin text-gold" />
      <span className="text-support text-muted-foreground">{label}…</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <Inbox aria-hidden className="size-6 text-muted-foreground" />
      <p className="text-card-title text-foreground">{title}</p>
      {description ? (
        <p className="text-support max-w-prose text-muted-foreground">{description}</p>
      ) : null}
      {action}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description,
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-8 text-center"
    >
      <AlertTriangle aria-hidden className="size-6 text-destructive" />
      <p className="text-card-title text-foreground">{title}</p>
      {description ? (
        <p className="text-support max-w-prose text-muted-foreground">{description}</p>
      ) : null}
      {action}
    </div>
  );
}

export function StatusDot({
  tone = "positive",
  label,
}: {
  tone?: "positive" | "warning" | "muted";
  label: string;
}) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span
        aria-hidden
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          tone === "positive" && "bg-positive",
          tone === "warning" && "bg-warning",
          tone === "muted" && "bg-muted-foreground",
        )}
      />
      <span className="text-support truncate text-muted-foreground">{label}</span>
    </span>
  );
}
