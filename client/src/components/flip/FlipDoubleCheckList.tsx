import { useState } from "react";
import { FLIP_ITEM_KIND_LABELS } from "@shared/flipLayout";
import { formatInches, parseInchInput } from "@shared/flipMyKitchen";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { FlipLayoutItemDraft } from "./flipLayoutDraft";

type CheckWall = { id: number; label: string; items: readonly FlipLayoutItemDraft[] };
const RED = { fill: "#fecaca", stroke: "#dc2626" };
const GREEN = { fill: "#bbf7d0", stroke: "#16a34a" };
const inches = (text: string) => {
  const value = parseInchInput(text.trim());
  return value != null && value > 0 ? value : null;
};
const show = (text: string) => {
  const value = inches(text);
  return value == null ? "?" : formatInches(value);
};

/**
 * The customer's last look: every line is red until they click Correct or type
 * the right size, then it turns green. Pointing at a line lights up that cabinet.
 */
export function FlipDoubleCheckList({
  walls,
  ceilingIn,
  disabled = false,
  onPatch,
}: {
  walls: readonly CheckWall[];
  ceilingIn: number | null;
  disabled?: boolean;
  onPatch: (wallId: number, itemKey: string, patch: Partial<FlipLayoutItemDraft>) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const shown = walls.filter((wall) => wall.items.length > 0);
  const total = shown.reduce((sum, wall) => sum + wall.items.length, 0);
  if (total === 0) return null;
  const done = shown.reduce((sum, wall) => sum + wall.items.filter((item) => item.tapeConfirmed).length, 0);

  return (
    <Card data-testid="flip-double-check">
      <CardHeader className="pb-2">
        <CardTitle className="font-serif text-lg">Please double-check this list</CardTitle>
        <p className="text-sm text-muted-foreground">
          Point at a line to see which cabinet it is. Click Correct, or type the right size. It turns green when it is confirmed.
        </p>
        <p className={`text-sm font-semibold ${done === total ? "text-green-700" : "text-red-700"}`} role="status">
          {done === total ? "Everything is confirmed." : `${done} of ${total} confirmed`}
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {shown.map((wall) => {
          const items = [...wall.items].sort((a, b) => (parseInchInput(a.leftText) ?? 0) - (parseInchInput(b.leftText) ?? 0));
          const boxes = items.map((item) => ({
            left: parseInchInput(item.leftText) ?? 0,
            width: inches(item.widthText) ?? 0,
            height: inches(item.heightText) ?? 0,
            bottom: parseInchInput(item.bottomText) ?? 0,
          }));
          const length = Math.max(24, ...boxes.map((box) => box.left + box.width));
          const ceiling = Math.max(ceilingIn ?? 96, ...boxes.map((box) => box.bottom + box.height));
          return (
            <section key={wall.id} aria-label={wall.label} className="grid gap-4 lg:grid-cols-2">
              <div>
                <p className="mb-2 text-sm font-semibold">{wall.label}</p>
                <svg viewBox={`-2 -2 ${length + 4} ${ceiling + 4}`} className="max-h-72 w-full rounded border bg-white" role="img" aria-label={`Drawing of ${wall.label} with numbered cabinets`}>
                  {items.map((item, index) => {
                    const box = boxes[index]!;
                    if (box.width <= 0 || box.height <= 0) return null;
                    const paint = item.tapeConfirmed ? GREEN : RED;
                    const key = `${wall.id}:${item.key}`;
                    const lit = active === key;
                    const y = ceiling - box.bottom - box.height;
                    return (
                      <g key={item.key} onMouseEnter={() => setActive(key)} onClick={() => setActive(key)} data-active={lit || undefined}>
                        <rect x={box.left} y={y} width={box.width} height={box.height} fill={paint.fill} fillOpacity={lit ? 1 : 0.45} stroke={lit ? "#1d4ed8" : paint.stroke} strokeWidth={lit ? 2.5 : 0.8} />
                        <text x={box.left + box.width / 2} y={y + box.height / 2 + 3} textAnchor="middle" fontSize={8} fontWeight={700} fill="#0f172a">{index + 1}</text>
                      </g>
                    );
                  })}
                </svg>
              </div>
              <ol className="space-y-2">
                {items.map((item, index) => (
                  <CheckLine
                    key={item.key}
                    number={index + 1}
                    item={item}
                    disabled={disabled}
                    lit={active === `${wall.id}:${item.key}`}
                    onPoint={() => setActive(`${wall.id}:${item.key}`)}
                    onPatch={(patch) => onPatch(wall.id, item.key, patch)}
                  />
                ))}
              </ol>
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
}

function CheckLine({ number, item, lit, disabled, onPoint, onPatch }: {
  number: number;
  item: FlipLayoutItemDraft;
  lit: boolean;
  disabled: boolean;
  onPoint: () => void;
  onPatch: (patch: Partial<FlipLayoutItemDraft>) => void;
}) {
  const [typed, setTyped] = useState(false);
  const ready = inches(item.widthText) != null && inches(item.heightText) != null;
  const confirm = () => {
    if (!ready) return;
    setTyped(false);
    onPatch({ tapeConfirmed: true, needsInput: false, needsInputReason: "" });
  };
  const type = (patch: Partial<FlipLayoutItemDraft>) => {
    setTyped(true);
    onPatch({ ...patch, tapeConfirmed: false });
  };
  const name = item.label.trim() || FLIP_ITEM_KIND_LABELS[item.kind];
  return (
    <li
      onMouseEnter={onPoint}
      onFocus={onPoint}
      onClick={onPoint}
      onBlur={(event) => {
        // Leaving the line after typing a good size confirms it.
        if (typed && !event.currentTarget.contains(event.relatedTarget as Node | null)) confirm();
      }}
      data-confirmed={item.tapeConfirmed}
      className={`rounded-md border-2 p-2 ${item.tapeConfirmed ? "border-green-600 bg-green-50" : "border-red-600 bg-red-50"} ${lit ? "ring-2 ring-blue-600" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-900">
        <span aria-hidden className={`h-3 w-3 shrink-0 rounded-full ${item.tapeConfirmed ? "bg-green-600" : "bg-red-600"}`} />
        <span className="min-w-32 flex-1 font-medium">{number}. {name}</span>
        <label className="flex items-center gap-1">W
          <Input className="h-8 w-20 bg-white" value={item.widthText} disabled={disabled} aria-label={`Width of ${number}, ${name}, in inches`} onChange={(event) => type({ widthText: event.target.value })} onKeyDown={(event) => event.key === "Enter" && confirm()} />
        </label>
        <label className="flex items-center gap-1">H
          <Input className="h-8 w-20 bg-white" value={item.heightText} disabled={disabled} aria-label={`Height of ${number}, ${name}, in inches`} onChange={(event) => type({ heightText: event.target.value })} onKeyDown={(event) => event.key === "Enter" && confirm()} />
        </label>
        {item.tapeConfirmed ? (
          <span className="w-24 text-center font-semibold text-green-700">Confirmed</span>
        ) : (
          <Button type="button" size="sm" className="w-24" disabled={disabled || !ready} onClick={confirm}>Correct</Button>
        )}
      </div>
      {!item.tapeConfirmed && (
        <p className="mt-1 text-xs text-red-800">
          {item.needsInput && item.needsInputReason ? `${item.needsInputReason} ` : ""}
          {ready ? `Is ${show(item.widthText)} in wide by ${show(item.heightText)} in high correct?` : "Type a width and a height, like 24 or 24 1/2."}
        </p>
      )}
    </li>
  );
}
