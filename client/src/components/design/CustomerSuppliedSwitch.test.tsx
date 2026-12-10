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
