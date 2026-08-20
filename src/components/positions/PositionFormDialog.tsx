import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createPosition } from "@/lib/positions.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const CHAINS = ["Ethereum", "Solana", "Base", "Arbitrum", "BNB Chain", "Polygon"];

const MAX_NUMBER = 1_000_000_000;

type PositionInput = {
  market: string;
  chain: string;
  side: "long" | "short";
  size: number;
  entry_price: number;
  current_price: number | null;
  notes: string | null;
};

type FieldKey = "market" | "chain" | "size" | "entry" | "current" | "notes";
type FieldErrors = { [K in FieldKey]?: string | undefined };

function validateNumber(raw: string, label: string, required: boolean): string | undefined {
  if (raw.trim() === "") return required ? `${label} is required.` : undefined;
  const value = Number(raw);
  if (!Number.isFinite(value)) return `${label} must be a number.`;
  if (value <= 0 && required) return `${label} must be greater than 0.`;
  if (value < 0) return `${label} cannot be negative.`;
  if (value > MAX_NUMBER) return `${label} must be ${MAX_NUMBER.toLocaleString()} or less.`;
  return undefined;
}

function FieldError({ id, message }: { id: string; message?: string | undefined }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-support text-destructive">
      {message}
    </p>
  );
}

export function PositionFormDialog() {
  const [open, setOpen] = useState(false);
  const [market, setMarket] = useState("");
  const [chain, setChain] = useState(CHAINS[0]!);
  const [side, setSide] = useState<"long" | "short">("long");
  const [size, setSize] = useState("");
  const [entry, setEntry] = useState("");
  const [current, setCurrent] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  const queryClient = useQueryClient();
  const create = useServerFn(createPosition);

  function clearError(key: FieldKey) {
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function resetForm() {
    setMarket("");
    setSize("");
    setEntry("");
    setCurrent("");
    setNotes("");
    setErrors({});
  }

  const mutation = useMutation({
    mutationFn: (input: PositionInput) => create({ data: input }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["positions"] });
      toast.success("Position added");
      setOpen(false);
      resetForm();
    },
    onError: (error: unknown) => {
      toast.error(
        error instanceof Error && error.message
          ? `Could not add position: ${error.message}`
          : "Could not add position. Please try again.",
      );
    },
  });

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    const trimmedMarket = market.trim();
    if (trimmedMarket === "") next.market = "Market is required (e.g. ETH/USDT).";
    else if (trimmedMarket.length < 2) next.market = "Market needs at least 2 characters.";
    else if (trimmedMarket.length > 40) next.market = "Market must be 40 characters or fewer.";

    if (!CHAINS.includes(chain)) next.chain = "Choose a supported chain.";

    const sizeError = validateNumber(size, "Size", true);
    if (sizeError) next.size = sizeError;
    const entryError = validateNumber(entry, "Entry price", true);
    if (entryError) next.entry = entryError;
    const currentError = validateNumber(current, "Current price", false);
    if (currentError) next.current = currentError;

    if (notes.trim().length > 400) next.notes = "Notes must be 400 characters or fewer.";
    return next;
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    const firstKey = Object.keys(next)[0];
    if (firstKey) {
      toast.error("Please fix the highlighted fields before saving.");
      document.getElementById(firstKey === "entry" ? "entry" : firstKey)?.focus();
      return;
    }
    mutation.mutate({
      market: market.trim(),
      chain,
      side,
      size: Number(size),
      entry_price: Number(entry),
      current_price: current.trim() === "" ? null : Number(current),
      notes: notes.trim() === "" ? null : notes.trim(),
    });
  }

  const invalid = (key: keyof FieldErrors) => Boolean(errors[key]);
  const errorRing = "border-destructive focus-visible:ring-destructive/40";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setErrors({});
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">Add position</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add position</DialogTitle>
          <DialogDescription>
            Manual entry for tracking. No orders are placed and no funds move.
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={onSubmit} noValidate>
          <div className="grid gap-2">
            <Label htmlFor="market">Market</Label>
            <Input
              id="market"
              maxLength={40}
              placeholder="ETH/USDT"
              value={market}
              aria-invalid={invalid("market")}
              aria-describedby={invalid("market") ? "market-error" : undefined}
              className={cn(invalid("market") && errorRing)}
              onChange={(e) => {
                setMarket(e.target.value);
                if (errors.market) clearError("market");
              }}
            />
            <FieldError id="market-error" message={errors.market} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="chain">Chain</Label>
              <Select value={chain} onValueChange={setChain}>
                <SelectTrigger id="chain">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CHAINS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError id="chain-error" message={errors.chain} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="side">Side</Label>
              <Select value={side} onValueChange={(v) => setSide(v as "long" | "short")}>
                <SelectTrigger id="side">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="long">Long</SelectItem>
                  <SelectItem value="short">Short</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label htmlFor="size">Size</Label>
              <Input
                id="size"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={size}
                aria-invalid={invalid("size")}
                aria-describedby={invalid("size") ? "size-error" : undefined}
                className={cn(invalid("size") && errorRing)}
                onChange={(e) => {
                  setSize(e.target.value);
                  if (errors.size) clearError("size");
                }}
              />
              <FieldError id="size-error" message={errors.size} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="entry">Entry price</Label>
              <Input
                id="entry"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={entry}
                aria-invalid={invalid("entry")}
                aria-describedby={invalid("entry") ? "entry-error" : undefined}
                className={cn(invalid("entry") && errorRing)}
                onChange={(e) => {
                  setEntry(e.target.value);
                  if (errors.entry) clearError("entry");
                }}
              />
              <FieldError id="entry-error" message={errors.entry} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="current">Current price</Label>
              <Input
                id="current"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={current}
                aria-invalid={invalid("current")}
                aria-describedby={invalid("current") ? "current-error" : undefined}
                className={cn(invalid("current") && errorRing)}
                onChange={(e) => {
                  setCurrent(e.target.value);
                  if (errors.current) clearError("current");
                }}
              />
              <FieldError id="current-error" message={errors.current} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              maxLength={400}
              rows={3}
              value={notes}
              aria-invalid={invalid("notes")}
              aria-describedby={invalid("notes") ? "notes-error" : "notes-hint"}
              className={cn(invalid("notes") && errorRing)}
              onChange={(e) => {
                setNotes(e.target.value);
                if (errors.notes) clearError("notes");
              }}
            />
            {errors.notes ? (
              <FieldError id="notes-error" message={errors.notes} />
            ) : (
              <p id="notes-hint" className="text-support text-muted-foreground">
                {notes.trim().length}/400 characters
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save position"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
