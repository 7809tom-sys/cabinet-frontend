// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FaucetAttributesDialog } from "./FaucetAttributesDialog";
import { SinkAttributesDialog } from "./SinkAttributesDialog";

afterEach(cleanup);

describe("I'm buying my own switch in the sink and faucet attribute dialogs", () => {
  it("sink: Add to my order is the default, and the other choice reports true", () => {
    const onChange = vi.fn();
    render(<SinkAttributesDialog open onOpenChange={() => {}} currentName="PL-VS3018" sinks={[]} loading={false} selectedId={null} onSelect={() => {}} onRemove={() => {}} onCustomerSuppliedChange={onChange} />);
    expect(screen.getByTestId("sink-customer-supplied-order").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("sink-customer-supplied-own").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByTestId("sink-customer-supplied-own"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("faucet: shows the customer-supplied note and can go back to the order", () => {
    const onChange = vi.fn();
    render(<FaucetAttributesDialog open onOpenChange={() => {}} currentName="PL-8203" faucets={[]} loading={false} selectedId={null} onSelect={() => {}} onRemove={() => {}} customerSupplied onCustomerSuppliedChange={onChange} />);
    expect(screen.getByTestId("faucet-customer-supplied-note").textContent).toMatch(/Customer-supplied, \$0/);
    fireEvent.click(screen.getByTestId("faucet-customer-supplied-order"));
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it("hides the switch when no handler is given", () => {
    render(<SinkAttributesDialog open onOpenChange={() => {}} currentName={null} sinks={[]} loading={false} selectedId={null} onSelect={() => {}} onRemove={() => {}} />);
    expect(screen.queryByTestId("sink-customer-supplied")).toBeNull();
  });
});

import { AutoDesignFaucetDialog } from "./AutoDesignFaucetDialog";
import { AutoDesignSinkDialog } from "./AutoDesignSinkDialog";

describe("the switch in the Auto Design sink and faucet pop-ups", () => {
  const sinkProps = { open: true, sinkBaseLabel: "SB36", products: [], loading: false, catalogUnavailable: false, placedSinkCount: 0, onKeepDefault: () => {}, onChoose: () => {} };
  const faucetProps = { open: true, sinkLabel: "SB36", sinkCount: 1, products: [], loading: false, catalogUnavailable: false, onKeepDefault: () => {}, onChoose: () => {} };

  it("sink pop-up: Add to my order by default, and choosing my own reports true", () => {
    const onChange = vi.fn();
    render(<AutoDesignSinkDialog {...sinkProps} onCustomerSuppliedChange={onChange} />);
    expect(screen.getByTestId("auto-design-sink-customer-supplied-order").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("auto-design-sink-customer-supplied-own"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("faucet pop-up: shows the customer-supplied note when chosen", () => {
    render(<AutoDesignFaucetDialog {...faucetProps} customerSupplied onCustomerSuppliedChange={() => {}} />);
    expect(screen.getByTestId("auto-design-faucet-customer-supplied-note").textContent).toMatch(/Customer-supplied, \$0/);
  });

  it("neither pop-up shows the switch without a handler", () => {
    render(<AutoDesignSinkDialog {...sinkProps} />);
    expect(screen.queryByTestId("auto-design-sink-customer-supplied")).toBeNull();
    cleanup();
    render(<AutoDesignFaucetDialog {...faucetProps} />);
    expect(screen.queryByTestId("auto-design-faucet-customer-supplied")).toBeNull();
  });
});
