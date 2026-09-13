import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { listSharesSent, revokeShare, shareView } from "@/lib/saved-view-sharing.functions";
import { buildShareLink } from "@/lib/view-share-link";
import type { SavedView } from "@/lib/positions-view-prefs";

type Share = { id: string; viewId: string; email: string; role: "viewer" | "editor"; accepted: boolean };

/**
 * Invite other people to a saved view. Everyone invited sees the view in their
 * own Views switcher on Discover, PZT AI and Profile, and can apply it there.
 */
export function ShareViewDialog({
  view,
  onOpenChange,
}: {
  view: SavedView | null;
  onOpenChange: (open: boolean) => void;
}) {
  const load = useServerFn(listSharesSent);
  const invite = useServerFn(shareView);
  const revoke = useServerFn(revokeShare);
  const [shares, setShares] = useState<Share[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"viewer" | "editor">("viewer");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [link, setLink] = useState("");

  const refresh = useCallback(
    async (viewId: string) => {
      try {
        const rows = await load();
        setShares(rows.filter((row) => row.viewId === viewId));
      } catch {
        setError("The invitation list could not be loaded. Check your connection and try again.");
      }
    },
    [load],
  );

  useEffect(() => {
    if (!view) return;
    setEmail("");
    setError("");
    setStatus("");
    setLink(buildShareLink(view, window.location.origin));
    void refresh(view.id);
  }, [view, refresh]);

  const submit = async () => {
    if (!view) return;
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      await invite({
        data: {
          viewId: view.id,
          email: value,
          role,
          viewName: view.name,
          shareUrl: buildShareLink(view, window.location.origin),
        },
      });
      setEmail("");
      setError("");
      setStatus(`${value} can now see “${view.name}” on Discover, PZT AI and Profile.`);
      toast.success(`Shared “${view.name}” with ${value}`);
      await refresh(view.id);
    } catch {
      setError("The invitation could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (share: Share) => {
    if (!view) return;
    try {
      await revoke({ data: { shareId: share.id } });
      setStatus(`${share.email} no longer has access to “${view.name}”.`);
      toast.success(`Access removed for ${share.email}`);
      await refresh(view.id);
    } catch {
      setError("Access could not be removed. Please try again.");
    }
  };

  return (
    <Dialog open={view !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(32rem,calc(100vw-2rem))]">
        <DialogHeader>
          <DialogTitle>Share “{view?.name ?? "view"}”</DialogTitle>
          <DialogDescription>
            Invite someone by email. They will see this view in their own Views switcher on
            Discover, PZT AI and Profile.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
            <div className="grid gap-2">
              <Label htmlFor="share-email">Email address</Label>
              <Input
                id="share-email"
                type="email"
                value={email}
                autoComplete="email"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "share-error" : undefined}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError("");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void submit();
                  }
                }}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="share-role">Access</Label>
              <Select value={role} onValueChange={(value) => setRole(value as "viewer" | "editor")}>
                <SelectTrigger id="share-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="viewer">Can view</SelectItem>
                  <SelectItem value="editor">Can edit</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <p id="share-error" role="alert" aria-live="assertive" className="text-support text-destructive">
            {error}
          </p>

          {/* A link that carries the whole view, so it opens directly in any browser. */}
          <div className="grid gap-2">
            <Label htmlFor="share-link">Share link</Label>
            <div className="flex min-w-0 gap-2">
              <Input id="share-link" readOnly value={link} className="min-w-0 flex-1" />
              <Button
                variant="outline"
                className="shrink-0"
                aria-label="Copy the share link for this view"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    setStatus("Share link copied. Anyone who opens it gets this exact view.");
                    toast.success("Share link copied");
                  } catch {
                    setError("The link could not be copied. Select it and copy it manually.");
                  }
                }}
              >
                <Copy aria-hidden className="size-4" />
                Copy
              </Button>
            </div>
            <p className="text-support text-muted-foreground">
              Paste this into someone else's browser and the view opens and applies straight away —
              no file needed.
            </p>
          </div>

          <div className="grid gap-2">
            <h3 className="text-support font-medium">People with access</h3>
            {shares.length === 0 ? (
              <p className="text-support text-muted-foreground">
                Only you can see this view so far.
              </p>
            ) : (
              <ul className="grid gap-1">
                {shares.map((share) => (
                  <li
                    key={share.id}
                    className="flex min-w-0 items-center gap-2 rounded-md border border-border px-3 py-2"
                  >
                    <span className="min-w-0 flex-1 truncate">{share.email}</span>
                    <span className="text-support shrink-0 text-muted-foreground">
                      {share.role === "editor" ? "Can edit" : "Can view"}
                      {share.accepted ? "" : " · invited"}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove access for ${share.email}`}
                      onClick={() => void remove(share)}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p role="status" aria-live="polite" className="sr-only">
            {status}
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
          <Button disabled={busy} onClick={() => void submit()}>
            {busy ? "Sharing…" : "Share view"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
