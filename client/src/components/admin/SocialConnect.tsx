import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { sameSiteApiUrl } from "@/lib/apiBase";
import { socialPostsApi } from "@/lib/socialPostsProcedures";
import { supabase } from "@/lib/supabase";
import type { SocialConnectionView } from "@shared/socialPosts";

const RETURN_ADDRESS = "https://www.oldguyscabinetry.com/api/meta/callback";
const BACK: Record<string, [ok: boolean, text: string]> = {
  pick: [true, "Signed in to Facebook. Now pick the page below."],
  cancelled: [false, "The Facebook sign-in was cancelled."],
  expired: [false, "That sign-in took too long. Click Connect again."],
  nopages: [false, "Facebook did not share any pages. Click Connect again and tick the page."],
  error: [false, "Facebook would not finish the sign-in. Check the App ID and App secret, then try again."],
};

/** Facebook and Instagram: app details once, sign in on Facebook's own page, pick the page, then automatic posting. */
export function SocialConnect({ connection, onChanged }: { connection: SocialConnectionView; onChanged: () => void }) {
  const [app, setApp] = useState<{ appId: string; secret: string } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const options = { onSuccess: onChanged, onError: (error: { message: string }) => { toast.error(error.message); } };
  const saveApp = socialPostsApi.socialPosts.saveMetaApp.useMutation({ ...options, onSuccess: () => { toast.success("Saved. Now click Connect Facebook."); setApp(null); onChanged(); } });
  const pick = socialPostsApi.socialPosts.pickPage.useMutation(options);
  const disconnect = socialPostsApi.socialPosts.disconnect.useMutation(options);
  const auto = socialPostsApi.socialPosts.setAutoPost.useMutation(options);
  const { connected, choices, hasSecret } = connection;

  useEffect(() => {
    const url = new URL(window.location.href);
    const result = BACK[url.searchParams.get("facebook") ?? ""];
    if (!result) return;
    if (result[0]) toast.success(result[1]); else toast.error(result[1]);
    url.searchParams.delete("facebook");
    window.history.replaceState(null, "", url);
  }, []);

  async function connect() {
    setLeaving(true);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const response = await fetch(sameSiteApiUrl("/api/meta/connect"), { headers: token ? { Authorization: `Bearer ${token}` } : {}, credentials: "include" });
      const body = (await response.json()) as { authorizeUrl?: string; error?: string };
      if (!body.authorizeUrl?.startsWith("https://www.facebook.com/")) throw new Error(body.error);
      window.location.href = body.authorizeUrl;
    } catch (error) {
      setLeaving(false);
      toast.error((error instanceof Error && error.message) || "Could not start the Facebook sign-in.");
    }
  }

  return (
    <section className="space-y-4 rounded-lg border border-border p-4" data-testid="social-connect">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Facebook and Instagram</h3>
        <span className={`text-sm font-medium ${connected ? "text-emerald-700" : "text-muted-foreground"}`}>{connected ? "Connected" : "Not connected"}</span>
      </div>

      {connected ? (
        <>
          <p className="text-sm">
            Posts go to the Facebook page <strong>{connected.pageName}</strong>
            {connected.instagramName ? <> and Instagram <strong>@{connected.instagramName}</strong>.</> : ". No Instagram business account is linked to that page yet, so Instagram posts are still done by hand."}
          </p>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox className="mt-0.5" checked={connection.autoPost} disabled={auto.isPending} onCheckedChange={(checked) => auto.mutate({ on: checked === true })} />
            <span><strong>Post by itself at the scheduled time.</strong> Only posts a person approved, and only ones due after you turn this on.</span>
          </label>
        </>
      ) : null}

      {choices.length > 0 ? (
        <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950" data-testid="social-pick-page">
          <p className="font-medium">Which page should these posts go to?</p>
          {choices.map((page) => (
            <div key={page.pageId} className="flex flex-wrap items-center justify-between gap-2">
              <span>{page.pageName}{page.instagramName ? `, with Instagram @${page.instagramName}` : ""}</span>
              <Button type="button" size="sm" disabled={pick.isPending} onClick={() => pick.mutate({ pageId: page.pageId })}>Use this page</Button>
            </div>
          ))}
        </div>
      ) : null}

      {!hasSecret || app ? (
        <form className="space-y-3 text-sm" onSubmit={(event) => { event.preventDefault(); if (app) saveApp.mutate(app); }}>
          <p>Do this once, on <a className="underline" href="https://developers.facebook.com/apps" target="_blank" rel="noopener noreferrer">Meta's page for apps</a>:</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Sign in with the Facebook login that runs the Old Guys page, and create an app for managing a Page.</li>
            <li>In the app's Facebook Login settings, add this return address: <code className="break-all rounded bg-muted px-1">{RETURN_ADDRESS}</code></li>
            <li>Open App settings, then Basic. Copy the App ID and App secret into these boxes.</li>
          </ol>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1"><span>App ID</span>
              <Input required inputMode="numeric" autoComplete="off" value={app?.appId ?? connection.appId} onChange={(event) => setApp({ appId: event.target.value, secret: app?.secret ?? "" })} /></label>
            <label className="space-y-1"><span>App secret</span>
              <Input required type="password" autoComplete="new-password" value={app?.secret ?? ""} onChange={(event) => setApp({ appId: app?.appId ?? connection.appId, secret: event.target.value })} /></label>
          </div>
          <p className="text-muted-foreground">These are not your Facebook password. Never type that here. The secret is locked away when you save it and is never shown again.</p>
          <div className="flex gap-2">
            <Button type="submit" disabled={saveApp.isPending || !app}>{saveApp.isPending ? "Saving…" : "Save"}</Button>
            {hasSecret ? <Button type="button" variant="ghost" onClick={() => setApp(null)}>Cancel</Button> : null}
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant={connected || choices.length ? "outline" : "default"} disabled={leaving} onClick={() => void connect()}>{leaving ? "Opening Facebook…" : connected ? "Connect again" : "Connect Facebook"}</Button>
          <Button type="button" variant="ghost" onClick={() => setApp({ appId: connection.appId, secret: "" })}>Change app details</Button>
          {connected ? <Button type="button" variant="ghost" disabled={disconnect.isPending} onClick={() => { if (window.confirm("Disconnect Facebook and Instagram? Scheduled posts will stop going out by themselves.")) disconnect.mutate(); }}>Disconnect</Button> : null}
        </div>
      )}
    </section>
  );
}
