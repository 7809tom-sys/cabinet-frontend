// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { AutoDesignFaucetProduct } from "@/lib/autoDesignFaucet";
import type { AutoDesignSinkProduct } from "@/lib/autoDesignSink";
import { AutoDesignDialog, isInsideAnotherDialog } from "./AutoDesignDialog";

import { AutoDesignFaucetDialog } from "./AutoDesignFaucetDialog";
import { AutoDesignSinkDialog } from "./AutoDesignSinkDialog";

afterEach(cleanup);

const sink: AutoDesignSinkProduct = {
  id: 1083,
  pelicanCode: "PL-VS3018 18g",
  name: "PL-VS3018 18g",
  category: "Sinks & Faucets",
  subCategory: "Sinks",
  imageUrl: "https://example.test/pl-vs3018.png",
  sellPrice: 119.97,
};
const faucet: AutoDesignFaucetProduct = {
  id: 8203,
  name: "PL-8203 Fountain Series Pull-Down Kitchen Faucet",
  pelicanCode: "PL-8203",
  category: "Sinks & Faucets",
  subCategory: "Faucets",
  imageUrl: "https://example.test/pl-8203.png",
  sellPrice: 249,
};

const tick = () => new Promise((r) => setTimeout(r, 30));

// Mirrors the DesignTool wiring on main: picking a sink clears the sink prompt and opens
// the faucet prompt in the same update, and childPickerOpen only counts the sink prompt.
function Harness() {
  const [open, setOpen] = useState(true);
  const [sinkOpen, setSinkOpen] = useState(false);
  const [faucetOpen, setFaucetOpen] = useState(false);
  const [sinkName, setSinkName] = useState<string | null>(null);
  return (
    <>
      <div data-testid="plan-canvas" style={{ width: 400, height: 400 }} />
      <AutoDesignDialog
        open={open}
        onOpenChange={setOpen}
        onBuild={() => ({ ok: true })}
        onOpenSinkPicker={() => setSinkOpen(true)}
        selectedSinkName={sinkName}
        childPickerOpen={sinkOpen}
      />
      <AutoDesignSinkDialog
        open={sinkOpen}
        sinkBaseLabel="SB36"
        products={[sink]}
        loading={false}
        catalogUnavailable={false}
        placedSinkCount={0}
        onKeepDefault={() => setSinkOpen(false)}
        onChoose={(product) => { setSinkName(product.name); setSinkOpen(false); setFaucetOpen(true); }}
      />
      <AutoDesignFaucetDialog
        open={faucetOpen}
        sinkLabel="SB36"
        sinkCount={1}
        products={[faucet]}
        loading={false}
        catalogUnavailable={false}
        onKeepDefault={() => setFaucetOpen(false)}
        onChoose={() => setFaucetOpen(false)}
      />
    </>
  );
}

describe("Auto-Design dialog with the sink and faucet pop-ups", () => {
  it("stays open when the faucet pop-up opens after a sink pick, and after the faucet is picked", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByTestId("auto-design-open-sink-picker"));
    expect(await screen.findByTestId("auto-design-sink-dialog")).toBeTruthy();
    await tick();

    const sinkCard = screen.getByTestId("auto-design-sink-card-use-1083");
    fireEvent.pointerDown(sinkCard);
    fireEvent.click(sinkCard);
    expect(await screen.findByTestId("auto-design-faucet-dialog")).toBeTruthy();
    await tick();
    expect(screen.getByTestId("auto-design-auto-build-dialog")).toBeTruthy();

    const faucetCard = screen.getByTestId("auto-design-faucet-option-8203");
    fireEvent.pointerDown(faucetCard);
    fireEvent.click(faucetCard);
    await tick();
    expect(screen.queryByTestId("auto-design-faucet-dialog")).toBeNull();
    expect(screen.getByTestId("auto-design-auto-build-dialog")).toBeTruthy();
    expect(screen.getByTestId("auto-design-sink-selection").textContent).toContain("PL-VS3018");
  });

  it("still closes on a real click outside on the plan", async () => {
    render(<Harness />);
    await tick();
    expect(screen.getByTestId("auto-design-auto-build-dialog")).toBeTruthy();
    const plan = screen.getByTestId("plan-canvas");
    fireEvent.pointerDown(plan);
    fireEvent.click(plan);
    await tick();
    expect(screen.queryByTestId("auto-design-auto-build-dialog")).toBeNull();
  });

  it("treats only other dialogs as inside", () => {
    const other = document.createElement("div");
    other.setAttribute("role", "dialog");
    const inner = document.createElement("button");
    other.appendChild(inner);
    const self = document.createElement("div");
    self.setAttribute("role", "dialog");
    self.setAttribute("data-testid", "auto-design-auto-build-dialog");
    const selfInner = document.createElement("button");
    self.appendChild(selfInner);
    const plain = document.createElement("canvas");
    document.body.append(other, self, plain);
    expect(isInsideAnotherDialog(inner)).toBe(true);
    expect(isInsideAnotherDialog(selfInner)).toBe(false);
    expect(isInsideAnotherDialog(plain)).toBe(false);
    expect(isInsideAnotherDialog(null)).toBe(false);
    other.remove(); self.remove(); plain.remove();
  });
});
