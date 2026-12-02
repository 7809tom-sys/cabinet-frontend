/**
 * Dev-only stand-in for the kitchen designer page behind Pick your sink.
 * The popup is the same component DesignTool opens. The 52 rows are the
 * regular-base sinks from the live catalog (item number and price unchanged,
 * no photo, which is how those cards render today).
 */
import "@/index.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { DesignerFixturePickPopup } from "@/components/design/DesignerFixturePickPopup";
import products from "@/lib/__fixtures__/sinkPickerShotProducts.json";

const sinks = products.map((product) => ({
  id: product.id,
  pelicanCode: product.pelicanCode,
  name: product.name,
  category: "Sinks & Faucets",
  subCategory: "Sinks",
  imageUrl: null,
  sellPrice: product.sellPrice,
}));

function Shot() {
  const [open, setOpen] = useState(true);
  return (
    <div
      data-testid="sink-picker-shot"
      style={{ minHeight: "100vh", background: "#f4f1ea" }}
    >
      <DesignerFixturePickPopup
        open={open}
        step="sink"
        sinkProducts={sinks}
        faucetProducts={[]}
        loading={false}
        onPickSink={() => setOpen(false)}
        onPickFaucet={() => setOpen(false)}
        onDismiss={() => setOpen(false)}
      />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Shot />);
