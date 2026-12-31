import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { AFFILIATE_RESOURCE_TYPES, type AffiliateResourceType } from "@shared/affiliateResources";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { avifUploadErrorMessage, prepareImageUploadFile } from "@/lib/avifUpload";
import { useAdminCopy } from "@/hooks/useAdminCopy";


type Draft = {
  id?: number;
  type: AffiliateResourceType;
  title: string;
  body: string;
  url: string;
  category: string;
  featured: boolean;
  isPublished: boolean;
  hashtags: string;
  chapters: string;
  durationSeconds: string;
};

const EMPTY: Draft = {
  type: "guide",
  title: "",
  body: "",
  url: "",
  category: "general",
  featured: false,
  isPublished: false,
  hashtags: "",
  chapters: "",
  durationSeconds: "",
};

function readFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

function parseChapters(value: string) {
  return value.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
    const [label, seconds] = line.split("|");
    return { label: (label ?? "").trim(), startSeconds: Number(seconds ?? 0) || 0 };
  }).filter((chapter) => chapter.label);
}

export default function AffiliateResourcesAdmin() {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const list = trpc.affiliateResources.adminList.useQuery();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [file, setFile] = useState<File | null>(null);
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const save = trpc.affiliateResources.adminSave.useMutation({
    onSuccess: () => {
      toast.success(tx("Resource saved"));
      utils.affiliateResources.adminList.invalidate();
      setDraft(EMPTY);
      setFile(null);
      setThumbnail(null);
    },
    onError: (error) => toast.error(error.message),
  });
  const setPublished = trpc.affiliateResources.adminSetPublished.useMutation({
    onSuccess: () => utils.affiliateResources.adminList.invalidate(),
    onError: (error) => toast.error(error.message),
  });
  const reorder = trpc.affiliateResources.adminReorder.useMutation({
    onSuccess: () => utils.affiliateResources.adminList.invalidate(),
    onError: (error) => toast.error(error.message),
  });
  const remove = trpc.affiliateResources.adminDelete.useMutation({
    onSuccess: () => {
      toast.success(tx("Resource removed"));
      utils.affiliateResources.adminList.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  async function submit() {
    if (!draft.title.trim()) {
      toast.error(tx("Add a title."));
      return;
    }
    let uploadFile = file;
    let uploadThumbnail = thumbnail;
    try {
      if (uploadFile) uploadFile = await prepareImageUploadFile(uploadFile);
      if (uploadThumbnail) uploadThumbnail = await prepareImageUploadFile(uploadThumbnail);
    } catch (error) {
      toast.error(avifUploadErrorMessage(error));
      return;
    }
    const dataBase64 = uploadFile ? await readFile(uploadFile) : undefined;
    const thumbnailBase64 = uploadThumbnail ? await readFile(uploadThumbnail) : undefined;
    save.mutate({
      id: draft.id,
      type: draft.type,
      title: draft.title.trim(),
      body: draft.body,
      url: draft.url.trim() || null,
      category: draft.category.trim() || "general",
      featured: draft.featured,
      isPublished: draft.isPublished,
      meta: {
        hashtags: draft.hashtags.split(",").map((tag) => tag.trim()).filter(Boolean),
        chapters: parseChapters(draft.chapters),
        durationSeconds: draft.durationSeconds ? Number(draft.durationSeconds) : null,
        placeholder: !draft.url.trim() && !uploadFile,
      },
      ...(dataBase64 ? { filename: uploadFile?.name, mimeType: uploadFile?.type || "application/octet-stream", dataBase64 } : {}),
      ...(thumbnailBase64 ? { thumbnailFilename: uploadThumbnail?.name, thumbnailMimeType: uploadThumbnail?.type || "image/png", thumbnailBase64 } : {}),
    });
  }

  const items = list.data ?? [];

  function dropOn(targetId: number) {
    if (dragId == null || dragId === targetId) return;
    const ids = items.map((item) => item.id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    const next = [...ids];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    reorder.mutate({ ids: next });
    setDragId(null);
  }

  return (
    <div className="space-y-6" data-testid="affiliate-resources-admin">
      <div>
        <h2 className="text-xl font-semibold">{tx("Affiliate Resources")}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {tx("Publish scripts, guides, videos, PDFs, and social posts for the Marketing Hub. Videos can be uploaded as MP4/WebM (up to 24 MB) or added as a YouTube link. New files stay in private storage and are shared with affiliates through signed links. Leave items unpublished until the placeholder text is replaced.")}
        </p>
      </div>
      <div className="grid gap-4 rounded-lg border border-border p-4 md:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span>{tx("Type")}</span>
          <select className="w-full rounded-md border border-border bg-background px-3 py-2" value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as AffiliateResourceType })}>
            {AFFILIATE_RESOURCE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span>{tx("Category")}</span>
          <Input value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })} placeholder={tx("phone, designer, brochure, faq…")} />
        </label>
        <label className="space-y-1 text-sm md:col-span-2">
          <span>{tx("Title")}</span>
          <Input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
        </label>
        <label className="space-y-1 text-sm md:col-span-2">
          <span>{tx("Body (markdown)")}</span>
          <Textarea rows={6} value={draft.body} onChange={(event) => setDraft({ ...draft, body: event.target.value })} />
        </label>
        <label className="space-y-1 text-sm md:col-span-2">
          <span>{tx("URL")}</span>
          <Input value={draft.url} onChange={(event) => setDraft({ ...draft, url: event.target.value })} placeholder={tx("Optional YouTube link; leave blank for an uploaded MP4")} />
        </label>
        <label className="space-y-1 text-sm">
          <span>{tx("Hashtags (comma separated)")}</span>
          <Input value={draft.hashtags} onChange={(event) => setDraft({ ...draft, hashtags: event.target.value })} />
        </label>
        <label className="space-y-1 text-sm">
          <span>{tx("Duration seconds")}</span>
          <Input value={draft.durationSeconds} onChange={(event) => setDraft({ ...draft, durationSeconds: event.target.value })} />
        </label>
        <label className="space-y-1 text-sm md:col-span-2">
          <span>{tx("Chapters, one per line: Label | start seconds")}</span>
          <Textarea rows={3} value={draft.chapters} onChange={(event) => setDraft({ ...draft, chapters: event.target.value })} />
        </label>
        <label className="space-y-1 text-sm">
          <span>{tx("File (MP4/WebM video, PDF, or image)")}</span>
          <Input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.avif,.gif,.mp4,.webm,.txt,application/pdf,image/avif,video/mp4,video/webm" onChange={(event) => {
            const nextFile = event.target.files?.[0] ?? null;
            setFile(nextFile);
            // A video upload is Video Training even if the Type select was left
            // on its "guide" default.
            if (nextFile?.type.startsWith("video/")) {
              setDraft((current) => current.type === "video" ? current : { ...current, type: "video" });
            }
          }} />
          <span className="block text-xs text-muted-foreground">{tx("MP4/WebM up to 24 MB. A YouTube URL in the field above takes precedence.")}</span>
        </label>
        <label className="space-y-1 text-sm">
          <span>{tx("Thumbnail")}</span>
          <Input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,.avif" onChange={(event) => setThumbnail(event.target.files?.[0] ?? null)} />
        </label>
        <div className="flex items-center gap-2">
          <Switch checked={draft.featured} onCheckedChange={(featured) => setDraft({ ...draft, featured })} id="featured" />
          <Label htmlFor="featured">{tx("Featured")}</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch checked={draft.isPublished} onCheckedChange={(isPublished) => setDraft({ ...draft, isPublished })} id="published" />
          <Label htmlFor="published">{tx("Published")}</Label>
        </div>
        <div className="md:col-span-2">
          <Button type="button" onClick={submit} disabled={save.isPending}>{save.isPending ? tx("Saving…") : draft.id ? tx("Update resource") : tx("Add resource")}</Button>
        </div>
      </div>
      {list.isLoading ? <Spinner className="h-6 w-6" /> : null}
      <div className="space-y-2">
        {items.map((item, index) => (
          <div
            key={item.id}
            draggable
            onDragStart={() => setDragId(item.id)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => dropOn(item.id)}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
          >
            <div>
              <p className="text-sm font-medium">{item.title}</p>
              <p className="text-xs text-muted-foreground">{item.type} · {item.category}</p>
            </div>
            <div className="flex items-center gap-2">
              {item.featured ? <Badge>{tx("Featured")}</Badge> : null}
              <Badge variant={item.isPublished ? "default" : "outline"}>{item.isPublished ? tx("Published") : tx("Draft")}</Badge>
              <Switch checked={item.isPublished} aria-label={tx("Publish {0}", { "0": item.title })} onCheckedChange={(isPublished) => setPublished.mutate({ id: item.id, isPublished })} />
              <Button type="button" size="icon" variant="ghost" aria-label={tx("Move up")} onClick={() => {
                if (index === 0) return;
                const ids = items.map((row) => row.id);
                [ids[index - 1], ids[index]] = [ids[index], ids[index - 1]];
                reorder.mutate({ ids });
              }}><ChevronUp className="h-4 w-4" /></Button>
              <Button type="button" size="icon" variant="ghost" aria-label={tx("Move down")} onClick={() => {
                if (index === items.length - 1) return;
                const ids = items.map((row) => row.id);
                [ids[index + 1], ids[index]] = [ids[index], ids[index + 1]];
                reorder.mutate({ ids });
              }}><ChevronDown className="h-4 w-4" /></Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setDraft({
                id: item.id,
                type: item.type,
                title: item.title,
                body: item.body ?? "",
                url: item.url ?? "",
                category: item.category,
                featured: item.featured,
                isPublished: item.isPublished,
                hashtags: item.meta?.hashtags?.join(", ") ?? "",
                chapters: item.meta?.chapters?.map((chapter) => `${chapter.label} | ${chapter.startSeconds}`).join("\n") ?? "",
                durationSeconds: item.meta?.durationSeconds ? String(item.meta.durationSeconds) : "",
              })}>{tx("Edit")}</Button>
              <Button type="button" size="icon" variant="ghost" aria-label={tx("Delete {0}", { "0": item.title })} onClick={() => remove.mutate({ id: item.id })}><Trash2 className="h-4 w-4" /></Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
