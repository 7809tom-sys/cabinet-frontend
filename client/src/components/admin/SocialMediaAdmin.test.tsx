// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ savePost: vi.fn(), setApproved: vi.fn(), markPosted: vi.fn(), saveQuestion: vi.fn(), sendNow: vi.fn(), saveMetaApp: vi.fn(), pickPage: vi.fn(), setAutoPost: vi.fn(), data: { current: null as any } }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/lib/trpc", () => {
  const mutation = (fn: any = vi.fn()) => ({ useMutation: () => ({ mutate: fn, isPending: false }) });
  const invalidate = async () => undefined;
  return {
    trpc: {
      useUtils: () => ({ socialPosts: { get: { invalidate } }, affiliateResources: { adminList: { invalidate } } }),
      socialPosts: {
        get: { useQuery: () => ({ data: calls.data.current, isLoading: false, error: null }) },
        saveLinks: mutation(), saveCadence: mutation(), suggestAnswer: mutation(),
        savePost: mutation(calls.savePost), setApproved: mutation(calls.setApproved), markPosted: mutation(calls.markPosted), saveQuestion: mutation(calls.saveQuestion),
        sendNow: mutation(calls.sendNow), saveMetaApp: mutation(calls.saveMetaApp), pickPage: mutation(calls.pickPage), setAutoPost: mutation(calls.setAutoPost), disconnect: mutation(),
      },
      affiliateResources: { adminDelete: mutation(), signedFile: { useQuery: () => ({ data: undefined }) } },
    },
  };
});

vi.mock("@/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));

import SocialMediaAdmin from "./SocialMediaAdmin";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let container: HTMLDivElement;
let root: Root;
const row = (id: number, plan: object) => ({
  id, title: `Post ${id}`, body: "Words", hashtags: ["kitchen"], hasFile: false, filename: null, mimeType: null, sharedWithAffiliates: false,
  plan: { platforms: ["facebook"], scheduledAt: null, approvedAt: null, posted: [], ...plan },
});
const yesterday = new Date(Date.now() - 864e5).toISOString();
const tomorrow = new Date(Date.now() + 864e5).toISOString();
const find = (id: string) => container.querySelector(`[data-testid="${id}"]`);
const group = (state: string) => find(`social-group-${state}`);
const button = (scope: Element, text: string) => Array.from(scope.querySelectorAll("button")).find((entry) => entry.textContent === text);
const press = (scope: Element, text: string) => act(async () => button(scope, text)!.click());

beforeEach(async () => {
  Object.values(calls).forEach((fn) => typeof fn === "function" && fn.mockReset());
  const question = { answer: "A thin strip.", from: null, forUniversity: true };
  calls.data.current = {
    connection: { appId: "", hasSecret: false, connected: null, choices: [], autoPost: false }, links: [], cadence: { everyDays: 2, time: "09:00" }, pictures: [],
    questions: [{ id: 10, question: "What is a filler?", approvedAt: yesterday, ...question }, { id: 11, question: "Not read yet?", approvedAt: null, ...question }],
    posts: [row(1, {}), row(2, { approvedAt: yesterday, scheduledAt: yesterday }), row(3, { approvedAt: yesterday, scheduledAt: tomorrow }), row(4, { approvedAt: yesterday, posted: [{ platform: "facebook", postedAt: yesterday, url: null }] })],
  };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<SocialMediaAdmin />));
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe("Social Media tab", () => {
  it("says plainly that nothing is sent, and never calls a due post posted", () => {
    expect(find("social-not-connected")!.textContent).toContain("Nothing goes out by itself");
    expect(group("draft")!.textContent).toContain("Post 1");
    expect(group("ready")!.textContent).toContain("Post 2");
    expect(group("scheduled")!.textContent).toContain("Post 3");
    expect(group("posted")!.textContent).toContain("Post 4");
    expect(find("social-connect")!.textContent).toContain("Not connected");
    expect(find("social-connect")!.textContent).toContain("https://www.oldguyscabinetry.com/api/meta/callback");
    expect(button(container, "Post now")).toBeUndefined();
  });

  it("lets a person approve a draft and mark a ready post, not mark a draft", async () => {
    expect(button(group("draft")!, "I posted it")).toBeUndefined();
    await press(group("draft")!, "I read it, approve");
    expect(calls.setApproved).toHaveBeenCalledWith({ id: 1, approved: true });
    await press(group("ready")!, "I posted it");
    expect(calls.markPosted).toHaveBeenCalledWith({ id: 2, platform: "facebook", posted: true });
  });

  it("fills the next open day after the last planned post and saves a draft", async () => {
    await press(group("draft")!, "Edit");
    await press(container, "Use next open day");
    await press(container, "Save as draft");
    const expected = new Date(tomorrow);
    expected.setDate(expected.getDate() + 2);
    expected.setHours(9, 0, 0, 0);
    expect(calls.savePost.mock.calls[0]![0]).toMatchObject({ id: 1, title: "Post 1", hashtags: ["kitchen"], platforms: ["facebook"], scheduledAt: expected.toISOString() });
  });

  it("turns only an approved answer into a post, with the closing line", async () => {
    expect(button(find("social-question-11")!, "Make a post from this")).toBeUndefined();
    await press(find("social-question-10")!, "Make a post from this");
    await press(container, "Save as draft");
    expect(calls.savePost.mock.calls[0]![0].body).toBe("What is a filler?\n\nA thin strip.\n\nDo you have any other questions for us?");
    await press(find("social-question-11")!, "Read and edit");
    await press(find("social-question-form")!, "I read it, approve");
    expect(calls.saveQuestion).toHaveBeenCalledWith(expect.objectContaining({ id: 11, approve: true }));
  });

  const connected = { pageName: "Old Guys Cabinetry", instagramName: null, connectedAt: yesterday };
  const show = async (connection: object, posts: object[]) => {
    calls.data.current = { ...calls.data.current, connection: { appId: "1", hasSecret: true, connected, choices: [], autoPost: false, ...connection }, posts };
    await act(async () => root.render(<SocialMediaAdmin key="again" />));
  };

  it("asks which page, and posts only after a person says yes", async () => {
    await show({ choices: [{ pageId: "7", pageName: "First Class Flooring", instagramName: null }, { pageId: "8", pageName: "Old Guys Cabinetry", instagramName: "og" }] }, [row(2, { platforms: ["facebook", "instagram", "nextdoor"], approvedAt: yesterday }), row(1, {})]);
    await act(async () => Array.from(find("social-pick-page")!.querySelectorAll("button"))[1]!.click());
    expect(calls.pickPage).toHaveBeenCalledWith({ pageId: "8" });
    // No Instagram on this page, no way to send to Nextdoor, and the draft has no button.
    expect(Array.from(container.querySelectorAll("button")).filter((entry) => entry.textContent === "Post now")).toHaveLength(1);
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    await press(container, "Post now");
    expect(calls.sendNow).not.toHaveBeenCalled();
    await press(container, "Post now");
    expect(calls.sendNow).toHaveBeenCalledWith({ id: 2, platform: "facebook", tryAgain: false });
    confirm.mockRestore();
  });

  it("shows a post on its way, one that failed, and one that may be out", async () => {
    const now = new Date().toISOString();
    await show({}, [
      row(1, { approvedAt: yesterday, sending: { facebook: now } }),
      row(2, { approvedAt: yesterday, sending: { facebook: now }, failed: { facebook: { at: now, message: "No.", maybeSent: false } } }),
      row(3, { approvedAt: yesterday, sending: { facebook: now }, failed: { facebook: { at: now, message: "The site did not answer.", maybeSent: true } } }),
    ]);
    expect(find("social-post-1")!.textContent).toContain("Going out now");
    expect(button(find("social-post-1")!, "I posted it")).toBeUndefined();
    expect(find("social-post-2")!.textContent).toContain("It did not go out");
    expect(find("social-post-3")!.textContent).toContain("may already be on Facebook");
  });
});
