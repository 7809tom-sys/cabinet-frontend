// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EmailGate } from "./EmailGate";
import { LanguageProvider } from "@/contexts/LanguageContext";

const auth = vi.hoisted(() => ({ user: null as null | { email?: string | null; name?: string | null } }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: auth.user, isAuthenticated: auth.user != null, loading: false }) }));

afterEach(() => { cleanup(); auth.user = null; });

function mount() {
  const onVerified = vi.fn();
  render(<LanguageProvider><EmailGate onVerified={onVerified} /></LanguageProvider>);
  return onVerified;
}
const launch = () => screen.getByRole("button", { name: /Launch Designer/i });

describe("EmailGate required name and phone", () => {
  it("shows name and phone as required and no longer optional", () => {
    mount();
    expect(screen.queryByText(/\(optional\)/i)).toBeNull();
    expect(screen.queryByText(/Optional design help/i)).toBeNull();
    expect(screen.getAllByText("(required)")).toHaveLength(3);
  });

  it("does not continue with only an email", () => {
    const onVerified = mount();
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), { target: { value: "guest@example.com" } });
    fireEvent.click(launch());
    expect(onVerified).not.toHaveBeenCalled();
    expect(screen.getByText("Please enter your name.")).toBeTruthy();
    expect(screen.getByText(/Please enter a valid phone number/)).toBeTruthy();
  });

  it("does not continue with a whitespace name or a short phone", () => {
    const onVerified = mount();
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), { target: { value: "guest@example.com" } });
    fireEvent.change(screen.getByPlaceholderText("Full name"), { target: { value: "   " } });
    fireEvent.change(screen.getByPlaceholderText("Phone number"), { target: { value: "555-12" } });
    fireEvent.click(launch());
    expect(onVerified).not.toHaveBeenCalled();
  });

  it("continues with trimmed email, name, and phone once all three are valid", () => {
    const onVerified = mount();
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), { target: { value: " guest@example.com " } });
    fireEvent.change(screen.getByPlaceholderText("Full name"), { target: { value: "  Pat Guest " } });
    fireEvent.change(screen.getByPlaceholderText("Phone number"), { target: { value: " (555) 123-4567 " } });
    fireEvent.click(launch());
    expect(onVerified).toHaveBeenCalledWith({ email: "guest@example.com", name: "Pat Guest", phone: "(555) 123-4567" });
  });

  it("lets a signed-in user through without the form", () => {
    auth.user = { email: "staff@example.com", name: "Staff" };
    const onVerified = mount();
    expect(onVerified).toHaveBeenCalledWith({ email: "staff@example.com", name: "Staff" });
    expect(screen.queryByPlaceholderText("you@example.com")).toBeNull();
  });
});
