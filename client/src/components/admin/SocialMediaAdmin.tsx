import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { avifUploadErrorMessage, prepareImageUploadFile } from "@/lib/avifUpload";
import { socialPostsApi, type SocialPostRow, type SocialPostsData } from "@/lib/socialPostsProcedures";
import { SocialConnect } from "./SocialConnect";
import { SocialQuestions } from "./SocialQuestions";
import { SOCIAL_LINK_PLACEHOLDERS } from "@shared/affiliateSocialLinks";
import {
  SOCIAL_POST_PLATFORMS,
  isSocialSendable,
  nextSocialSlot,
  questionPostText,
  socialPlatformLabel,
  socialPostState,
  socialPostText,
  socialSendProgress,
  type SocialPostPlatform,
  type SocialPostState,
} from "@shared/socialPosts";

const MAX_FILE_BYTES = 24 * 1024 * 1024;
const STATE_LABELS: Record<SocialPostState, string> = { draft: "Draft", ready: "Ready to post", scheduled: "Scheduled", posted: "Posted" };
const LIST_ORDER: SocialPostState[] = ["ready", "scheduled", "draft", "posted"];
const onError = (error: { message: string }) => { toast.error(error.message); };

type Draft = { id?: number; title: string; body: string; hashtags: string; platforms: SocialPostPlatform[]; when: string; pictureFromId: string };
const EMPTY: Draft = { title: "", body: "", hashtags: "", platforms: ["facebook", "instagram"], when: "", pictureFromId: "" };

/** A Date as the value a datetime-local box wants, in this computer's own time. */
function localInput(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

const showWhen = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function readFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

function Accounts({ data, onSaved }: { data: SocialPostsData; onSaved: () => void }) {
  const [urls, setUrls] = useState<Partial<Record<SocialPostPlatform, string>> | null>(null);
  const saved = (platform: SocialPostPlatform) => data.links.find((link) => link.platform === platform);
  const save = socialPostsApi.socialPosts.saveLinks.useMutation({
    onSuccess: () => { toast.success("Pages saved"); setUrls(null); onSaved(); },
    onError,
  });
  return (
    <section className="space-y-3 rounded-lg border border-border p-4" data-testid="social-accounts">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Our pages</h3>
        <Button type="button" size="sm" variant="outline" onClick={() => setUrls(urls ? null : Object.fromEntries(SOCIAL_POST_PLATFORMS.map((platform) => [platform, saved(platform)?.url ?? ""])))}>
          {urls ? "Cancel" : "Add or change pages"}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {urls
          ? "Paste the link to each page. Never type a password here."
          : "Links to every page. Only Facebook and Instagram can be posted to from here. The others are still done by hand."}
      </p>
      {urls ? (
        <form className="grid gap-3 md:grid-cols-2" onSubmit={(event) => {
          event.preventDefault();
          const others = data.links.filter((link) => !(SOCIAL_POST_PLATFORMS as readonly string[]).includes(link.platform));
          save.mutate({
            links: [
              ...SOCIAL_POST_PLATFORMS.map((platform) => ({ id: saved(platform)?.id, platform, url: urls[platform] ?? "" })),
              ...others.map(({ id, platform, label, url }) => ({ id, platform, label, url })),
            ],
          });
        }}>
          {SOCIAL_POST_PLATFORMS.map((platform) => (
            <label key={platform} className="space-y-1 text-sm">
              <span>{socialPlatformLabel(platform)}</span>
              <Input value={urls[platform] ?? ""} placeholder={SOCIAL_LINK_PLACEHOLDERS[platform]} onChange={(event) => setUrls({ ...urls, [platform]: event.target.value })} />
            </label>
          ))}
          <div className="md:col-span-2"><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save pages"}</Button></div>
        </form>
      ) : (
        <ul className="grid gap-x-8 text-sm md:grid-cols-2">
          {SOCIAL_POST_PLATFORMS.map((platform) => {
            const url = saved(platform)?.url;
            return (
              <li key={platform} className="flex items-center justify-between gap-3 border-b border-border py-2">
                {url
                  ? <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 underline">{socialPlatformLabel(platform)}<ExternalLink className="h-3.5 w-3.5" /></a>
                  : <span>{socialPlatformLabel(platform)} <span className="text-muted-foreground">(no page link yet)</span></span>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function PostCard({ post, connection, links, onEdit, onChanged }: { post: SocialPostRow; connection: SocialPostsData["connection"]; links: SocialPostsData["links"]; onEdit: () => void; onChanged: () => void }) {
  const state = socialPostState(post.plan);
  const file = socialPostsApi.affiliateResources.signedFile.useQuery({ id: post.id, kind: "file" }, { enabled: post.hasFile, staleTime: 5 * 60_000 });
  const options = { onSuccess: onChanged, onError };
  const approve = socialPostsApi.socialPosts.setApproved.useMutation(options);
  const mark = socialPostsApi.socialPosts.markPosted.useMutation(options);
  const send = socialPostsApi.socialPosts.sendNow.useMutation(options);
  const canSend = (platform: SocialPostPlatform) => Boolean(connection.connected) && (platform === "facebook" || (platform === "instagram" && Boolean(connection.connected?.instagramName)));
  const remove = socialPostsApi.affiliateResources.adminDelete.useMutation(options);
  const isVideo = post.mimeType?.startsWith("video/");

  async function copy() {
    try {
      await navigator.clipboard.writeText(socialPostText(post.body, post.hashtags));
      toast.success("Words copied");
    } catch {
      toast.error("This browser would not copy. Select the words and copy them by hand.");
    }
  }

  return (
    <article className="flex flex-col gap-4 rounded-lg border border-border p-4 sm:flex-row" data-testid={`social-post-${post.id}`}>
      {file.data ? (
        isVideo
          ? <video src={file.data.url} controls className="h-40 w-full rounded-md bg-muted object-contain sm:w-40" />
          : <img src={file.data.url} alt={`Picture for ${post.title}`} className="h-40 w-full rounded-md bg-muted object-contain sm:w-40" />
      ) : null}
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-medium">{post.title}</h4>
          <Badge variant={state === "ready" ? "default" : "outline"}>{STATE_LABELS[state]}</Badge>
          {post.plan.scheduledAt && state !== "posted" ? <span className="text-sm text-muted-foreground">{showWhen(post.plan.scheduledAt)}</span> : null}
        </div>
        <p className="whitespace-pre-wrap break-words text-sm">{socialPostText(post.body, post.hashtags) || "No words yet."}</p>
        {post.plan.platforms.length > 0 ? (
          <ul className="space-y-1 text-sm">
            {post.plan.platforms.map((platform) => {
              const done = post.plan.posted.find((entry) => entry.platform === platform);
              const url = links.find((link) => link.platform === platform)?.url;
              const failure = isSocialSendable(platform) ? post.plan.failed?.[platform] : undefined;
              const progress = failure ? null : socialSendProgress(post.plan, platform);
              const unsure = failure?.maybeSent || progress === "stuck";
              const name = socialPlatformLabel(platform);
              return (
                <li key={platform} className="flex flex-wrap items-center gap-2">
                  <span className="w-40">{socialPlatformLabel(platform)}</span>
                  {done ? (
                    <>
                      <span className="text-emerald-700">Posted {showWhen(done.postedAt)}</span>
                      {done.url ? <a href={done.url} target="_blank" rel="noopener noreferrer" className="underline">See it</a> : null}
                      {isSocialSendable(platform) && post.plan.sending?.[platform] ? null : <Button type="button" size="sm" variant="ghost" disabled={mark.isPending} onClick={() => mark.mutate({ id: post.id, platform, posted: false })}>Undo</Button>}
                    </>
                  ) : progress === "sending" ? (
                    <span role="status">Going out now…</span>
                  ) : post.plan.approvedAt ? (
                    <>
                      {failure || unsure ? (
                        <span className="basis-full text-red-700">
                          {failure?.message ?? "The send was cut off."} {unsure ? `It may already be on ${name}. Look before you try again.` : "It did not go out."}
                        </span>
                      ) : null}
                      {isSocialSendable(platform) && canSend(platform) ? (
                        <Button type="button" size="sm" disabled={send.isPending} onClick={() => {
                          const question = unsure ? `Did you look, and the post is NOT on ${name}? This will post it again.` : `Post "${post.title}" to ${name} now? Everyone will see it.`;
                          if (window.confirm(question)) send.mutate({ id: post.id, platform, tryAgain: Boolean(failure || unsure) });
                        }}>{failure || unsure ? "Try again" : "Post now"}</Button>
                      ) : null}
                      {url ? <Button asChild size="sm" variant="outline"><a href={url} target="_blank" rel="noopener noreferrer">Open page</a></Button> : null}
                      <Button type="button" size="sm" variant="outline" disabled={mark.isPending} onClick={() => mark.mutate({ id: post.id, platform, posted: true })}>I posted it</Button>
                    </>
                  ) : <span className="text-muted-foreground">Not posted</span>}
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No sites picked yet. Click Edit to pick them.</p>}
        <div className="flex flex-wrap gap-2">
          {state === "draft" ? <Button type="button" size="sm" disabled={approve.isPending} onClick={() => approve.mutate({ id: post.id, approved: true })}>I read it, approve</Button> : null}
          <Button type="button" size="sm" variant="outline" onClick={() => void copy()}>Copy words</Button>
          {file.data ? <Button asChild size="sm" variant="outline"><a href={file.data.url} target="_blank" rel="noopener noreferrer">{isVideo ? "Open video to save" : "Open picture to save"}</a></Button> : null}
          {post.plan.posted.length === 0 ? <Button type="button" size="sm" variant="outline" onClick={onEdit}>Edit</Button> : null}
          {post.plan.approvedAt && post.plan.posted.length === 0 ? <Button type="button" size="sm" variant="ghost" disabled={approve.isPending} onClick={() => approve.mutate({ id: post.id, approved: false })}>Back to draft</Button> : null}
          <Button type="button" size="sm" variant="ghost" disabled={remove.isPending} onClick={() => {
            const shared = post.sharedWithAffiliates ? " Affiliates will lose it too." : "";
            if (window.confirm(`Delete "${post.title}"? This can't be undone.${shared}`)) remove.mutate({ id: post.id });
          }}>Delete</Button>
        </div>
      </div>
    </article>
  );
}

export default function SocialMediaAdmin() {
  const utils = socialPostsApi.useUtils();
  const query = socialPostsApi.socialPosts.get.useQuery();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [pace, setPace] = useState<{ everyDays: string; time: string } | null>(null);
  const [, tick] = useState(0);
  // A scheduled post becomes "ready" when its time comes, even if the page stays open.
  useEffect(() => {
    const timer = window.setInterval(() => tick((count) => count + 1), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const sending = query.data?.posts.some((post) => post.plan.platforms.some((platform) => socialSendProgress(post.plan, platform) === "sending" && !(isSocialSendable(platform) && post.plan.failed?.[platform])));
  // Watch a post while it goes out.
  useEffect(() => {
    if (!sending) return;
    const timer = window.setInterval(() => void utils.socialPosts.get.invalidate(), 5_000);
    return () => window.clearInterval(timer);
  }, [sending]);
  const refresh = () => {
    void utils.socialPosts.get.invalidate();
    void utils.affiliateResources.adminList.invalidate();
  };
  const compose = (next: Draft) => {
    setDraft(next);
    setFile(null);
    setFileKey((key) => key + 1);
  };
  const openComposer = (next: Draft) => {
    compose(next);
    document.getElementById("social-compose")?.scrollIntoView?.({ behavior: "smooth" });
  };
  const save = socialPostsApi.socialPosts.savePost.useMutation({
    onSuccess: () => { toast.success("Saved as a draft"); compose(EMPTY); refresh(); },
    onError,
  });
  const savePace = socialPostsApi.socialPosts.saveCadence.useMutation({ onSuccess: () => { toast.success("Schedule saved"); setPace(null); refresh(); }, onError });

  if (query.isLoading) return <Spinner className="h-6 w-6" />;
  if (query.error || !query.data) {
    return <p role="alert" className="text-sm text-destructive">The Social Media tab could not load. {query.error?.message}</p>;
  }
  const data = query.data;
  const shownPace = pace ?? { everyDays: String(data.cadence.everyDays), time: data.cadence.time };
  const groups = LIST_ORDER.map((state) => ({
    state,
    posts: data.posts
      .filter((post) => socialPostState(post.plan) === state)
      .sort((a, b) => (a.plan.scheduledAt ?? "9").localeCompare(b.plan.scheduledAt ?? "9") || b.id - a.id),
  }));
  const nextOpenDay = (exceptId?: number) =>
    localInput(nextSocialSlot(data.posts.filter((post) => post.id !== exceptId).map((post) => post.plan), data.cadence));

  async function submit() {
    if (!draft.title.trim()) { toast.error("Give the post a short name."); return; }
    try {
      const upload = file ? await prepareImageUploadFile(file) : null;
      if (upload && upload.size > MAX_FILE_BYTES) { toast.error("That file is over 24 MB. Use a smaller one."); return; }
      save.mutate({
        id: draft.id,
        title: draft.title.trim(),
        body: draft.body,
        hashtags: draft.hashtags.split(/[\s,]+/).map((tag) => tag.replace(/^#+/, "")).filter(Boolean),
        platforms: draft.platforms,
        scheduledAt: draft.when ? new Date(draft.when).toISOString() : null,
        ...(upload
          ? { filename: upload.name, mimeType: upload.type, dataBase64: await readFile(upload) }
          : draft.pictureFromId ? { pictureFromId: Number(draft.pictureFromId) } : {}),
      });
    } catch (error) {
      toast.error(avifUploadErrorMessage(error));
    }
  }

  return (
    <div className="space-y-6" data-testid="social-media-admin">
      <div>
        <h2 className="text-xl font-semibold">Social Media</h2>
        <p className="mt-1 text-sm text-muted-foreground">Write a post once, approve it, and see what is due.</p>
      </div>
      {data.connection.connected ? null : (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950" data-testid="social-not-connected">
          <strong>Nothing goes out by itself until you connect Facebook.</strong> Until then, copy the words, save the picture and post it on each page. Then click "I posted it".
        </div>
      )}
      <SocialConnect connection={data.connection} onChanged={refresh} />

      {data.posts.length === 0 ? <p className="text-sm text-muted-foreground">No posts yet.</p> : null}
      {groups.filter((group) => group.posts.length > 0 && group.state !== "posted").map((group) => (
        <section key={group.state} className="space-y-3" data-testid={`social-group-${group.state}`}>
          <h3 className="font-semibold">{STATE_LABELS[group.state]} ({group.posts.length})</h3>
          {group.posts.map(card)}
        </section>
      ))}

      <section className="space-y-4 rounded-lg border border-border p-4" id="social-compose">
        <h3 className="font-semibold">{draft.id ? "Edit post" : "New post"}</h3>
        <label className="block space-y-1 text-sm"><span>Name (only you see this)</span>
          <Input value={draft.title} maxLength={255} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Measure twice" /></label>
        <label className="block space-y-1 text-sm"><span>Words</span>
          <Textarea rows={6} value={draft.body} onChange={(event) => setDraft({ ...draft, body: event.target.value })} /></label>
        <label className="block space-y-1 text-sm"><span>Hashtags</span>
          <Input value={draft.hashtags} onChange={(event) => setDraft({ ...draft, hashtags: event.target.value })} placeholder="kitchen cabinets" /></label>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1 text-sm"><span>Picture already saved</span>
            <select className="h-9 w-full rounded-md border border-border bg-background px-3" value={draft.pictureFromId} disabled={Boolean(file)} onChange={(event) => setDraft({ ...draft, pictureFromId: event.target.value })}>
              <option value="">{draft.id ? "Keep what it has" : "None"}</option>
              {data.pictures.map((picture) => <option key={picture.id} value={picture.id}>{picture.title}</option>)}
            </select></label>
          <label className="space-y-1 text-sm"><span>Or upload a picture or short video</span>
            <Input key={fileKey} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,.avif,video/mp4,video/webm" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>
        </div>
        <fieldset className="space-y-2 text-sm">
          <legend>Where it goes</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {SOCIAL_POST_PLATFORMS.map((platform) => (
              <label key={platform} className="flex items-center gap-2">
                <Checkbox checked={draft.platforms.includes(platform)} onCheckedChange={(checked) => setDraft({
                  ...draft,
                  platforms: checked === true ? [...draft.platforms, platform] : draft.platforms.filter((entry) => entry !== platform),
                })} />
                {socialPlatformLabel(platform)}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm"><span>When</span>
            <Input type="datetime-local" value={draft.when} onChange={(event) => setDraft({ ...draft, when: event.target.value })} /></label>
          <Button type="button" variant="outline" onClick={() => setDraft({ ...draft, when: nextOpenDay(draft.id) })}>Use next open day</Button>
        </div>
        <div className="flex gap-2">
          <Button type="button" onClick={() => void submit()} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save as draft"}</Button>
          {draft.id ? <Button type="button" variant="ghost" onClick={() => compose(EMPTY)}>Cancel</Button> : null}
        </div>
        <form className="flex flex-wrap items-end gap-3 border-t border-border pt-4 text-sm" onSubmit={(event) => {
          event.preventDefault();
          const everyDays = Number(shownPace.everyDays);
          if (!Number.isInteger(everyDays) || everyDays < 1 || everyDays > 60) { toast.error("Pick 1 to 60 days."); return; }
          savePace.mutate({ everyDays, time: shownPace.time });
        }}>
          <label className="space-y-1"><span>Plan one post every (days)</span>
            <Input type="number" min={1} max={60} className="w-32" value={shownPace.everyDays} onChange={(event) => setPace({ ...shownPace, everyDays: event.target.value })} /></label>
          <label className="space-y-1"><span>At</span>
            <Input type="time" required value={shownPace.time} onChange={(event) => setPace({ ...shownPace, time: event.target.value })} /></label>
          {pace ? <Button type="submit" variant="outline" disabled={savePace.isPending}>Save schedule</Button> : null}
        </form>
      </section>

      <SocialQuestions questions={data.questions} onChanged={refresh} onMakePost={(question) => openComposer({
        ...EMPTY,
        title: question.question,
        body: questionPostText(question.question, question.answer),
        when: nextOpenDay(),
      })} />
      <Accounts data={data} onSaved={refresh} />

      {groups.filter((group) => group.state === "posted" && group.posts.length > 0).map((group) => (
        <section key={group.state} className="space-y-3" data-testid="social-group-posted">
          <h3 className="font-semibold">Posted ({group.posts.length})</h3>
          {group.posts.map(card)}
        </section>
      ))}
    </div>
  );

  function card(post: SocialPostRow) {
    return (
      <PostCard key={post.id} post={post} connection={data.connection} links={data.links} onChanged={refresh} onEdit={() => openComposer({
        id: post.id,
        title: post.title,
        body: post.body ?? "",
        hashtags: post.hashtags.join(" "),
        platforms: post.plan.platforms,
        when: post.plan.scheduledAt ? localInput(new Date(post.plan.scheduledAt)) : "",
        pictureFromId: "",
      })} />
    );
  }
}
