// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Router } from "wouter";
import DistributorPreviewPage, { EXAMPLE_BAR_NOTE, EXAMPLE_BAR_STORAGE_KEY } from "./DistributorPreview";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderStorefront() {
  window.history.replaceState(null, "", "/distributor-preview");
  return render(
    <Router>
      <DistributorPreviewPage section="storefront" />
    </Router>,
  );
}

describe("distributor preview example bar", () => {
  it("starts open with the short note and a collapse control", () => {
    renderStorefront();
    expect(screen.getByTestId("demo-example-bar").textContent).toContain(EXAMPLE_BAR_NOTE);
    expect(screen.getByRole("button", { name: "Collapse example note" })).toBeTruthy();
  });

  it("stays collapsed after it is closed, including on the next visit", () => {
    const first = renderStorefront();
    fireEvent.click(screen.getByRole("button", { name: "Collapse example note" }));
    expect(screen.queryByTestId("demo-example-bar")).toBeNull();
    expect(window.localStorage.getItem(EXAMPLE_BAR_STORAGE_KEY)).toBe("1");
    first.unmount();

    renderStorefront();
    expect(screen.queryByTestId("demo-example-bar")).toBeNull();
    expect(screen.getByRole("heading", { name: "Three cabinet lines. One place to design and order." })).toBeTruthy();
  });
});
