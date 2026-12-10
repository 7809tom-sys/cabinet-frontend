// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { AutoDesignDialog } from "./AutoDesignDialog";
import { AutoDesignFaucetDialog } from "./AutoDesignFaucetDialog";
import type { AutoDesignFaucetProduct } from "@/lib/autoDesignFaucet";

afterEach(cleanup);

const faucet: AutoDesignFaucetProduct = {
  id: 8231,
  name: "PL-8231 Fountain Series Pull-Out Kitchen Faucet — Chrome",
  pelicanCode: "PL-8231 CHR",
  category: "Sinks & Faucets",
  subCategory: "Faucets",
  sellPrice: 189,
};

/**
 * Mirrors DesignTool: the faucet pop-up is a sibling of Auto-Design. While it
 * is open, outside clicks must not close the questionnaire. After the tap, the
 * faucet pop-up closes and Auto-Design is still there for the remaining questions.
 */
function Harness() {
  const [open, setOpen] = useState(true);
  const [faucetOpen, setFaucetOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <>
      <AutoDesignDialog
        open={open}
        onOpenChange={setOpen}
        onBuild={() => ({ ok: true })}
        onOpenSinkPicker={() => setFaucetOpen(true)}
        childPickerOpen={faucetOpen}
        selectedSinkName={picked}
      />
      <AutoDesignFaucetDialog
        open={faucetOpen}
        sinkLabel="SB36"
        sinkCount={1}
        products={[faucet]}
        loading={false}
        catalogUnavailable={false}
        duringQuestionnaire
        onKeepDefault={() => setFaucetOpen(false)}
        onChoose={(product) => {
          setPicked(product.pelicanCode ?? product.name);
          setFaucetOpen(false);
        }}
      />
    </>
  );
}

describe("Auto-Design dialog with the faucet pop-up", () => {
  it("stays open after a faucet is tapped so the remaining questions can be answered", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByTestId("auto-design-open-sink-picker"));
    expect(await screen.findByTestId("auto-design-faucet-dialog")).toBeTruthy();
    expect(screen.getByTestId("auto-design-faucet-dialog").textContent).toContain("finish the remaining questions");
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(screen.getByTestId("auto-design-auto-build-dialog")).toBeTruthy();

    const tile = screen.getByTestId("auto-design-faucet-option-8231");
    fireEvent.pointerDown(tile);
    fireEvent.click(tile);
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(screen.queryByTestId("auto-design-faucet-dialog")).toBeNull();
    expect(screen.getByTestId("auto-design-auto-build-dialog")).toBeTruthy();
    expect(screen.getByTestId("auto-design-build-submit")).toBeTruthy();
    expect(screen.getByTestId("auto-design-sink-selection").textContent).toContain("PL-8231 CHR");
  });
});
