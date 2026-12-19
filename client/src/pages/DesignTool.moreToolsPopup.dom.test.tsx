// @vitest-environment jsdom
/**
 * Desktop More tools is the overflow panel for toolbar groups that do not fit.
 * These tests open the real Designer and prove the panel dismisses cleanly.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import DesignTool from "./DesignTool";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CartProvider } from "@/contexts/CartContext";
import { PreferredProductsProvider } from "@/contexts/PreferredProductsContext";
import { ThemeProvider } from "@/contexts/ThemeContext";

const { router } = vi.hoisted(() => {
  const queryResult = {
    data: undefined,
    isLoading: false,
    isPending: false,
    isSuccess: false,
    isError: false,
    isFetching: false,
    error: null,
    refetch: async () => ({}),
  };
  const mutationResult = {
    mutate: () => {},
    mutateAsync: async () => ({}),
    isPending: false,
    reset: () => {},
    error: null,
  };
  const hooks: Record<string, unknown> = {
    useQuery: () => queryResult,
    useMutation: () => mutationResult,
    useInfiniteQuery: () => ({ ...queryResult, fetchNextPage: async () => {} }),
    useSuspenseQuery: () => queryResult,
    setData: async () => ({}),
    invalidate: async () => ({}),
  };
  const proxy: any = new Proxy(function noop() {}, {
    get(_t, prop: string) {
      if (prop in hooks) return hooks[prop];
      return proxy;
    },
    apply() {
      return proxy;
    },
  });
  return { router: proxy };
});

vi.mock("@/lib/trpc", () => ({ trpc: router }));
vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: {
      id: 1,
      role: "admin",
      email: "admin@cabinetdealz.test",
      name: "Admin",
    },
    isAuthenticated: true,
    loading: false,
    logout: async () => {},
  }),
}));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      signOut: async () => ({}),
      getSession: async () => ({ data: { session: null } }),
    },
  },
}));
vi.mock("@/components/design/InteractiveRoom3D", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, InteractiveRoom3D: () => <div data-testid="mock-3d" /> };
});

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver =
  ResizeObserverStub;

function stubViewport(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    writable: true,
    value: 900,
  });
  window.matchMedia = ((query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    const matches =
      (min ? width >= Number(min[1]) : true) &&
      (max ? width <= Number(max[1]) : true);
    return {
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    };
  }) as unknown as typeof window.matchMedia;
}

const DRAFT_KEY =
  "cabinet-dealz:designer-draft:v2:owner:admin@cabinetdealz.test";
const baseCabinet = {
  uid: "base-1",
  cabinetId: 12,
  masterCode: "B24",
  description: '24" Base Cabinet',
  category: "Base Cabinets",
  subCategory: "Base Cabinets",
  placement: "base",
  x: 40,
  y: 0,
  width: 24,
  depth: 24,
  height: 34.5,
  wallId: "back",
  wallOffset: 64,
  rotation: 0,
  mountHeightIn: 0,
};

async function renderDesigner() {
  window.localStorage.setItem(
    DRAFT_KEY,
    JSON.stringify({
      v: 2,
      originScope: "owner",
      savedAt: Date.now(),
      placed: [baseCabinet],
    }),
  );
  stubViewport(1500);
  const view = render(
    <PreferredProductsProvider>
      <ThemeProvider defaultTheme="light">
        <LanguageProvider>
          <CartProvider>
            <DesignTool />
          </CartProvider>
        </LanguageProvider>
      </ThemeProvider>
    </PreferredProductsProvider>,
  );
  await act(async () => {});
  const skipFixturePick = screen.queryByTestId("fixture-pick-skip");
  if (skipFixturePick) fireEvent.click(skipFixturePick);
  return view;
}

beforeEach(() => {
  cleanup();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/design");
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.dataset.testid === "designer-toolbar" ? 720 : 96;
    },
  );
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(
    function (this: HTMLElement) {
      if (this.dataset.toolbarGroup) return 140;
      if (this.hasAttribute("data-toolbar-more")) return 112;
      return 96;
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      if (this.dataset.testid === "desktop-toolbar-more") {
        return {
          x: 1300,
          y: 64,
          top: 64,
          bottom: 112,
          left: 1300,
          right: 1382,
          width: 82,
          height: 48,
          toJSON() {
            return {};
          },
        } as DOMRect;
      }
      return {
        x: 0,
        y: 0,
        top: 0,
        bottom: 40,
        left: 0,
        right: 96,
        width: 96,
        height: 40,
        toJSON() {
          return {};
        },
      } as DOMRect;
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe("Designer More tools popup", () => {
  it(
    "opens below the trigger and closes from outside click, Escape, X, and the More tools button",
    { timeout: 120_000 },
    async () => {
      await renderDesigner();
      const trigger = await screen.findByTestId("desktop-toolbar-more");
      const menu = screen.getByTestId("desktop-toolbar-overflow-menu");

      fireEvent.click(trigger);
      await act(async () => {});
      expect(menu.hidden).toBe(false);
      expect(screen.getByTestId("desktop-toolbar-overflow-close")).toBeTruthy();
      expect(Number.parseFloat(menu.style.top)).toBeGreaterThanOrEqual(112);
      expect(menu.textContent).toContain("Import 2020 Design CSV");
      expect(menu.textContent).toContain("Export");
      expect(menu.textContent).toContain("Presentation");

      fireEvent.pointerDown(document.body);
      await act(async () => {});
      expect(menu.hidden).toBe(true);

      fireEvent.click(trigger);
      await act(async () => {});
      expect(menu.hidden).toBe(false);
      fireEvent.keyDown(document, { key: "Escape" });
      await act(async () => {});
      expect(menu.hidden).toBe(true);

      fireEvent.click(trigger);
      await act(async () => {});
      fireEvent.click(screen.getByTestId("desktop-toolbar-overflow-close"));
      await act(async () => {});
      expect(menu.hidden).toBe(true);

      fireEvent.click(trigger);
      await act(async () => {});
      expect(menu.hidden).toBe(false);
      fireEvent.click(trigger);
      await act(async () => {});
      expect(menu.hidden).toBe(true);
    },
  );
});
