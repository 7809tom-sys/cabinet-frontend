// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CustomerSuppliedSwitch } from "./CustomerSuppliedSwitch";

afterEach(cleanup);

describe("CustomerSuppliedSwitch (the cart line's choice)", () => {
  it("Add to my order is the default and the other choice reports true", () => {
    const onChange = vi.fn();
    render(<CustomerSuppliedSwitch value={false} onChange={onChange} item="sink" testId="x" />);
    expect(screen.getByTestId("x-order").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("x-own").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByTestId("x-own"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("shows the customer-supplied note and can go back to the order", () => {
    const onChange = vi.fn();
    render(<CustomerSuppliedSwitch value onChange={onChange} item="faucet" testId="y" />);
    expect(screen.getByTestId("y-note").textContent).toMatch(/Customer-supplied, \$0/);
    fireEvent.click(screen.getByTestId("y-order"));
    expect(onChange).toHaveBeenCalledWith(false);
  });
});
