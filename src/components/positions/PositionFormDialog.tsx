import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createPosition } from "@/lib/positions.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

type PositionInput = {
  market: string;
  chain: string;
  side: "long" | "short";
  size: number;
  entry_price: number;
  current_price: number | null;
  notes: string | null;
};


export function PositionFormDialog() {
  const [open, setOpen] = useState(false);
  const [market, setMarket] = useState("");
  const [chain, setChain] = useState(CHAINS[0]!);
  const [side, setSide] = useState<"long" | "short">("long");
  const [size, setSize] = useState("");
  const [entry, setEntry] = useState("");
  const [current, setCurrent] = useState("");
  const [notes, setNotes] = useState("");

  const queryClient = useQueryClient();
  const create = useServerFn(createPosition);

  const mutation = useMutation({
    mutationFn: (input: Parameters<typeof create>[0]["data"]) => create({ data: input }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["positions"] });
      toast.success("Position added");
      setOpen(false);
      setMarket("");
      setSize("");
      setEntry("");
      setCurrent("");
      setNotes("");
    },
    onError: (error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Could not add position");
    },
  });

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    mutation.mutate({
      market: market.trim(),
      chain,
      side,
      size: Number(size),
      entry_price: Number(entry),
      current_price: current === "" ? null : Number(current),
      notes: notes.trim() === "" ? null : notes.trim(),
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
        <form className="grid gap-4" onSubmit={onSubmit}>
          <div className="grid gap-2">
            <Label htmlFor="market">Market</Label>
            <Input
              id="market"
              required
              maxLength={40}
              placeholder="ETH/USDT"
              value={market}
              onChange={(e) => setMarket(e.target.value)}
            />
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
                required
                value={size}
                onChange={(e) => setSize(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="entry">Entry price</Label>
              <Input
                id="entry"
                type="number"
                min="0"
                step="any"
                required
                value={entry}
                onChange={(e) => setEntry(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="current">Current price</Label>
              <Input
                id="current"
                type="number"
                min="0"
                step="any"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              maxLength={400}
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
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
