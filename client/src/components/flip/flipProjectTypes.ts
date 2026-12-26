import type { FlipWallDetection } from "@shared/flipLayout";
import type { FlipWallKind } from "@shared/flipMyKitchen";
import type { FlipDesignSuggestion } from "@/lib/flipDesignSuggestions";
import type { FlipPhotoSummary } from "./FlipWallCard";

export type FlipProjectSummary = {
  id: number;
  name: string;
  status: "draft" | "ready" | "design_created";
  isTest: boolean;
  designId: number | null;
  ceilingHeightIn: number | null;
  updatedAt: string | Date;
};

export type FlipServerWall = {
  id: number;
  label: string;
  kind: FlipWallKind;
  lengthIn: number | null;
  tapeConfirmed: boolean;
  photos: FlipPhotoSummary[];
  detection: FlipWallDetection | null;
  /** Optional backend design-improvement suggestions for this wall. */
  designSuggestions?: FlipDesignSuggestion[] | null;
};

export type FlipProjectView = {
  project: FlipProjectSummary;
  walls: FlipServerWall[];
  otherPhotos: FlipPhotoSummary[];
  /** Optional project-level design-improvement suggestions from getProject. */
  designSuggestions?: FlipDesignSuggestion[] | null;
  /** Present on detectWall responses when vision saw a return wall. */
  adjacentWalls?: Array<{
    side?: "left" | "right" | string | null;
    cornerAngleDeg?: number | null;
    label?: string | null;
  }> | null;
  cornerAngleDeg?: number | null;
};
