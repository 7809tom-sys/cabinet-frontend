import { trpc } from "@/lib/trpc";
import type { AffiliateSocialLink } from "@shared/affiliateSocialLinks";
import type { SocialCadence, SocialPostPlan, SocialPostPlatform } from "@shared/socialPosts";

/** This repo typechecks without the backend's AppRouter, so the client is cast like libraryAdminProcedures. */
export type SocialPostRow = {
  id: number;
  title: string;
  body: string | null;
  hashtags: string[];
  hasFile: boolean;
  filename: string | null;
  mimeType: string | null;
  sharedWithAffiliates: boolean;
  plan: SocialPostPlan;
};
export type SocialQuestionRow = {
  id: number;
  question: string;
  answer: string;
  from: string | null;
  approvedAt: string | null;
  forUniversity: boolean;
};
export type SocialPostsData = {
  links: AffiliateSocialLink[];
  cadence: SocialCadence;
  pictures: Array<{ id: number; title: string }>;
  questions: SocialQuestionRow[];
  posts: SocialPostRow[];
};
export type SavePostInput = {
  id?: number;
  title: string;
  body: string;
  hashtags: string[];
  platforms: SocialPostPlatform[];
  scheduledAt: string | null;
  filename?: string;
  mimeType?: string;
  dataBase64?: string;
  pictureFromId?: number;
};
export type SaveQuestionInput = { id?: number; question: string; answer: string; from: string | null; forUniversity: boolean; approve: boolean };

type Mutation<I, O = unknown> = {
  useMutation: (options?: { onSuccess?: (result: O) => void; onError?: (error: { message: string }) => void }) => { mutate: (input: I) => void; isPending: boolean };
};
type Query<I, O> = { useQuery: (input?: I, options?: object) => { data?: O; isLoading: boolean; error: { message: string } | null } };

export const socialPostsApi = trpc as unknown as {
  useUtils: () => {
    socialPosts: { get: { invalidate: () => Promise<void> } };
    affiliateResources: { adminList: { invalidate: () => Promise<void> } };
  };
  socialPosts: {
    get: Query<undefined, SocialPostsData>;
    saveLinks: Mutation<{ links: Array<{ id?: string; platform: string; label?: string; url?: string }> }>;
    saveCadence: Mutation<SocialCadence>;
    savePost: Mutation<SavePostInput>;
    setApproved: Mutation<{ id: number; approved: boolean }>;
    markPosted: Mutation<{ id: number; platform: SocialPostPlatform; posted: boolean }>;
    saveQuestion: Mutation<SaveQuestionInput>;
    suggestAnswer: Mutation<{ question: string }, { answer: string }>;
  };
  affiliateResources: {
    adminDelete: Mutation<{ id: number }>;
    signedFile: Query<{ id: number; kind: "file" }, { url: string; filename: string | null; mimeType: string | null }>;
  };
};
