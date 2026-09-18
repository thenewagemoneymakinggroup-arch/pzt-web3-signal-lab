import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { KeyRound, Lock } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Panel, SectionHeader, StatusDot } from "@/components/common/panels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAcademyAccess, redeemAcademyAccessCode } from "@/lib/academy-access.functions";

type Access = Awaited<ReturnType<typeof getAcademyAccess>>;

/**
 * Invitation-only wrapper for the learner portal. Lessons render only for a
 * learner the backend recognises: invited by email, an existing learner, a
 * mentor, or someone who redeemed the access code. Everyone else gets the
 * request screen — nothing about the lessons is exposed to them.
 */
export function AcademyAccessGate({ children }: { children: React.ReactNode }) {
  const read = useServerFn(getAcademyAccess);
  const redeem = useServerFn(redeemAcademyAccessCode);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [access, setAccess] = useState<Access | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      setSignedIn(false);
      setAccess(null);
      return;
    }
    setSignedIn(true);
    try {
      setAccess(await read());
    } catch {
      setAccess({ allowed: false, reason: null, email: "" });
    }
  }, [read]);

  useEffect(() => {
    void refresh();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      void refresh();
    });
    return () => sub.subscription.unsubscribe();
  }, [refresh]);

  const submit = async () => {
    setBusy(true);
    try {
      const result = await redeem({ data: { code } });
      if (result.allowed) {
        toast.success(result.message);
        setCode("");
        await refresh();
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.error("The access code could not be checked just now.");
    } finally {
      setBusy(false);
    }
  };

  if (signedIn && access?.allowed) return <>{children}</>;

  return (
    <section aria-labelledby="academy-access" className="min-w-0">
      <SectionHeader
        id="academy-access"
        title="Invitation only"
        description="The lessons are private. You can read them once a mentor invites your email address, or once you enter the academy access code you were given."
        action={
          <StatusDot
            tone={signedIn === null ? "muted" : "warning"}
            label={
              signedIn === null ? "Checking" : signedIn ? "Access needed" : "Sign in required"
            }
          />
        }
      />
      <Panel as="div" className="mt-4 flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-gold" />
          <div className="min-w-0">
            <p className="text-card-title">
              {signedIn
                ? "This learner account has not been invited yet."
                : "Sign in to check your invitation."}
            </p>
            <p className="text-support mt-1 text-muted-foreground">
              {signedIn
                ? `Invitations are matched to your email address${access?.email ? ` (${access.email})` : ""}. Ask the mentor who invited you to send it to that address, or enter the access code below.`
                : "Create a learner account or sign in — invitations are matched to your email address."}
            </p>
          </div>
        </div>

        {signedIn ? (
          <form
            className="flex min-w-0 flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              if (!busy && code.trim()) void submit();
            }}
          >
            <label className="sr-only" htmlFor="academy-code">
              Academy access code
            </label>
            <Input
              id="academy-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="Academy access code"
              autoComplete="off"
              className="h-11 min-w-0"
            />
            <Button type="submit" disabled={busy || !code.trim()} className="h-11 w-full sm:w-auto">
              <KeyRound aria-hidden className="size-4" /> {busy ? "Checking…" : "Unlock lessons"}
            </Button>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button asChild className="h-11 w-full sm:w-auto">
              <Link to="/auth" search={{ redirect: "/learn" }}>
                Sign up or sign in
              </Link>
            </Button>
          </div>
        )}
      </Panel>
    </section>
  );
}
