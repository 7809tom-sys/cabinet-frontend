// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StorefrontEmbed } from "./StorefrontEmbed";

const SNIPPET = '<script src="https://widget.example/chat.js" data-id="1"></script><div id="w">hi</div>';

function at(path: string) {
  window.history.replaceState(null, "", path);
}

afterEach(() => {
  cleanup();
  at("/");
});

describe("StorefrontEmbed", () => {
  it("runs the snippet inside a sealed frame, not in our page", () => {
    at("/store/spartan-city-cabinet");
    const scriptsBefore = document.querySelectorAll("script").length;
    render(<StorefrontEmbed code={SNIPPET} />);
    const frame = screen.getByTitle("Store widget") as HTMLIFrameElement;
    const sandbox = frame.getAttribute("sandbox") ?? "";
    expect(sandbox.split(/\s+/).sort()).toEqual(["allow-forms", "allow-popups", "allow-scripts"]);
    expect(sandbox).not.toContain("allow-same-origin");
    expect(sandbox).not.toContain("allow-top-navigation");
    expect(frame.getAttribute("srcdoc")).toContain('src="https://widget.example/chat.js"');
    // Nothing from the snippet lands in our own document.
    expect(document.querySelectorAll("script").length).toBe(scriptsBefore);
    expect(document.getElementById("w")).toBeNull();
  });

  it.each([
    "/store/spartan-city-cabinet/design",
    "/store/spartan-city-cabinet/cart",
    "/store/spartan-city-cabinet/checkout",
    "/store/spartan-city-cabinet/signin",
    "/store/spartan-city-cabinet/account",
  ])("renders nothing on %s", (path) => {
    at(path);
    const { container } = render(<StorefrontEmbed code={SNIPPET} />);
    expect(container.innerHTML).toBe("");
  });

  it("renders nothing without a published snippet", () => {
    at("/store/firstclass");
    const { container } = render(<StorefrontEmbed code="  " />);
    expect(container.innerHTML).toBe("");
  });

  it("sits in a corner panel the visitor can hide and show again", () => {
    at("/store/spartan-city-cabinet/catalog");
    render(<StorefrontEmbed code={SNIPPET} />);
    expect(screen.getByTestId("store-embed-panel").className).toContain("fixed");
    fireEvent.click(screen.getByRole("button", { name: "Hide store widget" }));
    expect(screen.queryByTitle("Store widget")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show store widget" }));
    expect(screen.getByTitle("Store widget")).toBeTruthy();
  });
});
