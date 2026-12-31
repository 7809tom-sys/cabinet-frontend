import { useState } from "react";
import { ArrowRight, Lock, ShieldCheck, UserPlus, X } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { trpc } from "@/lib/trpc";
import { FLIP_FEATURE_STATES, type FlipFeatureState } from "@shared/flipMyKitchen";
import { useAdminCopy } from "@/hooks/useAdminCopy";


const STATE_LABELS: Record<FlipFeatureState, string> = {
  off: "Off",
  test: "Test",
  on: "On",
};

const FEATURE_COPY: Record<FlipFeatureState, string> = {
  off: "Nobody sees it, including the customer-facing entry.",
  test: "Only you and the testers below can see and use it. Every screen shows TEST.",
  on: "Live for customers.",
};

const REFACE_COPY: Record<FlipFeatureState, string> = {
  off: "Nobody sees the reface path.",
  test: "Only you and the testers below can see the reface path. Use SAMPLE PRICE - NOT REAL until a supplier and real prices are loaded.",
  on: "Live for customers. This is blocked until a reface door supplier and real prices are loaded.",
};

function SwitchRow({
  kind,
  current,
  featureState,
  refaceReady,
  disabled,
  pending,
  onChange,
}: {
  kind: "feature" | "reface";
  current: FlipFeatureState;
  featureState: FlipFeatureState;
  refaceReady: boolean;
  disabled: boolean;
  pending: boolean;
  onChange: (state: FlipFeatureState) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {FLIP_FEATURE_STATES.map((state) => {
        const refaceOnBlocked =
          kind === "reface" &&
          state === "on" &&
          (!refaceReady || featureState !== "on");
        const featureOffBlocked = kind === "reface" && state !== "off" && featureState === "off";
        const blocked = refaceOnBlocked || featureOffBlocked;
        return (
          <button
            key={state}
            type="button"
            data-testid={`flip-switch-${kind}-${state}`}
            disabled={disabled || pending || blocked || state === current}
            onClick={() => onChange(state)}
            className={`rounded-lg border px-3 py-2 text-left transition-colors ${
              state === current
                ? "border-[#b88a3d] bg-[#f8f0df] text-[#4a3513]"
                : blocked
                  ? "cursor-not-allowed border-border bg-muted/40 text-muted-foreground opacity-60"
                  : "border-border bg-background hover:border-[#b88a3d] hover:bg-muted/30"
            }`}
          >
            <span className="block text-sm font-semibold">{STATE_LABELS[state]}</span>
            <span className="mt-0.5 block text-[11px] leading-4 text-muted-foreground">
              {kind === "feature" ? FEATURE_COPY[state] : REFACE_COPY[state]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function FlipMyKitchenAdmin() {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const [testerEmail, setTesterEmail] = useState("");
  const settings = trpc.flipMyKitchen.admin.get.useQuery(undefined, { retry: false });

  function refresh() {
    void utils.flipMyKitchen.admin.get.invalidate();
    void utils.flipMyKitchen.access.invalidate();
  }

  const setFeature = trpc.flipMyKitchen.admin.setFeatureState.useMutation({
    onSuccess: (next) => {
      toast.success(tx("Flip My Kitchen is {0}.", { "0": STATE_LABELS[next.featureState] }));
      refresh();
    },
    onError: (error) => toast.error(error.message || "The feature switch could not be changed."),
  });
  const setReface = trpc.flipMyKitchen.admin.setRefaceState.useMutation({
    onSuccess: (next) => {
      toast.success(tx("Reface is {0}.", { "0": STATE_LABELS[next.refaceState] }));
      refresh();
    },
    onError: (error) => toast.error(error.message || "The reface switch could not be changed."),
  });
  const addTester = trpc.flipMyKitchen.admin.addTester.useMutation({
    onSuccess: () => {
      setTesterEmail("");
      toast.success(tx("Tester added. They can see the feature after signing in."));
      refresh();
    },
    onError: (error) => toast.error(error.message || "The tester could not be added."),
  });
  const removeTester = trpc.flipMyKitchen.admin.removeTester.useMutation({
    onSuccess: () => {
      toast.success(tx("Tester removed. The feature is hidden from them immediately."));
      refresh();
    },
    onError: (error) => toast.error(error.message || "The tester could not be removed."),
  });

  if (settings.isLoading) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <Spinner className="h-4 w-4" /> {tx("Loading Flip My Kitchen settings…")}
      </div>
    );
  }
  if (settings.error || !settings.data) {
    return <p className="py-8 text-sm text-destructive">{tx("Could not load Flip My Kitchen settings:")} {settings.error?.message}</p>;
  }

  const data = settings.data;
  const pending = setFeature.isPending || setReface.isPending;
  const ownerOnly = !data.isOwner;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b88a3d]">{tx("Private test controls")}</p>
          <h2 className="mt-1 font-serif text-3xl font-bold">{tx("Flip My Kitchen")}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            {tx("Two separate switches. Both start Off. Turning one off hides the feature immediately and never deletes saved designs or photos.")}
          </p>
        </div>
        {data.featureState !== "off" ? (
          <Button asChild size="lg" className="w-full shrink-0 sm:w-auto">
            <Link href="/flip-my-kitchen" data-testid="flip-admin-open-btn">
              {tx("Open Flip My Kitchen")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            size="lg"
            disabled
            className="w-full shrink-0 sm:w-auto"
            data-testid="flip-admin-open-btn"
            title={tx("Flip My Kitchen must be in Test or On first.")}
            aria-label={tx("Open Flip My Kitchen. Flip My Kitchen must be in Test or On first.")}
          >
            {tx("Open Flip My Kitchen")}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      {ownerOnly && (
        <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          {tx("Only the owner can change these switches or the tester list. You can see the current state.")}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="font-serif text-xl">{tx("Flip My Kitchen")}</CardTitle>
              <Badge variant={data.featureState === "test" ? "default" : "outline"}>{STATE_LABELS[data.featureState]}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <SwitchRow
              kind="feature"
              current={data.featureState}
              featureState={data.featureState}
              refaceReady={data.refaceReady}
              disabled={ownerOnly}
              pending={pending}
              onChange={(state) => setFeature.mutate({ state })}
            />
            <p className="text-xs leading-5 text-muted-foreground">
              {tx("Test shows TEST on every Flip My Kitchen screen. Test designs are marked as tests and stay out of sales reports and forecasts.")}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="font-serif text-xl">{tx("Reface")}</CardTitle>
              <Badge variant={data.refaceState === "test" ? "default" : "outline"}>{STATE_LABELS[data.refaceState]}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <SwitchRow
              kind="reface"
              current={data.refaceState}
              featureState={data.featureState}
              refaceReady={data.refaceReady}
              disabled={ownerOnly}
              pending={pending}
              onChange={(state) => setReface.mutate({ state })}
            />
            <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs leading-5 text-amber-950">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{data.refaceReady ? tx("A supplier and real prices are loaded.") : data.refaceReason}</span>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              {tx("Reface cannot be On unless Flip My Kitchen is On. Reface can be tested while Flip My Kitchen is in Test, using sample prices only.")}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-serif text-xl">{tx("Testers")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-6 text-muted-foreground">
            {tx("Testers must already have an account. Add the email they sign in with; they see Flip My Kitchen only after signing in.")}
          </p>
          {data.isOwner && (
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault();
                if (!testerEmail.trim()) return;
                addTester.mutate({ email: testerEmail.trim() });
              }}
            >
              <Input
                type="email"
                value={testerEmail}
                onChange={(event) => setTesterEmail(event.target.value)}
                placeholder={tx("tester@example.com")}
                aria-label={tx("Tester email")}
                className="sm:max-w-sm"
                disabled={addTester.isPending}
              />
              <Button type="submit" variant="outline" disabled={!testerEmail.trim() || addTester.isPending}>
                {addTester.isPending ? <Spinner className="mr-2 h-4 w-4" /> : <UserPlus className="mr-2 h-4 w-4" />}
                {tx("Add tester")}
              </Button>
            </form>
          )}
          {data.testers.length === 0 ? (
            <p className="text-sm text-muted-foreground">{tx("No testers added.")}</p>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border">
              {data.testers.map((tester) => (
                <div key={tester.userId} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{tester.name || tester.email}</p>
                    <p className="truncate text-xs text-muted-foreground">{tester.email}</p>
                  </div>
                  {data.isOwner && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={tx("Remove tester {0}", { "0": tester.email })}
                      disabled={removeTester.isPending}
                      onClick={() => removeTester.mutate({ userId: tester.userId })}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-xs leading-5 text-muted-foreground">
        {tx("This phase has no checkout yet. Photo upload, tape measurements and the check screen are in this test build; door selection, pricing, automatic detection and ordering come in later phases.")}
      </p>
    </div>
  );
}
