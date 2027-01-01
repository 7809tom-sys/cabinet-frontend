import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import {
  FLIP_CABINET_KINDS,
  FLIP_FRONT_KIND_LABELS,
  FLIP_FRONT_KINDS,
  FLIP_ITEM_KIND_LABELS,
  FLIP_ITEM_KINDS,
  flipConfidenceBand,
  type FlipFrontKind,
  type FlipItemKind,
} from "@shared/flipLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FlipConfidenceBadge } from "./FlipConfidenceBadge";
import type {
  FlipLayoutFrontDraft,
  FlipLayoutItemDraft,
} from "./flipLayoutDraft";

function FieldLabel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground ${className}`}
    >
      {children}
    </span>
  );
}

function NumberField({
  label,
  value,
  onChange,
  disabled,
  placeholder = "e.g. 24 or 24 1/2",
  testId,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  testId?: string;
}) {
  return (
    <label className="block">
      <FieldLabel>{label} (in)</FieldLabel>
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        className="mt-1 h-8 text-xs"
        inputMode="text"
        autoComplete="off"
        aria-label={`${label} in inches`}
        data-testid={testId}
      />
    </label>
  );
}

export function FlipLayoutItemCard({
  item,
  disabled = false,
  onChange,
  onDelete,
  onAddFront,
  onPatchFront,
  onDeleteFront,
}: {
  item: FlipLayoutItemDraft;
  disabled?: boolean;
  onChange: (patch: Partial<FlipLayoutItemDraft>) => void;
  onDelete: () => void;
  onAddFront: (kind: FlipFrontKind) => void;
  onPatchFront: (uid: string, patch: Partial<FlipLayoutFrontDraft>) => void;
  onDeleteFront: (uid: string) => void;
}) {
  const [open, setOpen] = useState(() => {
    if (item.needsInput || item.source === "customer") return true;
    if (item.confidence < 0.75) return true;
    if (!item.widthText.trim() || !item.heightText.trim()) return true;
    return item.fronts.some((front) => front.needsInput || front.confidence < 0.75);
  });

  useEffect(() => {
    if (item.needsInput) setOpen(true);
  }, [item.needsInput]);

  const kindLabel = FLIP_ITEM_KIND_LABELS[item.kind];
  const band = flipConfidenceBand(item.confidence);
  const reviewReasons = item.reviewReasons ?? [];
  const cardBorder = item.needsInput
    ? "border-fuchsia-300"
    : reviewReasons.length > 0
      ? "border-amber-400"
    : band === "low"
      ? "border-rose-300"
      : band === "medium"
        ? "border-amber-300"
        : "border-border";
  const headerBackground = item.needsInput
    ? "bg-fuchsia-50/60 dark:bg-fuchsia-950/20"
    : reviewReasons.length > 0
      ? "bg-amber-50/70 dark:bg-amber-950/20"
    : band === "low"
      ? "bg-rose-50/50 dark:bg-rose-950/20"
      : band === "medium"
        ? "bg-amber-50/40 dark:bg-amber-950/20"
        : "bg-card";
  const isCabinet = (FLIP_CABINET_KINDS as readonly string[]).includes(item.kind);

  function changeKind(next: FlipItemKind) {
    if (next === "unknown") {
      onChange({
        kind: next,
        needsInput: true,
        needsInputReason: item.needsInputReason || "Add the item type and measurements.",
      });
      return;
    }
    onChange({ kind: next });
  }

  function toggleNeedsInput(checked: boolean) {
    onChange({
      needsInput: checked,
      needsInputReason: checked ? item.needsInputReason : "",
    });
  }

  function toggleFrontNeedsInput(frontUid: string, checked: boolean) {
    const front = item.fronts.find((entry) => entry.uid === frontUid);
    onPatchFront(frontUid, {
      needsInput: checked,
      needsInputReason: checked ? front?.needsInputReason ?? "" : "",
    });
  }

  return (
    <div
      className={`rounded-lg border bg-card shadow-sm ${cardBorder}`}
      data-testid="flip-layout-item"
    >
      <div className={`flex items-start gap-2 rounded-t-lg p-3 ${headerBackground}`}>
        <button
          type="button"
          className="flex min-w-0 flex-1 items-start gap-2 text-left"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          aria-label={`${open ? "Collapse" : "Expand"} ${item.label || kindLabel}`}
        >
          <span className="mt-0.5 shrink-0 text-muted-foreground">
            {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-semibold">
                {item.label.trim() || kindLabel}
              </span>
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                {kindLabel}
              </span>
              {item.needsInput && (
                <span className="rounded-full border border-fuchsia-300 bg-fuchsia-50 px-1.5 py-0.5 text-[9px] font-bold text-fuchsia-800">
                  NEEDS YOUR INPUT
                </span>
              )}
              {reviewReasons.length > 0 && (
                <span
                  className="rounded-full border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-900"
                  data-testid="flip-review-flag"
                >
                  REVIEW
                </span>
              )}
              <span
                className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${
                  item.tapeConfirmed
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                    : "border-amber-300 bg-amber-50 text-amber-900"
                }`}
              >
                {item.tapeConfirmed ? "TAPE-CONFIRMED" : "ESTIMATE"}
              </span>
            </span>
            <span className="mt-1 block text-[11px] tabular-nums text-muted-foreground">
              Left {item.leftText.trim() || "—"}″ · {item.widthText.trim() || "—"}″ wide ·{" "}
              {item.heightText.trim() || "—"}″ high · Bottom {item.bottomText.trim() || "—"}″
            </span>
          </span>
        </button>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <FlipConfidenceBadge confidence={item.confidence} source={item.source} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onDelete}
            disabled={disabled}
            aria-label={`Delete ${item.label || kindLabel}`}
            data-testid="flip-layout-item-delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {open && (
        <div className="space-y-3 border-t p-3">
          {reviewReasons.length > 0 && (
            <div
              className="rounded-md border border-amber-300 bg-amber-50 p-2 text-[11px] leading-5 text-amber-950"
              data-testid="flip-review-reasons"
            >
              <p className="font-semibold">Check this cabinet before ordering</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {reviewReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)]">
            <label className="block">
              <FieldLabel>Kind</FieldLabel>
              <select
                value={item.kind}
                onChange={(event) => changeKind(event.target.value as FlipItemKind)}
                disabled={disabled}
                className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                aria-label="Item kind"
              >
                {FLIP_ITEM_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {FLIP_ITEM_KIND_LABELS[kind]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <FieldLabel>Label</FieldLabel>
              <Input
                value={item.label}
                onChange={(event) => onChange({ label: event.target.value })}
                disabled={disabled}
                className="mt-1 h-8 text-xs"
                maxLength={160}
                aria-label="Item label"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <NumberField
              label="Left"
              value={item.leftText}
              onChange={(value) => onChange({ leftText: value })}
              disabled={disabled}
            />
            <NumberField
              label="Width"
              value={item.widthText}
              onChange={(value) => onChange({ widthText: value })}
              disabled={disabled}
            />
            <NumberField
              label="Height"
              value={item.heightText}
              onChange={(value) => onChange({ heightText: value })}
              disabled={disabled}
            />
            <NumberField
              label="Bottom"
              value={item.bottomText}
              onChange={(value) => onChange({ bottomText: value })}
              disabled={disabled}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px]">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={item.tapeConfirmed}
                onChange={(event) => onChange({ tapeConfirmed: event.target.checked })}
                disabled={disabled}
                className="h-4 w-4 accent-[#b88a3d]"
              />
              Tape-confirmed
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={item.needsInput}
                onChange={(event) => toggleNeedsInput(event.target.checked)}
                disabled={disabled}
                className="h-4 w-4 accent-fuchsia-600"
              />
              Still needs my input
            </label>
          </div>

          {item.needsInput && (
            <label className="block">
              <FieldLabel>What still needs your input?</FieldLabel>
              <Input
                value={item.needsInputReason}
                onChange={(event) => onChange({ needsInputReason: event.target.value })}
                disabled={disabled}
                className="mt-1 h-8 text-xs"
                maxLength={500}
                placeholder="For example: the dishwasher is hidden behind the island."
                aria-label="Needs-input reason"
              />
            </label>
          )}

          {item.notes && (
            <p className="rounded-md bg-muted/60 px-2 py-1.5 text-[11px] leading-5 text-muted-foreground">
              AI note: {item.notes}
            </p>
          )}

          {isCabinet && (
            <div className="rounded-md border bg-muted/20 p-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold">
                    Doors &amp; drawer fronts ({item.fronts.length})
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    Each front keeps its own confidence and tape confirmation.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onAddFront("door")}
                    disabled={disabled}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Door
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onAddFront("drawer_front")}
                    disabled={disabled}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Drawer front
                  </Button>
                </div>
              </div>

              {item.fronts.length === 0 ? (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  No door or drawer fronts are listed for this cabinet yet.
                </p>
              ) : (
                <div className="mt-2 space-y-2">
                  {item.fronts.map((front) => (
                    <div key={front.uid} className="rounded-md border bg-background p-2">
                      <div className="flex flex-wrap items-start gap-2">
                        <select
                          value={front.kind}
                          onChange={(event) =>
                            onPatchFront(front.uid, {
                              kind: event.target.value as FlipFrontKind,
                            })
                          }
                          disabled={disabled}
                          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                          aria-label="Front kind"
                        >
                          {FLIP_FRONT_KINDS.map((kind) => (
                            <option key={kind} value={kind}>
                              {FLIP_FRONT_KIND_LABELS[kind]}
                            </option>
                          ))}
                        </select>
                        <Input
                          value={front.label}
                          onChange={(event) =>
                            onPatchFront(front.uid, { label: event.target.value })
                          }
                          disabled={disabled}
                          className="h-8 min-w-[120px] flex-1 text-xs"
                          maxLength={80}
                          aria-label="Front label"
                        />
                        <FlipConfidenceBadge
                          confidence={front.confidence}
                          source={front.source}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => onDeleteFront(front.uid)}
                          disabled={disabled}
                          aria-label={`Delete ${front.label || "front"}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                        <NumberField
                          label="Front width"
                          value={front.widthText}
                          onChange={(value) =>
                            onPatchFront(front.uid, { widthText: value })
                          }
                          disabled={disabled}
                        />
                        <NumberField
                          label="Front height"
                          value={front.heightText}
                          onChange={(value) =>
                            onPatchFront(front.uid, { heightText: value })
                          }
                          disabled={disabled}
                        />
                        <div className="flex flex-wrap items-center gap-3 pb-1 text-[11px]">
                          <label className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={front.tapeConfirmed}
                              onChange={(event) =>
                                onPatchFront(front.uid, {
                                  tapeConfirmed: event.target.checked,
                                })
                              }
                              disabled={disabled}
                              className="h-4 w-4 accent-[#b88a3d]"
                            />
                            Tape
                          </label>
                          <label className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={front.needsInput}
                              onChange={(event) =>
                                toggleFrontNeedsInput(front.uid, event.target.checked)
                              }
                              disabled={disabled}
                              className="h-4 w-4 accent-fuchsia-600"
                            />
                            Needs input
                          </label>
                        </div>
                      </div>
                      {front.needsInput && (
                        <Input
                          value={front.needsInputReason}
                          onChange={(event) =>
                            onPatchFront(front.uid, {
                              needsInputReason: event.target.value,
                            })
                          }
                          disabled={disabled}
                          className="mt-2 h-8 text-xs"
                          maxLength={400}
                          placeholder="What still needs your input for this front?"
                          aria-label="Front needs-input reason"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
