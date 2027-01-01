/** The new door for a refacing job: the customer picks the door, then paint or stain, then what it is made of. */
import type { FlipRefaceMaterial } from "@shared/flipPricingConfig";
import { RAISED_PANEL_FRAME_IN, REGULAR_SHAKER_FRAME_IN } from "@shared/shakerFrameRule";

/** Only these four (Tom). Frame widths are the ones the Designer draws. */
export const REFACE_DOORS = [
  { id: "shaker", name: "Standard shaker", frameIn: REGULAR_SHAKER_FRAME_IN as number | null, about: "Flat center, square edges. Goes with almost anything." },
  { id: "slim_shaker", name: "Skinny shaker", frameIn: 1 as number | null, about: "The same flat center with a thin frame. A newer look." },
  { id: "slab", name: "Slab", frameIn: null as number | null, about: "One flat piece with no frame. Modern and easy to wipe down." },
  { id: "raised_panel", name: "Raised panel", frameIn: RAISED_PANEL_FRAME_IN as number | null, about: "The center stands up from the frame. A traditional look." },
] as const;
export type RefaceDoorId = (typeof REFACE_DOORS)[number]["id"];
export type RefaceFinish = "paint" | "stain";
export type RefaceDoorChoice = { door: RefaceDoorId | null; finish: RefaceFinish | null; materialId: string | null };
export const NO_REFACE_DOOR: RefaceDoorChoice = { door: null, finish: null, materialId: null };

/** Birch is the wood usually put under paint because it costs less. Maple is usually stained. (Tom) */
const PAINT_PICK = "birch";

const PAINT_ADVICE: Record<string, string> = {
  birch: "Our pick for paint. Real wood with a smooth face, and it costs less than maple.",
  paint_grade_maple: "A harder maple frame made for paint. Costs a little more than birch.",
  mdf: "The lowest price. One smooth piece, with no joints to show. Keep it dry.",
};
const STAIN_ADVICE: Record<string, string> = {
  hard_maple: "The usual pick for stain. Smooth and hard. Dark stain can look blotchy, so ask for a sample first.",
  red_oak: "Strong, with a bold open grain.",
  white_oak: "A calmer grain than red oak. Takes light, natural stains well.",
  rift_white_oak: "Long, straight grain lines. Good for a modern look.",
  cherry: "A warm red-brown that gets darker over the years.",
  walnut: "A rich dark grain. Show it off with stain or a clear finish.",
  birch: "More often painted. It can take stain unevenly, so ask for a sample first.",
};
export const refaceMaterialAdvice = (id: string, finish: RefaceFinish): string | null => (finish === "paint" ? PAINT_ADVICE : STAIN_ADVICE)[id] ?? null;

const isPaintMaterial = (material: FlipRefaceMaterial) => /paint/i.test(`${material.grade} ${material.name}`);
/** Nobody paints walnut: paint offers birch and the paint-grade doors, stain only real wood. Our usual pick comes first. */
export function refaceMaterialsFor(finish: RefaceFinish, materials: readonly FlipRefaceMaterial[]): FlipRefaceMaterial[] {
  const order = Object.keys(finish === "paint" ? PAINT_ADVICE : STAIN_ADVICE);
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  return materials
    .filter((material) => (finish === "paint" ? material.id === PAINT_PICK || isPaintMaterial(material) : !isPaintMaterial(material)))
    .sort((a, b) => rank(a.id) - rank(b.id));
}

/** Paint starts on birch. Stain shows the wood, so a person has to pick the wood. */
export function withRefaceFinish(choice: RefaceDoorChoice, finish: RefaceFinish, materials: readonly FlipRefaceMaterial[]): RefaceDoorChoice {
  const allowed = refaceMaterialsFor(finish, materials);
  // A wood picked for stain is not carried into paint, or the other way round.
  const kept = choice.finish === finish && allowed.find((material) => material.id === choice.materialId);
  const start = finish === "paint" ? allowed[0] : undefined;
  return { ...choice, finish, materialId: (kept || start)?.id ?? null };
}

/** Anything unknown reads as not picked yet. */
export function readRefaceDoorChoice(value: unknown): RefaceDoorChoice {
  const raw = (value && typeof value === "object" ? value : {}) as Partial<Record<keyof RefaceDoorChoice, unknown>>;
  return {
    door: REFACE_DOORS.find((door) => door.id === raw.door)?.id ?? null,
    finish: raw.finish === "paint" || raw.finish === "stain" ? raw.finish : null,
    materialId: typeof raw.materialId === "string" ? raw.materialId : null,
  };
}

const storageKey = (saveKey: string) => `cd_reface_door_v1:${saveKey}`;
export function loadRefaceDoorChoice(saveKey: string): RefaceDoorChoice {
  try {
    return readRefaceDoorChoice(JSON.parse(localStorage.getItem(storageKey(saveKey)) ?? "null"));
  } catch {
    return NO_REFACE_DOOR;
  }
}
export function saveRefaceDoorChoice(saveKey: string, choice: RefaceDoorChoice): void {
  try {
    localStorage.setItem(storageKey(saveKey), JSON.stringify(choice));
  } catch { /* storage full or blocked: the pick still works in this window */ }
}
