// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdditionalFlooringRoomsDialog } from "./AdditionalFlooringRoomsDialog";

afterEach(cleanup);

describe("AdditionalFlooringRoomsDialog", () => {
  it("asks after a floor is chosen and does not add rooms until Save", () => {
    const onSave = vi.fn();
    const onSkip = vi.fn();
    render(
      <AdditionalFlooringRoomsDialog
        open
        floorName="Aveline 20mil Vinyl Flooring"
        rooms={[]}
        onOpenChange={vi.fn()}
        onSave={onSave}
        onSkip={onSkip}
      />,
    );

    expect(screen.getByText("Need this same floor in other rooms?")).toBeTruthy();
    expect(screen.getByText(/Aveline 20mil Vinyl Flooring is on the kitchen floor/)).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
    expect(onSkip).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("checkbox", { name: "Great room" }));
    expect(onSave).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Save other rooms" }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Great room approximate square feet"), { target: { value: "220" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Other" }));
    fireEvent.change(screen.getByLabelText("Room name"), { target: { value: "Sunroom" } });
    fireEvent.change(screen.getByLabelText("Other approximate square feet"), { target: { value: "48" } });
    fireEvent.click(screen.getByRole("button", { name: "Save other rooms" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith([
      { roomLabel: "Great room", areaSqft: 220 },
      { roomLabel: "Sunroom", areaSqft: 48 },
    ]);
    expect(onSkip).not.toHaveBeenCalled();
  });

  it("Skip keeps the kitchen only and does not save checked rooms", () => {
    const onSave = vi.fn();
    const onSkip = vi.fn();
    render(
      <AdditionalFlooringRoomsDialog
        open
        floorName={null}
        rooms={[{ roomLabel: "Bathroom", areaSqft: 36 }]}
        onOpenChange={vi.fn()}
        onSave={onSave}
        onSkip={onSkip}
      />,
    );

    expect(screen.getByRole("checkbox", { name: "Bathroom" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Skip — kitchen only" }));
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });
});
