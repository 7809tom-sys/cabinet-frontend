import type { FlipWallDetection } from "@shared/flipLayout";
import type { FlipWallKind } from "@shared/flipMyKitchen";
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
};

export type FlipProjectView = {
  project: FlipProjectSummary;
  walls: FlipServerWall[];
  otherPhotos: FlipPhotoSummary[];
};
