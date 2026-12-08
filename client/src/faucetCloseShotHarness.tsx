/**
 * Dev-only view of the last Auto-Design choice: the faucet dialog.
 * Loaded by client/dev/faucet-close-shot.html for the screenshot run.
 * The dialog is the same component DesignTool renders after the sink step.
 */
import "@/index.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { AutoDesignFaucetDialog } from "@/components/design/AutoDesignFaucetDialog";
import type { AutoDesignFaucetProduct } from "@/lib/autoDesignFaucet";

const faucets: AutoDesignFaucetProduct[] = [
  {
    id: 8231,
    pelicanCode: "PL-8231 CHR",
    name: "PL-8231 Fountain Series Pull-Out Kitchen Faucet — Chrome",
    category: "Sinks & Faucets",
    subCategory: "Faucets",
    sellPrice: 189,
  },
  {
    id: 8232,
    pelicanCode: "PL-8231 BN",
    name: "PL-8231 Fountain Series Pull-Out Kitchen Faucet — Brushed Nickel",
    category: "Sinks & Faucets",
    subCategory: "Faucets",
    sellPrice: 189,
  },
  {
    id: 8203,
    pelicanCode: "PL-8203",
    name: "PL-8203 Fountain Series Pull-Down Kitchen Faucet",
    category: "Sinks & Faucets",
    subCategory: "Faucets",
    sellPrice: 249,
  },
];

function Shot() {
  const [open, setOpen] = useState(true);
  const [chosen, setChosen] = useState<string | null>(null);
  return (
    <div style={{ minHeight: "100vh", background: "#e7e1d6", padding: 24 }}>
      <div
        data-testid="design-revealed"
        style={{
          minHeight: "70vh",
          borderRadius: 16,
          background: "linear-gradient(180deg, #f7f4ee 0%, #d9d3c7 100%)",
          border: "1px solid #c8bfb0",
          padding: 24,
        }}
      >
        <p style={{ margin: 0, fontFamily: "Georgia, serif", fontSize: 28, color: "#1a2744" }}>Your kitchen design</p>
        <p data-testid="chosen-faucet" style={{ color: "#5c5348" }}>
          {chosen ? `Faucet applied: ${chosen}` : "Waiting for the last choice."}
        </p>
        {!open && (
          <button type="button" data-testid="reopen-faucet" onClick={() => setOpen(true)}>
            Change faucet
          </button>
        )}
      </div>
      <AutoDesignFaucetDialog
        open={open}
        sinkLabel="SB36"
        sinkCount={1}
        products={faucets}
        loading={false}
        catalogUnavailable={false}
        onKeepDefault={() => setOpen(false)}
        onChoose={(product) => {
          setChosen(product.pelicanCode ?? product.name);
          setOpen(false);
        }}
      />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Shot />);
