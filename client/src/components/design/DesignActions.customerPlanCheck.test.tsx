// @vitest-environment jsdom
/**
 * Customers save without the plan-check popup. Staff still see it.
 * The findings themselves are unchanged; only who is shown the dialog changes.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { DesignActions } from "./DesignActions";
import { DEFAULT_ROOM } from "@/lib/design";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { PreSavePlanReview } from "@/lib/preSavePlanReview";

const auth = vi.hoisted(() => ({ role: "user" as string | null }));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: auth.role == null ? null : { id: 1, role: auth.role, email: "person@example.com", name: "Person" },
    isAuthenticated: auth.role != null,
    loading: false,
    error: null,
    refresh: async () => {},
    logout: async () => {},
  }),
}));

const { router } = vi.hoisted(() => {
  const queryResult = {
    data: undefined,
    isLoading: false,
    isPending: false,
    isSuccess: false,
    error: null,
    refetch: async () => ({}),
  };
  const mutationResult = { mutate: () => {}, mutateAsync: async () => ({}), isPending: false, reset: () => {}, error: null };
  const hooks: Record<string, unknown> = {
    useQuery: () => queryResult,
    useMutation: () => mutationResult,
    useUtils: () => ({ design: { myDesigns: { invalidate: async () => {} } } }),
  };
  const proxy: any = new Proxy(function noop() {}, {
    get(_target, prop: string) {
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

const review: PreSavePlanReview = {
  notes: [],
  findings: [{
    id: "range-landing",
    severity: "attention",
    title: "Heavy cooking needs 15\" of counter on both sides of the range",
    description: "Everyday cooking keeps an uninterrupted counter on both sides of the range.",
    actionLabel: "Review placement",
    action: { kind: "adjacency", ruleId: "range-landing" },
  }],
};

function mount() {
  return render(
    <LanguageProvider>
      <DesignActions
        room={DEFAULT_ROOM}
        placed={[]}
        openings={[]}
        sinks={[]}
        potFillers={[]}
        island={null}
        furniture={[]}
        ponyWalls={[]}
        selectedSurfaces={[]}
        styleId={null}
        lockedDistributorId={null}
        styleName={null}
        tier="Homeowner"
        total={0}
        extraLines={[]}
        buildRows={[]}
        roomType="kitchen"
        openSaveSignal={1}
        preSavePlanReview={review}
        onLoad={() => {}}
      />
    </LanguageProvider>,
  );
}

describe("save plan check audience", () => {
  afterEach(() => cleanup());

  it("opens the save dialog for a customer and leaves the plan check off the screen", () => {
    auth.role = "user";
    mount();
    expect(screen.queryByText("Plan check before saving")).toBeNull();
    expect(screen.getByText("Save kitchen design")).toBeTruthy();
  });

  it("opens the save dialog for a signed-out visitor", () => {
    auth.role = null;
    mount();
    expect(screen.queryByText("Plan check before saving")).toBeNull();
    expect(screen.getByText("Save kitchen design")).toBeTruthy();
  });

  it("still shows the plan check to staff before the save dialog", () => {
    for (const role of ["admin", "designer", "sales_rep", "distributor"]) {
      cleanup();
      auth.role = role;
      mount();
      expect(screen.getByText("Plan check before saving")).toBeTruthy();
      expect(screen.getByText(/Heavy cooking needs 15/)).toBeTruthy();
      expect(screen.queryByText("Save kitchen design")).toBeNull();
    }
  });
});
