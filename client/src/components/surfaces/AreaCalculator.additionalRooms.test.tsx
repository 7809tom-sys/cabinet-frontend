// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AreaCalculator } from "./AreaCalculator";
import type { AdditionalFlooringRoom } from "@/lib/additionalFlooringRooms";

afterEach(cleanup);

function FlooringCalculator() {
  const [areaSqft, setAreaSqft] = useState<number | null>(100);
  const [rooms, setRooms] = useState<AdditionalFlooringRoom[]>([]);
  return (
    <AreaCalculator
      label="Flooring"
      areaSqft={areaSqft}
      sqftPerBox={20}
      wastePct={0.1}
      pricePerBox={10}
      additionalRooms={rooms}
      onAdditionalRoomsChange={setRooms}
      onChange={(next) => setAreaSqft(next.areaSqft)}
    />
  );
}

describe("AreaCalculator other rooms", () => {
  it("keeps a single area for backsplash and adds room-by-room flooring", () => {
    const { unmount } = render(
      <AreaCalculator
        label="Backsplash"
        areaSqft={30}
        sqftPerBox={10}
        wastePct={0.15}
        pricePerBox={null}
        onChange={() => {}}
      />,
    );
    expect(screen.getByText("Area to cover (sq ft)")).toBeTruthy();
    expect(screen.queryByText("Need this same floor in other rooms?")).toBeNull();
    unmount();

    render(<FlooringCalculator />);
    expect(screen.getByText("Kitchen area (sq ft)")).toBeTruthy();
    expect(screen.getByText("Need this same floor in other rooms?")).toBeTruthy();
    // 100 * 1.10 / 20 = 5.5 → 6 boxes before any other room is chosen.
    expect(screen.getByText("6")).toBeTruthy();

    fireEvent.click(screen.getByRole("checkbox", { name: "Bathroom" }));
    fireEvent.change(screen.getByLabelText("Bathroom approximate square feet"), { target: { value: "40" } });
    // (100 + 40) * 1.10 / 20 = 7.7 → 8 boxes. Same product, extra area only.
    expect(screen.getByText("8")).toBeTruthy();
    expect(screen.getByTestId("flooring-room-area-breakdown").textContent).toContain("other rooms 40.0 sq ft");
  });
});
