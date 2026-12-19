import { requestedDesignerRoom } from "@/lib/designerRoomEntry";

/**
 * Which designer the customer is actually using. The site header reads this so
 * Auto Designer, the manual 3D Designer, and the other room builders are not
 * all collapsed into one "3D Designer" highlight.
 */
export type ActiveDesignerId =
  | "3d"
  | "auto"
  | "bathroom"
  | "laundry"
  | "closet-legacy"
  | "closet-studio"
  | "multi-unit"
  | "room";

export type ActiveDesignerRoom = "kitchen" | "bathroom" | "laundry" | "closet" | "other";

export type PublishedDesignerState = {
  roomType: ActiveDesignerRoom;
  autoDesignActive: boolean;
  multiUnit: boolean;
};

export type ActiveDesigner = {
  id: ActiveDesignerId;
  href: string;
  labelKey:
    | "nav_design_tool"
    | "nav_auto_designer"
    | "nav_bathroom_designer"
    | "nav_laundry_designer"
    | "nav_closet_designer"
    | "nav_closet_studio"
    | "nav_multi_unit_builder"
    | "nav_room_designer";
};

const DESIGNER_PATH = /^\/design(?:\/|$)/;
const STORE_DESIGNER_PATH = /^\/store\/[^/]+\/design(?:\/|$)/;
const CLOSET_PATH = /^\/(?:store\/[^/]+\/)?closet(?:\/|$)/;
const MULTI_UNIT_PATH = /^\/multi-unit-builder(?:\/|$)/;

export function isKitchenDesignerPath(pathname: string): boolean {
  return DESIGNER_PATH.test(pathname) || STORE_DESIGNER_PATH.test(pathname);
}

export function isDesignerSurfacePath(pathname: string): boolean {
  return isKitchenDesignerPath(pathname) || CLOSET_PATH.test(pathname) || MULTI_UNIT_PATH.test(pathname);
}

function designerHref(pathname: string): string {
  const store = /^\/store\/([^/]+)\//.exec(pathname);
  return store ? `/store/${store[1]}/design` : "/design";
}

function closetHref(pathname: string): string {
  const store = /^\/store\/([^/]+)\//.exec(pathname);
  return store ? `/store/${store[1]}/closet` : "/closet";
}

function fromRoom(room: ActiveDesignerRoom, href: string, autoDesignActive: boolean, multiUnit: boolean): ActiveDesigner {
  if (room === "kitchen" && autoDesignActive) {
    return { id: "auto", href, labelKey: "nav_auto_designer" };
  }
  if (room === "bathroom") return { id: "bathroom", href, labelKey: "nav_bathroom_designer" };
  if (room === "laundry") return { id: "laundry", href, labelKey: "nav_laundry_designer" };
  if (room === "closet") return { id: "closet-legacy", href, labelKey: "nav_closet_designer" };
  if (room === "other") return { id: "room", href, labelKey: "nav_room_designer" };
  if (multiUnit) return { id: "multi-unit", href: "/multi-unit-builder", labelKey: "nav_multi_unit_builder" };
  return { id: "3d", href, labelKey: "nav_design_tool" };
}

/**
 * Resolve the designer named in the header.
 *
 * Published Designer state wins when the workspace is open, because Auto-Design
 * and the room tabs live inside `/design` and never change that path. Until
 * that state arrives, the URL is enough to tell Closet Studio, Multi-Unit
 * Builder, and a bathroom link apart from the kitchen Designer.
 */
export function resolveActiveDesigner(
  pathname: string,
  search: string,
  published: PublishedDesignerState | null,
): ActiveDesigner | null {
  const path = pathname.split("?")[0] || "/";
  if (CLOSET_PATH.test(path)) {
    return { id: "closet-studio", href: closetHref(path), labelKey: "nav_closet_studio" };
  }
  if (MULTI_UNIT_PATH.test(path)) {
    return { id: "multi-unit", href: "/multi-unit-builder", labelKey: "nav_multi_unit_builder" };
  }
  if (!isKitchenDesignerPath(path)) return null;

  const href = designerHref(path);
  if (published) {
    return fromRoom(published.roomType, href, published.autoDesignActive, published.multiUnit);
  }

  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const room = requestedDesignerRoom(search) ?? "kitchen";
  const multiUnit = Boolean(params.get("multiUnitProject"));
  const autoFromUrl = params.get("autoDesign") === "1" || params.get("designer") === "auto";
  return fromRoom(room, href, autoFromUrl, multiUnit);
}
