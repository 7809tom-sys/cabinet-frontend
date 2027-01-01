import { useState, type KeyboardEvent } from "react";
import { FLIP_CABINET_KINDS, FLIP_ITEM_KIND_LABELS } from "@shared/flipLayout";
import { formatInches, parseInchInput } from "@shared/flipMyKitchen";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MAX_FRONTS_OF_A_KIND, frontBoxes, frontNames, frontProblem, setFrontCounts, type FrontBox } from "@/lib/refaceFronts";
import type { FlipLayoutFrontDraft, FlipLayoutItemDraft } from "./flipLayoutDraft";

type CheckWall = { id: number; label: string; items: readonly FlipLayoutItemDraft[] };
const RED = { fill: "#fecaca", stroke: "#dc2626" };
const PLAIN = { fill: "#f8fafc", stroke: "#475569" };
const GREEN = { fill: "#bbf7d0", stroke: "#16a34a" };
const letter = (index: number) => String.fromCharCode(97 + index);
const inches = (text: string) => {
  const value = parseInchInput(text.trim());
  return value != null && value > 0 ? value : null;
};
const show = (text: string) => {
  const value = inches(text);
  return value == null ? "?" : formatInches(value);
};

const isCabinet = (item: FlipLayoutItemDraft) => (FLIP_CABINET_KINDS as readonly string[]).includes(item.kind);
const widthFieldId = (wallId: number, itemKey: string, frontUid: string) => `front-width-${wallId}-${itemKey}-${frontUid}`;
/** After one piece is done, go to the next one still red. */
const goToNext = () => setTimeout(() => {
  const inputs = Array.from(document.querySelector("[data-front][data-confirmed=false]")?.querySelectorAll("input") ?? []);
  // A copied size is already there, so start at the blank one.
  (inputs.find((input) => !input.value.trim()) ?? inputs[0])?.focus();
}, 0);

/**
 * The customer's last look: every line is red until they click Correct or type
 * the right size, then it turns green. Pointing at a line lights up that cabinet.
 * For refacing, every door and drawer front is its own line, and tapping it in the
 * drawing goes straight to its size. In the designer the cabinet sizes are known,
 * so only the fronts are asked for.
 */
export function FlipDoubleCheckList({
  walls,
  ceilingIn,
  disabled = false,
  showFronts = true,
  boxesKnown = false,
  onPatch,
}: {
  walls: readonly CheckWall[];
  ceilingIn: number | null;
  disabled?: boolean;
  showFronts?: boolean;
  boxesKnown?: boolean;
  onPatch: (wallId: number, itemKey: string, patch: Partial<FlipLayoutItemDraft>) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const shown = walls.filter((wall) => wall.items.length > 0);
  const all = shown.flatMap((wall) => wall.items);
  const pieces = showFronts ? all.filter(isCabinet).flatMap((item) => item.fronts) : [];
  // A cabinet with no fronts listed still has doors to find.
  const unlisted = showFronts ? all.filter((item) => isCabinet(item) && item.fronts.length === 0).length : 0;
  const total = (boxesKnown ? 0 : all.length) + pieces.length;
  if (all.length === 0) return null;
  const done = (boxesKnown ? 0 : all.filter((item) => item.tapeConfirmed).length) + pieces.filter((front) => front.tapeConfirmed).length;

  return (
    <Card data-testid="flip-double-check">
      <CardHeader className="pb-2">
        <CardTitle className="font-serif text-lg">{boxesKnown ? "Doors and drawers" : "Please double-check this list"}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {boxesKnown
            ? "Typical sizes are filled in. Measure each piece, then click Correct or type the right size. It stays red until you confirm it."
            : "Point at a line to see which cabinet it is. Click Correct, or type the right size. It turns green when it is confirmed."}
          {showFronts && !boxesKnown ? " For refacing, every door and drawer needs its own size. Measure the piece itself, edge to edge." : ""}
        </p>
        <p className={`text-sm font-semibold ${done === total && unlisted === 0 ? "text-green-700" : "text-red-700"}`} role="status">
          {done === total && unlisted === 0 ? "Everything is confirmed." : `${done} of ${total} confirmed`}
          {unlisted > 0 ? `. ${unlisted} ${unlisted === 1 ? "cabinet has" : "cabinets have"} no doors or drawers listed.` : ""}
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
          const faces = items.map((item, index) => {
            const box = boxes[index]!;
            return showFronts && isCabinet(item) && box.width > 0 && box.height > 0 ? frontBoxes(item, box) : [];
          });
          const length = Math.max(24, ...boxes.map((box) => box.left + box.width));
          const ceiling = Math.max(ceilingIn ?? 96, ...boxes.map((box) => box.bottom + box.height));
          return (
            <section key={wall.id} aria-label={wall.label} className="grid gap-4 lg:grid-cols-2">
              <div>
                <p className="mb-2 text-sm font-semibold">{wall.label}</p>
                <svg viewBox={`-2 -2 ${length + 4} ${ceiling + 4}`} className="max-h-96 w-full rounded border bg-white" role="img" aria-label={`Drawing of ${wall.label} with numbered cabinets`}>
                  {items.map((item, index) => {
                    const box = boxes[index]!;
                    if (box.width <= 0 || box.height <= 0) return null;
                    const face = faces[index]!;
                    const paint = boxesKnown ? PLAIN : item.tapeConfirmed ? GREEN : RED;
                    const key = `${wall.id}:${item.key}`;
                    const lit = active === key;
                    const y = ceiling - box.bottom - box.height;
                    return (
                      <g key={item.key} onMouseEnter={() => setActive(key)} onClick={() => setActive(key)} data-active={lit || undefined}>
                        <rect x={box.left} y={y} width={box.width} height={box.height} fill={paint.fill} fillOpacity={lit ? 1 : 0.45} stroke={lit ? "#1d4ed8" : paint.stroke} strokeWidth={lit ? 2.5 : 0.8} />
                        {face.length === 0 && <text x={box.left + box.width / 2} y={y + box.height / 2 + 3} textAnchor="middle" fontSize={8} fontWeight={700} fill="#0f172a">{index + 1}</text>}
                        {face.map((front, at) => {
                          const piece = item.fronts[at]!;
                          const color = piece.tapeConfirmed ? GREEN : RED;
                          const pointed = active === `${key}:${piece.uid}`;
                          const size = Math.max(3.5, Math.min(7, front.width / 3, front.height * 0.8));
                          return (
                            <g
                              key={piece.uid}
                              role="button"
                              aria-label={`Size ${index + 1}${letter(at)}`}
                              data-front-shape={piece.uid}
                              className="cursor-pointer"
                              onMouseEnter={(event) => { event.stopPropagation(); setActive(`${key}:${piece.uid}`); }}
                              onClick={(event) => {
                                event.stopPropagation();
                                setActive(`${key}:${piece.uid}`);
                                document.getElementById(widthFieldId(wall.id, item.key, piece.uid))?.focus();
                              }}
                            >
                              <rect x={front.x + 0.5} y={ceiling - front.y - front.height + 0.5} width={Math.max(1, front.width - 1)} height={Math.max(1, front.height - 1)} fill={color.fill} stroke={pointed ? "#1d4ed8" : color.stroke} strokeWidth={pointed ? 2 : 0.6} />
                              <text x={front.x + front.width / 2} y={ceiling - front.y - front.height / 2 + size / 3} textAnchor="middle" fontSize={size} fontWeight={700} fill="#0f172a" pointerEvents="none">{index + 1}{letter(at)}</text>
                            </g>
                          );
                        })}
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
                    boxKnown={boxesKnown}
                    faces={showFronts && isCabinet(item) ? faces[index]! : null}
                    activeFront={active?.startsWith(`${wall.id}:${item.key}:`) ? active.slice(`${wall.id}:${item.key}:`.length) : null}
                    fieldId={(uid) => widthFieldId(wall.id, item.key, uid)}
                    onPointFront={(uid) => setActive(`${wall.id}:${item.key}:${uid}`)}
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

function CheckLine({ number, item, lit, disabled, boxKnown, faces, activeFront, fieldId, onPointFront, onPoint, onPatch }: {
  boxKnown: boolean;
  /** Null when this line has no doors or drawers to size. */
  faces: readonly FrontBox[] | null;
  activeFront: string | null;
  fieldId: (uid: string) => string;
  onPointFront: (uid: string) => void;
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
  const cabinet = { width: inches(item.widthText) ?? 0, height: inches(item.heightText) ?? 0 };
  const names = faces && faces.length === item.fronts.length ? frontNames(item.fronts, faces) : item.fronts.map((front) => front.label);
  const count = (kind: FlipLayoutFrontDraft["kind"]) => item.fronts.filter((front) => front.kind === kind).length;
  const setFronts = (fronts: FlipLayoutFrontDraft[]) => onPatch({ fronts });
  const green = boxKnown ? item.fronts.length > 0 && item.fronts.every((front) => front.tapeConfirmed) : item.tapeConfirmed;
  return (
    <li
      onMouseEnter={onPoint}
      onFocus={(event) => { if (!(event.target as HTMLElement).closest('[data-front]')) onPoint(); }}
      onClick={onPoint}
      onBlur={(event) => {
        // Leaving the line after typing a good size confirms it.
        if (typed && !event.currentTarget.contains(event.relatedTarget as Node | null)) confirm();
      }}
      data-confirmed={green}
      className={`rounded-md border-2 p-2 ${green ? "border-green-600 bg-green-50" : "border-red-600 bg-red-50"} ${lit ? "ring-2 ring-blue-600" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-900">
        <span aria-hidden className={`h-3 w-3 shrink-0 rounded-full ${green ? "bg-green-600" : "bg-red-600"}`} />
        <span className="min-w-32 flex-1 font-medium">{number}. {name}</span>
        {boxKnown ? <span className="text-slate-600">{show(item.widthText)} wide by {show(item.heightText)} high</span> : <>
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
        </>}
      </div>
      {!item.tapeConfirmed && !boxKnown && (
        <p className="mt-1 text-xs text-red-800">
          {item.needsInput && item.needsInputReason ? `${item.needsInputReason} ` : ""}
          {ready ? `Is ${show(item.widthText)} in wide by ${show(item.heightText)} in high correct?` : "Type a width and a height, like 24 or 24 1/2."}
        </p>
      )}
      {faces && (
        <div className="mt-2 space-y-1 border-t border-slate-300 pt-2" onBlur={(event) => event.stopPropagation()}>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-900">
            {(["drawer_front", "door"] as const).map((kind) => (
              <label key={kind} className="flex items-center gap-1 font-medium">{kind === "door" ? "Doors" : "Drawers"}
                <select
                  className="h-8 rounded border bg-white px-1"
                  value={count(kind)}
                  disabled={disabled}
                  aria-label={`Number of ${kind === "door" ? "doors" : "drawers"} on ${number}, ${name}`}
                  onChange={(event) => setFronts(setFrontCounts(item.fronts, kind === "drawer_front" ? Number(event.target.value) : count("drawer_front"), kind === "door" ? Number(event.target.value) : count("door")))}
                >
                  {Array.from({ length: Math.max(MAX_FRONTS_OF_A_KIND, count(kind)) + 1 }, (_, value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            ))}
            {item.fronts.length === 0 && <span className="text-red-800">How many doors and drawers does this cabinet have?</span>}
          </div>
          {item.fronts.map((front, index) => (
            <FrontLine
              key={front.uid}
              id={fieldId(front.uid)}
              code={`${number}${letter(index)}`}
              name={names[index] ?? front.label}
              front={front}
              cabinet={cabinet}
              disabled={disabled}
              lit={activeFront === front.uid}
              onPoint={() => onPointFront(front.uid)}
              onPatch={(patch) => setFronts(item.fronts.map((entry) => (entry.uid === front.uid ? { ...entry, ...patch } : entry)))}
            />
          ))}
        </div>
      )}
    </li>
  );
}

function FrontLine({ id, code, name, front, cabinet, disabled, lit, onPoint, onPatch }: {
  id: string;
  code: string;
  name: string;
  front: FlipLayoutFrontDraft;
  cabinet: { width: number; height: number };
  disabled: boolean;
  lit: boolean;
  onPoint: () => void;
  onPatch: (patch: Partial<FlipLayoutFrontDraft>) => void;
}) {
  const [typed, setTyped] = useState(false);
  const problem = frontProblem(front, cabinet);
  const filled = Boolean(front.filledWidth || front.filledHeight) && front.widthText === (front.filledWidth ?? front.widthText) && front.heightText === (front.filledHeight ?? front.heightText);
  const confirm = () => {
    if (problem) return;
    setTyped(false);
    onPatch({ tapeConfirmed: true, needsInput: false, needsInputReason: "" });
  };
  const type = (patch: Partial<FlipLayoutFrontDraft>) => { setTyped(true); onPatch({ ...patch, tapeConfirmed: false }); };
  const enter = (event: KeyboardEvent) => { if (event.key === "Enter" && !problem) { confirm(); goToNext(); } };
  return (
    <div
      data-front={front.uid}
      data-confirmed={front.tapeConfirmed}
      onMouseEnter={(event) => { event.stopPropagation(); onPoint(); }}
      onFocus={onPoint}
      onClick={(event) => { event.stopPropagation(); onPoint(); }}
      onBlur={(event) => { if (typed && !event.currentTarget.contains(event.relatedTarget as Node | null)) confirm(); }}
      className={`rounded border p-1.5 text-sm text-slate-900 ${front.tapeConfirmed ? "border-green-600 bg-green-100" : "border-red-500 bg-red-100"} ${lit ? "ring-2 ring-blue-600" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-28 flex-1 font-medium">{code}. {name}</span>
        <label className="flex items-center gap-1">W
          <Input id={id} className="h-8 w-20 bg-white" value={front.widthText} onFocus={(event) => event.target.select()} disabled={disabled} aria-label={`Width of ${code}, ${name}, in inches`} onChange={(event) => type({ widthText: event.target.value })} onKeyDown={enter} />
        </label>
        <label className="flex items-center gap-1">H
          <Input className="h-8 w-20 bg-white" value={front.heightText} onFocus={(event) => event.target.select()} disabled={disabled} aria-label={`Height of ${code}, ${name}, in inches`} onChange={(event) => type({ heightText: event.target.value })} onKeyDown={enter} />
        </label>
        {front.tapeConfirmed
          ? <span className="w-20 text-center font-semibold text-green-700">Confirmed</span>
          : <Button type="button" size="sm" className="w-20" disabled={disabled || problem != null} onClick={confirm}>Correct</Button>}
      </div>
      {!front.tapeConfirmed && (typed || problem == null) && (
        <p className="mt-1 text-xs text-red-800">{problem ?? `${filled ? "Filled in for you, so measure to be sure. " : ""}Is ${show(front.widthText)} wide by ${show(front.heightText)} high correct?`}</p>
      )}
    </div>
  );
}
