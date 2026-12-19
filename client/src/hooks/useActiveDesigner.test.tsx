// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  ACTIVE_DESIGNER_EVENT,
  publishActiveDesigner,
  readActiveDesigner,
  useActiveDesigner,
} from "./useActiveDesigner";

afterEach(() => {
  publishActiveDesigner(null);
});

describe("useActiveDesigner", () => {
  it("broadcasts the open designer so the header can rename itself", () => {
    const seen: Array<string | null> = [];
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<{ roomType: string; autoDesignActive: boolean } | null>).detail;
      seen.push(detail ? `${detail.roomType}:${detail.autoDesignActive}` : null);
    };
    window.addEventListener(ACTIVE_DESIGNER_EVENT, listener);
    publishActiveDesigner({ roomType: "kitchen", autoDesignActive: true, multiUnit: false });
    publishActiveDesigner(null);
    window.removeEventListener(ACTIVE_DESIGNER_EVENT, listener);
    expect(seen).toEqual(["kitchen:true", null]);
  });

  it("lets a header that mounts later read the Designer already on screen", () => {
    publishActiveDesigner({ roomType: "bathroom", autoDesignActive: false, multiUnit: false });
    expect(readActiveDesigner()?.roomType).toBe("bathroom");
    const { result } = renderHook(() => useActiveDesigner());
    expect(result.current?.roomType).toBe("bathroom");
  });

  it("shares Auto Designer with the header as soon as the Designer publishes it", () => {
    const header = renderHook(() => useActiveDesigner());
    expect(header.result.current).toBeNull();
    act(() => publishActiveDesigner({ roomType: "kitchen", autoDesignActive: true, multiUnit: false }));
    expect(header.result.current?.autoDesignActive).toBe(true);
  });
});
