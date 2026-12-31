import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { BookOpen, Download, FileText, ImageIcon, Lock, LockOpen, Pencil, PlayCircle, Trash2, Upload } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import {
  AFFILIATE_LIBRARY_SWITCH_LABEL,
  LIBRARY_CATEGORIES,
  REFERENCE_LIBRARY_SWITCH_LABEL,
  affiliateLibraryToggleNote,
  inferredReferenceReason,
  isAffiliateLibraryDocument,
  isReferenceLibraryCategory,
  isReferenceLibraryDocument,
  libraryVisibilityDescription,
  type LibraryCategory,
} from "@shared/libraryVisibility";
import { formatLibraryAddedDate, toLibraryDocument, useAffiliateLiteratureAdmin, type LibraryDocument } from "@/lib/libraryAdminProcedures";
import { avifUploadErrorMessage, prepareImageUploadFile } from "@/lib/avifUpload";
import { cleanFilenameTitle, titleFromChosenFile, type PdfTitleReader } from "@/lib/libraryTitleSuggestion";
import { readPdfTitleInBrowser } from "@/lib/pdfTitleReader";
import {
  LITERATURE_FILE_ACCEPT,
  formatLiteratureBytes,
  isLiteratureImage,
  isLiteratureVideo,
  literatureChoiceMessage,
  literatureOpenMessage,
  literatureSelectionPrefix,
  literatureUploadMime,
  readLiteratureDataUrl,
} from "@/lib/literatureVideo";
import { LiteratureVideo } from "@/components/library/LiteratureVideo";
import { Progress } from "@/components/ui/progress";
import {
  LIBRARY_FILTER_TABS,
  LIBRARY_SORTS,
  filterAndSortLibraryDocuments,
  libraryTabCounts,
  readLibraryFilterTabFromSearch,
  writeLibraryFilterTabToUrl,
  type LibraryFilterTabId,
  type LibrarySortId,
} from "@/lib/libraryAdminFilters";
import type { LibrarySignedFile } from "@/lib/libraryAdminProcedures";
import { useAdminCopy } from "@/hooks/useAdminCopy";


function formatBytes(value: number | null) {
  if (!value) return "—";
  if (value < 1024 * 1024) return `${Math.ceil(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function LibraryVideoThumb({
  id,
  title,
  loadSignedFile,
  onPlay,
}: {
  id: number;
  title: string;
  loadSignedFile: (id: number) => Promise<LibrarySignedFile>;
  onPlay: () => void;
}) {
  const { tx } = useAdminCopy();
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadSignedFile(id)
      .then((file) => {
        if (!cancelled) setSrc(file.url);
      })
      .catch(() => {
        if (!cancelled) setSrc(null);
      });
    return () => {
      cancelled = true;
    };
  }, [id, loadSignedFile]);

  return (
    <button
      type="button"
      className="relative h-14 w-24 shrink-0 overflow-hidden rounded-md bg-black"
      onClick={onPlay}
      aria-label={tx("Preview {0}", { "0": title })}
      data-testid={`library-video-thumb-${id}`}
    >
      {src ? (
        <video
          className="h-full w-full object-cover"
          src={src}
          muted
          playsInline
          preload="metadata"
          aria-hidden="true"
          data-testid={`library-video-poster-${id}`}
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-muted">
          <PlayCircle className="h-5 w-5 text-primary" data-testid={`library-video-icon-${id}`} />
        </span>
      )}
      {src ? <PlayCircle className="absolute inset-0 m-auto h-5 w-5 text-white drop-shadow" data-testid={`library-video-icon-${id}`} /> : null}
    </button>
  );
}

export default function AffiliateLiteratureAdmin({
  readPdfTitle = readPdfTitleInBrowser,
}: {
  /**
   * Reads a PDF's embedded Title and first line. Defaults to the in-browser
   * pdf.js reader, which loads only when a PDF is chosen. Tests pass their own.
   */
  readPdfTitle?: PdfTitleReader;
} = {}) {
  const { tx } = useAdminCopy();
  const fileRef = useRef<HTMLInputElement>(null);
  // The title this form last set from a file (it shows the "Suggested" note),
  // and the file being read, so a slow read of an earlier file cannot land
  // after a newer choice.
  const lastSuggestionRef = useRef<string | null>(null);
  const suggestionForRef = useRef<File | null>(null);
  const titleRef = useRef("");

  async function onFileChosen(file: File | null) {
    setSelectedFile(file);
    suggestionForRef.current = file;
    if (!file) {
      setFileError(null);
      return;
    }
    let prepared = file;
    try {
      prepared = await prepareImageUploadFile(file);
    } catch (error) {
      const message = avifUploadErrorMessage(error);
      setSelectedFile(null);
      setFileError(message);
      toast.error(message);
      return;
    }
    setSelectedFile(prepared);
    suggestionForRef.current = prepared;
    const problem = literatureChoiceMessage(prepared);
    setFileError(problem);
    if (problem) toast.error(problem);
    // Picking a file sets the Title from the file, replacing what is in the box
    // (even a typed title). An edit made after the pick, including one typed
    // while the PDF is still being read, is kept.
    const titleAtPick = titleRef.current;
    const fromFile = await titleFromChosenFile(prepared, readPdfTitle);
    if (suggestionForRef.current !== prepared) return;
    if (titleRef.current !== titleAtPick) return;
    // An unreadable PDF keeps the title in the box; a blank box still gets the
    // cleaned filename so the upload has a title.
    const suggestion = fromFile ?? (titleAtPick.trim() === "" ? cleanFilenameTitle(prepared.name) : null);
    if (suggestion == null) return;
    lastSuggestionRef.current = suggestion;
    titleRef.current = suggestion;
    setTitle(suggestion);
  }
  const { utils, list, upload: uploadProcedure, update: updateProcedure, remove: removeProcedure } =
    useAffiliateLiteratureAdmin();
  const [title, setTitle] = useState("");
  titleRef.current = title;
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<LibraryCategory>("Internal");
  const [reference, setReference] = useState(false);
  const [inAffiliateLibrary, setInAffiliateLibrary] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [readPercent, setReadPercent] = useState(0);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [player, setPlayer] = useState<{ id: number; title: string; url: string } | null>(null);
  const [imagePreview, setImagePreview] = useState<{ id: number; title: string; url: string } | null>(null);
  const [filterTab, setFilterTab] = useState<LibraryFilterTabId>(() =>
    typeof window === "undefined" ? "all" : readLibraryFilterTabFromSearch(window.location.search),
  );
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<LibrarySortId>("newest");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<string>("Internal");
  const signedCacheRef = useRef(new Map<number, LibrarySignedFile>());
  const signedInflightRef = useRef(new Map<number, Promise<LibrarySignedFile>>());
  const signedFetchRef = useRef(utils.affiliateResources.adminSignedFile.fetch);
  signedFetchRef.current = utils.affiliateResources.adminSignedFile.fetch;

  const items = (list.data ?? []).map(toLibraryDocument);
  const tabCounts = libraryTabCounts(items, search);
  const literature = filterAndSortLibraryDocuments(
    items.filter((item) => !isReferenceLibraryDocument(item)),
    { tab: filterTab, query: search, sort },
  );
  const references = filterAndSortLibraryDocuments(
    items.filter((item) => isReferenceLibraryDocument(item)),
    { tab: filterTab, query: search, sort },
  );
  const listFiltered = filterTab !== "all" || search.trim() !== "";

  const upload = uploadProcedure.useMutation({
    onSuccess: (_result, input) => {
      toast.success(
        input.reference
          ? input.inAffiliateLibrary
            ? "Added to Reference, and published to the affiliate library"
            : "Added to Reference — not published to affiliates"
          : input.inAffiliateLibrary
            ? "Added to the internal library and to the affiliate library"
            : "Added to the internal library — admins only",
      );
      utils.affiliateLiterature.adminList.invalidate();
      setTitle("");
      lastSuggestionRef.current = null;
      suggestionForRef.current = null;
      setDescription("");
      setCategory("Internal");
      setReference(false);
      setInAffiliateLibrary(false);
      setSelectedFile(null);
      setFileError(null);
      setReadPercent(0);
      if (fileRef.current) fileRef.current.value = "";
    },
    onError: (error) => toast.error(error.message),
  });

  const update = updateProcedure.useMutation({
    onSuccess: (_result, input) => {
      if (input.title !== undefined || input.category !== undefined) {
        toast.success(tx("Document updated"));
        setEditingId(null);
      } else if (input.reference !== undefined && input.inAffiliateLibrary === undefined) {
        toast.success(input.reference ? "Marked as Reference — not published unless Affiliate library is ticked" : "Moved back to affiliate literature");
      } else {
        toast.success(
          input.inAffiliateLibrary
            ? "Added to the affiliate library"
            : "Removed from the affiliate library — internal, admins only",
        );
      }
      utils.affiliateLiterature.adminList.invalidate();
    },
    onError: (error) => toast.error(error.message),
    onSettled: () => setPendingId(null),
  });

  const remove = removeProcedure.useMutation({
    onSuccess: () => {
      toast.success(tx("Literature removed"));
      utils.affiliateLiterature.adminList.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  function toggleAffiliateLibrary(id: number, checked: boolean) {
    setPendingId(id);
    update.mutate({ id, inAffiliateLibrary: checked });
  }

  function toggleReference(id: number, checked: boolean) {
    setPendingId(id);
    update.mutate({ id, reference: checked });
  }

  function onCategory(next: LibraryCategory) {
    if (isReferenceLibraryCategory(next)) setReference(true);
    else if (isReferenceLibraryCategory(category)) setReference(false);
    setCategory(next);
  }

  function selectFilterTab(next: LibraryFilterTabId) {
    setFilterTab(next);
    if (typeof window === "undefined") return;
    const nextUrl = writeLibraryFilterTabToUrl(next);
    window.history.replaceState({}, "", nextUrl);
  }

  function startEdit(item: LibraryDocument) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditCategory(item.category);
  }

  function saveEdit(item: LibraryDocument) {
    const title = editTitle.trim();
    if (!title) {
      toast.error(tx("Add a title first."));
      return;
    }
    const category = editCategory.trim();
    if (!category) {
      toast.error(tx("Choose a category first."));
      return;
    }
    if (title === item.title && category === item.category) {
      setEditingId(null);
      return;
    }
    setPendingId(item.id);
    update.mutate({
      id: item.id,
      ...(title !== item.title ? { title } : {}),
      ...(category !== item.category ? { category } : {}),
    });
  }

  const loadSignedFile = useCallback(async (id: number): Promise<LibrarySignedFile> => {
    const cached = signedCacheRef.current.get(id);
    if (cached) return cached;
    const inflight = signedInflightRef.current.get(id);
    if (inflight) return inflight;
    const request = signedFetchRef.current({ id }).then((file) => {
      signedCacheRef.current.set(id, file);
      signedInflightRef.current.delete(id);
      return file;
    }).catch((error) => {
      signedInflightRef.current.delete(id);
      throw error;
    });
    signedInflightRef.current.set(id, request);
    return request;
  }, []);

  async function refreshSignedFile(id: number): Promise<LibrarySignedFile> {
    const file = await signedFetchRef.current({ id });
    signedCacheRef.current.set(id, file);
    return file;
  }

  /**
   * Open asks the utils proxy for a signed link. Calling `.fetch` on the
   * procedure itself is not a tRPC hook, and the client throws
   * `hooks[lastArg] is not a function` (minified: `e[i] is not a function`).
   */
  async function openDocument(item: { id: number; title: string; mimeType?: string | null; filename?: string | null }) {
    setOpeningId(item.id);
    try {
      const cached = signedCacheRef.current.get(item.id);
      const inflight = signedInflightRef.current.get(item.id);
      const file = cached ?? (inflight ? await inflight : await utils.affiliateResources.adminSignedFile.fetch({ id: item.id }));
      signedCacheRef.current.set(item.id, file);
      const mimeType = file.mimeType ?? item.mimeType;
      const filename = file.filename ?? item.filename;
      if (isLiteratureVideo(mimeType, filename)) {
        // The stored url is private. Play the signed link; do not navigate to it.
        setImagePreview(null);
        setPlayer({ id: item.id, title: item.title, url: file.url });
        return;
      }
      if (isLiteratureImage(mimeType, filename)) {
        // Show the signed image here. Do not navigate to the private storage path.
        setPlayer(null);
        setImagePreview({ id: item.id, title: item.title, url: file.url });
        return;
      }
      setPlayer(null);
      setImagePreview(null);
      window.open(file.url, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(literatureOpenMessage(error, `Could not open ${item.title}.`));
    } finally {
      setOpeningId(null);
    }
  }

  async function handleUpload() {
    if (!selectedFile || !title.trim()) {
      toast.error(tx("Add a title and choose a document first."));
      return;
    }
    let prepared = selectedFile;
    try {
      prepared = await prepareImageUploadFile(selectedFile);
    } catch (error) {
      const message = avifUploadErrorMessage(error);
      setFileError(message);
      toast.error(message);
      return;
    }
    const problem = literatureChoiceMessage(prepared);
    if (problem) {
      setFileError(problem);
      toast.error(problem);
      return;
    }
    setPreparing(true);
    setReadPercent(0);
    try {
      const dataBase64 = await readLiteratureDataUrl(prepared, setReadPercent);
      upload.mutate({
        title: title.trim(),
        description: description.trim() || null,
        category,
        filename: prepared.name,
        mimeType: literatureUploadMime(prepared),
        dataBase64,
        inAffiliateLibrary,
        reference,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not read the selected file.");
    } finally {
      setPreparing(false);
    }
  }

  function renderItem(item: LibraryDocument) {
    const inAffiliate = isAffiliateLibraryDocument(item);
    const isReference = isReferenceLibraryDocument(item);
    const inferred = inferredReferenceReason(item);
    const toggleNote = affiliateLibraryToggleNote(item);
    const video = isLiteratureVideo(item.mimeType, item.filename);
    const image = !video && (isLiteratureImage(item.mimeType, item.filename) || imagePreview?.id === item.id);
    const added = formatLibraryAddedDate(item.createdAt);
    const editing = editingId === item.id;
    const categoryOptions = LIBRARY_CATEGORIES.includes(item.category as LibraryCategory)
      ? LIBRARY_CATEGORIES
      : ([item.category, ...LIBRARY_CATEGORIES] as string[]);
    return (
      <div key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3" data-testid={`library-document-${item.id}`}>
        {video ? (
          <LibraryVideoThumb id={item.id} title={item.title} loadSignedFile={loadSignedFile} onPlay={() => void openDocument(item)} />
        ) : image ? <ImageIcon className="h-5 w-5 shrink-0 text-primary" data-testid={`library-image-icon-${item.id}`} /> : <FileText className="h-5 w-5 shrink-0 text-primary" />}
        <div className="min-w-[240px] flex-1">
          {editing ? (
            <div className="space-y-2" data-testid={`library-edit-${item.id}`}>
              <Input
                value={editTitle}
                onChange={(event) => setEditTitle(event.target.value)}
                aria-label={tx("Title for {0}", { "0": item.title })}
                data-testid={`library-edit-title-${item.id}`}
              />
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={editCategory}
                onChange={(event) => setEditCategory(event.target.value)}
                aria-label={tx("Category for {0}", { "0": item.title })}
                data-testid={`library-edit-category-${item.id}`}
              >
                {categoryOptions.map((option) => <option key={option} value={option}>{tx(option)}</option>)}
              </select>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={() => saveEdit(item)} disabled={pendingId === item.id}>{tx("Save")}</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setEditingId(null)}>{tx("Cancel")}</Button>
              </div>
            </div>
          ) : (
            <div className="font-medium">{item.title}</div>
          )}
          <div className="text-xs text-muted-foreground">{item.filename} · {formatBytes(item.sizeBytes)} · {item.category}</div>
          {(added || item.description) && (
            <div className="mt-1 line-clamp-2 text-xs text-muted-foreground" data-testid={`library-added-${item.id}`}>
              {added && item.description ? tx("Added {0} · {1}", { "0": added, "1": item.description }) : added ? tx("Added {0}", { "0": added }) : item.description}
            </div>
          )}
          {isReference && (
            <div className="mt-1 text-xs text-muted-foreground" data-testid={`library-reference-reason-${item.id}`}>
              {inferred
                ? tx("Reference because its {0}. It stays out of the affiliate library until you tick {1}.", { "0": inferred, "1": AFFILIATE_LIBRARY_SWITCH_LABEL })
                : tx("Marked Reference. It stays out of the affiliate library until you tick {0}.", { "0": AFFILIATE_LIBRARY_SWITCH_LABEL })}
            </div>
          )}
          {toggleNote && <div className="mt-1 text-xs text-muted-foreground" data-testid={`library-toggle-note-${item.id}`}>{toggleNote}</div>}
        </div>
        {isReference && <Badge variant="outline" data-testid={`library-reference-badge-${item.id}`}>{tx("Reference")}</Badge>}
        <Badge variant={inAffiliate ? "default" : "secondary"} className="gap-1" data-testid={`library-visibility-${item.id}`}>
          {inAffiliate ? <LockOpen className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
          {inAffiliate ? tx("Affiliate library") : tx("Internal")}
        </Badge>
        <label htmlFor={`library-reference-${item.id}`} className="flex items-center gap-2 text-xs text-muted-foreground">
          <Checkbox
            id={`library-reference-${item.id}`}
            checked={isReference}
            disabled={pendingId === item.id || Boolean(inferred)}
            onCheckedChange={(value) => toggleReference(item.id, value === true)}
            aria-label={tx("{0} for {1}", { "0": tx(REFERENCE_LIBRARY_SWITCH_LABEL), "1": item.title })}
          />
          {REFERENCE_LIBRARY_SWITCH_LABEL}
        </label>
        <label htmlFor={`library-affiliate-${item.id}`} className="flex items-center gap-2 text-xs text-muted-foreground">
          <Checkbox
            id={`library-affiliate-${item.id}`}
            checked={inAffiliate}
            disabled={pendingId === item.id}
            onCheckedChange={(value) => toggleAffiliateLibrary(item.id, value === true)}
            aria-label={tx("{0} for {1}", { "0": tx(AFFILIATE_LIBRARY_SWITCH_LABEL), "1": item.title })}
            aria-describedby={`library-visibility-help-${item.id}`}
          />
          {AFFILIATE_LIBRARY_SWITCH_LABEL}
        </label>
        <span id={`library-visibility-help-${item.id}`} className="sr-only">{libraryVisibilityDescription(item.visibility)}</span>
        {item.url ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-11 w-full gap-1.5 sm:h-8 sm:w-auto"
            disabled={openingId === item.id}
            onClick={() => openDocument(item)}
            aria-label={tx("{0} {1}", { "0": video ? "Play" : image ? "View" : "Open", "1": item.title })}
          >
            {video ? <PlayCircle className="h-3.5 w-3.5" /> : image ? <ImageIcon className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
            {openingId === item.id ? tx("Opening…") : video ? tx("Play") : image ? tx("View") : tx("Open")}
          </Button>
        ) : null}
        <Button type="button" size="sm" variant="outline" className="h-11 w-full gap-1.5 sm:h-8 sm:w-auto" onClick={() => startEdit(item)} aria-label={tx("Edit {0}", { "0": item.title })}>
          <Pencil className="h-3.5 w-3.5" />
          {tx("Edit")}
        </Button>
        <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => remove.mutate({ id: item.id })} aria-label={tx("Delete {0}", { "0": item.title })}><Trash2 className="h-4 w-4" /></Button>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="affiliate-literature-admin">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-semibold"><BookOpen className="h-5 w-5 text-primary" /> {tx("Literature Library")}</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          {tx("Every document here is internal to the admin team by default. Tick")} <strong className="font-medium text-foreground">{tx(AFFILIATE_LIBRARY_SWITCH_LABEL)}</strong> {tx("beside a document to also show it to signed-in affiliates in their portal library; untick it to take it back. Catalogs, cost sheets, price lists, and spec books sit in")} <strong className="font-medium text-foreground">{tx("Reference")}</strong> {tx("and are not published unless you tick")} {tx(AFFILIATE_LIBRARY_SWITCH_LABEL)} {tx("on that item. This checkbox never puts a document on the public site, and every tick is recorded with your name and the time. PNG, JPG, and WebP images and MP4 videos up to 24 MB can be added the same way. When Affiliate library is ticked, affiliates view an image or play a video in the Marketing Hub.")}
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">{tx("Add literature")}</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="affiliate-literature-title">{tx("Title")}</Label><Input id="affiliate-literature-title" value={title} onChange={(event) => { titleRef.current = event.target.value; setTitle(event.target.value); }} placeholder={tx("Website Improvement Proposal")} />{lastSuggestionRef.current != null && title === lastSuggestionRef.current ? <p className="text-xs text-muted-foreground" data-testid="library-title-suggested">{tx("Suggested from the file. Edit it if you like.")}</p> : null}</div>
            <div className="space-y-1.5"><Label htmlFor="affiliate-literature-description">{tx("Description")}</Label><Textarea id="affiliate-literature-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder={tx("What this document is for, and who may read it.")} rows={4} /></div>
          </div>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="affiliate-literature-category">{tx("Category")}</Label><select id="affiliate-literature-category" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={category} onChange={(event) => onCategory(event.target.value as LibraryCategory)}>{LIBRARY_CATEGORIES.map((option) => <option key={option} value={option}>{tx(option)}</option>)}</select></div>
            <div className="space-y-1.5">
              <Label htmlFor="affiliate-literature-file">{tx("Document")}</Label>
              <Input id="affiliate-literature-file" ref={fileRef} type="file" accept={LITERATURE_FILE_ACCEPT} className="max-w-full" aria-describedby="affiliate-literature-file-hint" onChange={(event) => void onFileChosen(event.target.files?.[0] ?? null)} />
              <p id="affiliate-literature-file-hint" className="text-xs text-muted-foreground">{tx("PDF, DOCX, XLSX, PPTX, TXT, PNG, JPG, WebP, AVIF, or MP4 up to 24 MB.")}</p>
              {selectedFile ? (
                <p className="break-all text-xs text-muted-foreground" data-testid="library-selected-file">
                  {literatureSelectionPrefix(selectedFile)}
                  {selectedFile.name} · {formatLiteratureBytes(selectedFile.size)}
                </p>
              ) : null}
              {fileError ? <p role="alert" className="text-sm text-destructive" data-testid="library-file-error">{fileError}</p> : null}
            </div>
            <label htmlFor="affiliate-literature-new-reference" className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
              <span>
                <span className="block font-medium">{tx(REFERENCE_LIBRARY_SWITCH_LABEL)}</span>
                <span className="text-xs text-muted-foreground">{tx("On files this under Reference. It is not published to affiliates unless you also tick")} {tx(AFFILIATE_LIBRARY_SWITCH_LABEL)}.</span>
              </span>
              <Checkbox id="affiliate-literature-new-reference" checked={reference} onCheckedChange={(value) => setReference(value === true)} />
            </label>
            <label htmlFor="affiliate-literature-new-affiliate-library" className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
              <span>
                <span className="block font-medium">{tx(AFFILIATE_LIBRARY_SWITCH_LABEL)}</span>
                <span className="text-xs text-muted-foreground">{tx("Off keeps this document admin-only. On shows it to signed-in affiliates. Neither one makes it public.")}</span>
              </span>
              <Checkbox id="affiliate-literature-new-affiliate-library" checked={inAffiliateLibrary} onCheckedChange={(value) => setInAffiliateLibrary(value === true)} />
            </label>
            {preparing || upload.isPending ? (
              <div role="status" aria-live="polite" data-testid="library-upload-status" className="space-y-2">
                <Progress value={preparing ? readPercent : 100} aria-label={preparing ? tx("Reading the file") : tx("Uploading")} className={upload.isPending && !preparing ? "animate-pulse" : undefined} />
                <p className="text-xs text-muted-foreground">
                  {preparing ? tx("Reading the file… {0}%", { "0": readPercent }) : tx("Uploading… A large video can take a minute. Leave this tab open.")}
                </p>
              </div>
            ) : null}
            <Button type="button" className="h-11 w-full gap-2 sm:w-auto" onClick={handleUpload} disabled={preparing || upload.isPending || !selectedFile || !title.trim() || Boolean(fileError)} aria-busy={preparing || upload.isPending}><Upload className="h-4 w-4" />{preparing ? tx("Reading file…") : upload.isPending ? tx("Uploading…") : tx("Add to library")}</Button>
          </div>
        </CardContent>
      </Card>

      {player ? (
        <Card data-testid="library-admin-player">
          <CardHeader className="pb-3"><CardTitle className="text-base">{tx("Playing")} {player.title}</CardTitle></CardHeader>
          <CardContent>
            <LiteratureVideo
              src={player.url}
              title={player.title}
              onRefresh={async () => {
                const file = await refreshSignedFile(player.id);
                return file.url;
              }}
            />
          </CardContent>
        </Card>
      ) : null}

      {imagePreview ? (
        <Card data-testid="library-admin-image">
          <CardHeader className="pb-3"><CardTitle className="text-base">{tx("Viewing")} {imagePreview.title}</CardTitle></CardHeader>
          <CardContent>
            <img
              src={imagePreview.url}
              alt={imagePreview.title}
              className="mx-auto max-h-[32rem] w-full max-w-full rounded-md bg-muted object-contain"
              data-testid="literature-image"
            />
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-3" data-testid="library-admin-filters">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={tx("Library categories")} data-testid="library-category-tabs">
          {LIBRARY_FILTER_TABS.map((tab) => {
            const selected = filterTab === tab.id;
            return (
              <Button
                key={tab.id}
                type="button"
                size="sm"
                variant={selected ? "default" : "outline"}
                role="tab"
                aria-selected={selected}
                data-testid={`library-tab-${tab.id}`}
                onClick={() => selectFilterTab(tab.id)}
              >
                {tx(tab.label)} ({tabCounts[tab.id]})
              </Button>
            );
          })}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="min-w-[220px] flex-1 space-y-1.5">
            <Label htmlFor="affiliate-literature-search">{tx("Search")}</Label>
            <Input
              id="affiliate-literature-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={tx("Search title or description")}
              data-testid="library-search"
            />
          </div>
          <div className="space-y-1.5 sm:w-44">
            <Label htmlFor="affiliate-literature-sort">{tx("Sort")}</Label>
            <select
              id="affiliate-literature-sort"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={sort}
              onChange={(event) => setSort(event.target.value as LibrarySortId)}
              data-testid="library-sort"
            >
              {LIBRARY_SORTS.map((option) => <option key={option.id} value={option.id}>{tx(option.label)}</option>)}
            </select>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">{tx("Affiliate literature")}</CardTitle></CardHeader>
        <CardContent>
          {list.isLoading ? <div className="flex justify-center py-8"><Spinner /></div> : !literature.length ? (
            <div className="rounded-md border border-dashed p-10 text-center text-sm text-muted-foreground">
              {listFiltered ? tx("No documents match this view.") : tx("No affiliate literature has been added yet.")}
            </div>
          ) : (
            <div className="divide-y divide-border rounded-md border" data-testid="library-section-literature">
              {literature.map(renderItem)}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{tx("Reference")}</CardTitle>
          <p className="text-sm text-muted-foreground">{tx("Catalogs, installation cost sheets, price lists, and spec books. These stay in the library for the admin team and are not published to affiliates unless Affiliate library is ticked on that row.")}</p>
        </CardHeader>
        <CardContent>
          {list.isLoading ? null : !references.length ? (
            <div className="rounded-md border border-dashed p-10 text-center text-sm text-muted-foreground" data-testid="library-section-reference-empty">
              {listFiltered ? tx("No documents match this view.") : tx("No reference documents.")}
            </div>
          ) : (
            <div className="divide-y divide-border rounded-md border" data-testid="library-section-reference">
              {references.map(renderItem)}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
