import { useEffect, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SavedView, SortDir, SortKey, StatusFilter } from "@/lib/positions-view-prefs";

const SORT_KEYS: { value: SortKey; label: string }[] = [
  { value: "created_at", label: "Open date" },
  { value: "market", label: "Symbol" },
  { value: "size", label: "Size" },
  { value: "status", label: "Status" },
  { value: "pnl", label: "Unrealised P/L" },
];

const STATUSES: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All positions" },
  { value: "open", label: "Open only" },
  { value: "closed", label: "Closed only" },
];

/**
 * Modal editor for a single saved view: name, description and the filters it
 * captures. Saving writes the changes back to the view, so the same layout is
 * applied everywhere the view is used.
 */
export function SavedViewEditDialog({
  view,
  onOpenChange,
  onSave,
  existingNames,
}: {
  view: SavedView | null;
  onOpenChange: (open: boolean) => void;
  onSave: (next: SavedView) => void;
  existingNames: string[];
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!view) return;
    setName(view.name);
    setDescription(view.description);
    setStatusFilter(view.statusFilter);
    setSortKey(view.sortKey);
    setSortDir(view.sortDir);
    setSearch(view.search);
    setError("");
  }, [view]);

  const submit = () => {
    if (!view) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter a name for this view.");
      return;
    }
    const taken = existingNames.some(
      (other) => other.toLowerCase() === trimmed.toLowerCase() && other !== view.name,
    );
    if (taken) {
      setError(`Another saved view is already called “${trimmed}”. Choose a different name.`);
      return;
    }
    onSave({
      ...view,
      name: trimmed.slice(0, 60),
      description: description.trim().slice(0, 240),
      statusFilter,
      sortKey,
      sortDir,
      search: search.slice(0, 120),
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={view !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(32rem,calc(100vw-2rem))]">
        <DialogHeader>
          <DialogTitle>Edit saved view</DialogTitle>
          <DialogDescription>
            Change the name, description and filters, then save them back to this view.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="view-edit-name">Name</Label>
            <Input
              id="view-edit-name"
              value={name}
              maxLength={60}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "view-edit-error" : undefined}
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="view-edit-description">Description</Label>
            <Textarea
              id="view-edit-description"
              value={description}
              maxLength={240}
              rows={3}
              placeholder="What is this view for?"
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="view-edit-status">Status filter</Label>
              <Select
                value={statusFilter}
                onValueChange={(value) => setStatusFilter(value as StatusFilter)}
              >
                <SelectTrigger id="view-edit-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="view-edit-search">Search filter</Label>
              <Input
                id="view-edit-search"
                value={search}
                maxLength={120}
                placeholder="Symbol or chain"
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="view-edit-sort">Sort by</Label>
              <Select value={sortKey} onValueChange={(value) => setSortKey(value as SortKey)}>
                <SelectTrigger id="view-edit-sort">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORT_KEYS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="view-edit-dir">Direction</Label>
              <Select value={sortDir} onValueChange={(value) => setSortDir(value as SortDir)}>
                <SelectTrigger id="view-edit-dir">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="desc">Descending</SelectItem>
                  <SelectItem value="asc">Ascending</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <p id="view-edit-error" role="alert" aria-live="assertive" className="text-support text-destructive">
            {error}
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit}>Save view</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
