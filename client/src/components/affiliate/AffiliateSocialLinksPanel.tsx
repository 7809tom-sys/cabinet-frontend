import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/ui/spinner";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { StorefrontSocialIcons } from "@/components/storefront/StorefrontSocialIcons";
import { cn } from "@/lib/utils";
import {
  SOCIAL_LINK_HELP,
  SOCIAL_LINK_PLACEHOLDERS,
  SOCIAL_PLATFORM_LABELS,
  publicSocialLinks,
  reviewSocialLinkDrafts,
  validateSocialProfileUrl,
  type AffiliateSocialLink,
  type AffiliateSocialPlatform,
} from "@shared/affiliateSocialLinks";
import { ChevronDown, ChevronUp, ExternalLink, GripVertical, Plus, Trash2 } from "lucide-react";

function move<T>(items: T[], from: number, to: number) {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function rowKey(link: { id: string; platform: AffiliateSocialPlatform }) {
  return link.platform === "custom" ? `custom:${link.id}` : link.platform;
}

function mergeHeldRows(server: AffiliateSocialLink[], held: AffiliateSocialLink[]): AffiliateSocialLink[] {
  const heldByKey = new Map(held.map((link) => [rowKey(link), link]));
  const merged = server.map((link) => heldByKey.get(rowKey(link)) ?? link);
  for (const link of held) {
    if (!merged.some((item) => rowKey(item) === rowKey(link))) merged.push(link);
  }
  return merged;
}

function fieldLabel(platform: AffiliateSocialPlatform) {
  if (platform === "google_business") return "Google Maps share link";
  if (platform === "custom") return "Link";
  return "Profile link or @username";
}

/** A bare word is still being typed. Green feedback waits until it is a link or @name. */
function isReadyShape(url: string) {
  const trimmed = url.trim();
  return trimmed.startsWith("@") || trimmed.includes("://") || trimmed.includes("/");
}

export function AffiliateSocialSetupNote({ onOpenPlugins }: { onOpenPlugins?: () => void }) {
  return (
    <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950" data-testid="social-setup-note">
      <p className="font-medium">This page adds icons on your storefront.</p>
      <p className="mt-1">
        Customers tap an icon to open your Facebook, Instagram, Google Maps page, or any other link you add.
      </p>
      <p className="mt-2">
        Want live Google or Yelp reviews on your store?{" "}
        {onOpenPlugins ? (
          <button type="button" className="font-semibold underline underline-offset-4" onClick={onOpenPlugins}>
            Open Plugins & Add-ons
          </button>
        ) : (
          <a href="/affiliate?section=plugins" className="font-semibold underline underline-offset-4">
            Open Plugins & Add-ons
          </a>
        )}
      </p>
    </div>
  );
}

function LinkHelp({ platform }: { platform: AffiliateSocialPlatform }) {
  const help = SOCIAL_LINK_HELP[platform];
  return (
    <Collapsible>
      <CollapsibleTrigger className="text-sm font-medium text-primary underline-offset-4 hover:underline">
        How do I find my link?
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 pt-2 text-sm text-muted-foreground">
        <div>
          <p className="font-medium text-foreground">On your phone</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            {help.phone.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </div>
        <div>
          <p className="font-medium text-foreground">On a computer</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            {help.computer.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function AffiliateSocialLinksPanel({
  affiliateId,
  onOpenPlugins,
}: {
  affiliateId: number;
  onOpenPlugins?: () => void;
}) {
  const utils = trpc.useUtils();
  const query = trpc.affiliateSocial.get.useQuery({ affiliateId });
  const pendingNotice = useRef("Social links saved");
  const heldRows = useRef<AffiliateSocialLink[] | null>(null);
  const pendingProblemKeys = useRef<Set<string>>(new Set());
  const linksRef = useRef<AffiliateSocialLink[]>([]);
  const save = trpc.affiliateSocial.update.useMutation({
    onSuccess: () => {
      const keys = pendingProblemKeys.current;
      heldRows.current = linksRef.current.filter((link) => keys.has(rowKey(link)));
      toast.success(pendingNotice.current);
      utils.affiliateSocial.get.invalidate({ affiliateId });
    },
    onError: (error) => toast.error(error.message),
  });
  const [links, setLinks] = useState<AffiliateSocialLink[]>([]);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  linksRef.current = links;

  useEffect(() => {
    if (!query.data?.links) return;
    const held = heldRows.current;
    heldRows.current = null;
    setLinks(held?.length ? mergeHeldRows(query.data.links, held) : query.data.links);
  }, [query.data]);

  if (query.isLoading) return <div className="flex justify-center py-12"><Spinner className="h-6 w-6 text-primary" /></div>;
  if (query.error) return <p className="text-sm text-destructive">{query.error.message}</p>;

  const canEdit = query.data?.canEdit ?? false;
  const iconPreview = publicSocialLinks(links.map((link) => (
    isReadyShape(link.url) && !issues[rowKey(link)] ? link : { ...link, url: "" }
  )));

  function updateLink(index: number, patch: Partial<AffiliateSocialLink>) {
    const current = links[index];
    if (current) {
      const key = rowKey({ ...current, ...patch });
      setIssues((existing) => {
        if (!existing[key]) return existing;
        const copy = { ...existing };
        delete copy[key];
        return copy;
      });
    }
    setLinks((rows) => rows.map((link, itemIndex) => itemIndex === index ? { ...link, ...patch } : link));
  }

  function commitRow(index: number) {
    const link = links[index];
    if (!link) return;
    const review = reviewSocialLinkDrafts([{ ...link, handle: null }]);
    const checked = link.url.trim() ? validateSocialProfileUrl(link.platform, link.url) : null;
    const key = rowKey(link);
    setIssues((existing) => {
      const next = { ...existing };
      if (review.issues[0]) next[key] = review.issues[0].message;
      else delete next[key];
      return next;
    });
    if (checked?.ok && checked.url !== link.url) {
      setLinks((rows) => rows.map((item, itemIndex) => itemIndex === index ? { ...item, url: checked.url } : item));
    }
  }

  function saveLinks() {
    const review = reviewSocialLinkDrafts(links.map((link) => ({ ...link, handle: null })));
    const nextIssues: Record<string, string> = {};
    const problemRows: AffiliateSocialLink[] = [];
    for (const issue of review.issues) {
      const link = links[issue.index];
      if (!link) continue;
      nextIssues[rowKey(link)] = issue.message;
      problemRows.push(link);
    }
    setIssues(nextIssues);
    const names = problemRows.map((link) => SOCIAL_PLATFORM_LABELS[link.platform]);
    if (problemRows.length && review.links.length === 0) {
      const first = problemRows[0];
      toast.error(`Fix the ${SOCIAL_PLATFORM_LABELS[first.platform]} row, then save.`);
      document.getElementById(`social-url-${first.id}`)?.focus();
      return;
    }
    pendingNotice.current = names.length
      ? `Saved the ready links. Fix: ${names.join(", ")}.`
      : "Social links saved";
    pendingProblemKeys.current = new Set(problemRows.map((link) => rowKey(link)));
    if (problemRows[0]) document.getElementById(`social-url-${problemRows[0].id}`)?.focus();
    save.mutate({ affiliateId, links: review.links });
  }

  return (
    <div className="space-y-5" data-testid="my-social-links">
      <div>
        <h3 className="font-semibold">My Social Links</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste a link or @username. The icon shows on your storefront header, footer, and phone menu.
        </p>
      </div>
      <AffiliateSocialSetupNote onOpenPlugins={onOpenPlugins} />
      <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        We only need your public profile link. Do not enter a social media password or login token.
      </p>

      <div className="rounded-lg border border-border p-4">
        <p className="mb-2 text-xs font-medium text-muted-foreground">Live preview</p>
        {iconPreview.length ? <StorefrontSocialIcons links={iconPreview} /> : <p className="text-sm text-muted-foreground">Icons appear here when a link is filled in and visible.</p>}
      </div>

      <div className="space-y-3">
        {links.map((link, index) => {
          const key = rowKey(link);
          const issue = issues[key];
          const checked = isReadyShape(link.url) ? validateSocialProfileUrl(link.platform, link.url) : null;
          const customNeedsName = link.platform === "custom"
            && Boolean(link.url.trim())
            && (!link.label.trim() || link.label.trim().toLowerCase() === "custom");
          const valid = Boolean(checked?.ok) && !customNeedsName && !issue;
          const testUrl = checked?.ok ? checked.url : "";
          const inputId = `social-url-${link.id}`;
          return (
            <div
              key={link.id}
              draggable={canEdit}
              onDragStart={() => setDragIndex(index)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (dragIndex === null) return;
                setLinks((current) => move(current, dragIndex, index));
                setDragIndex(null);
              }}
              data-testid={`social-row-${link.id}`}
              className={cn(
                "space-y-3 rounded-lg border p-3",
                issue ? "border-destructive bg-destructive/5" : valid ? "border-emerald-400 bg-emerald-50/60" : "border-border",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GripVertical className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm font-medium">{link.platform === "custom" ? "Custom link" : SOCIAL_PLATFORM_LABELS[link.platform]}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor={`show-${link.id}`} className="text-xs text-muted-foreground">Show</Label>
                  <Switch id={`show-${link.id}`} checked={link.enabled} disabled={!canEdit} onCheckedChange={(checked) => updateLink(index, { enabled: checked })} />
                  <Button type="button" variant="ghost" size="icon" disabled={!canEdit} aria-label="Move up" onClick={() => setLinks((current) => move(current, index, index - 1))}><ChevronUp className="h-4 w-4" /></Button>
                  <Button type="button" variant="ghost" size="icon" disabled={!canEdit} aria-label="Move down" onClick={() => setLinks((current) => move(current, index, index + 1))}><ChevronDown className="h-4 w-4" /></Button>
                  {link.platform === "custom" ? (
                    <Button type="button" variant="ghost" size="icon" disabled={!canEdit} aria-label="Remove custom link" onClick={() => setLinks((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  ) : null}
                </div>
              </div>
              {link.platform === "custom" ? (
                <div className="space-y-1.5">
                  <Label htmlFor={`social-label-${link.id}`}>Name on the icon</Label>
                  <Input
                    id={`social-label-${link.id}`}
                    value={link.label}
                    disabled={!canEdit}
                    placeholder="My website"
                    onChange={(event) => updateLink(index, { label: event.target.value })}
                    onBlur={() => commitRow(index)}
                  />
                </div>
              ) : null}
              <div className="space-y-1.5">
                <Label htmlFor={inputId}>{fieldLabel(link.platform)}</Label>
                <Input
                  id={inputId}
                  value={link.url}
                  disabled={!canEdit}
                  placeholder={SOCIAL_LINK_PLACEHOLDERS[link.platform]}
                  aria-invalid={issue ? true : undefined}
                  onChange={(event) => updateLink(index, { url: event.target.value })}
                  onBlur={() => commitRow(index)}
                />
                {issue ? <p className="text-sm text-destructive" role="alert" data-testid={`social-error-${link.id}`}>{issue}</p> : null}
                {valid ? (
                  <p className="text-sm text-emerald-800">
                    {link.enabled
                      ? "Looks good. Customers will see this icon."
                      : "Looks good. Turn on Show when you want this icon on your store."}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {testUrl ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => window.open(testUrl, "_blank", "noopener,noreferrer")}
                  >
                    Test link <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
                <LinkHelp platform={link.platform} />
              </div>
            </div>
          );
        })}
      </div>

      {canEdit ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="gap-1.5" onClick={() => setLinks((current) => [...current, {
            id: `custom-${Date.now()}`,
            platform: "custom",
            label: "",
            url: "",
            handle: null,
            enabled: true,
            sortOrder: current.length,
          }])}>
            <Plus className="h-4 w-4" /> Add custom link
          </Button>
          <Button type="button" onClick={saveLinks} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save social links"}</Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">You can view these links. The store owner can allow a team member to edit them.</p>
      )}
    </div>
  );
}
