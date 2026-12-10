import type { RoomData } from "@/lib/design";
import { ROOM_MAX_IN, ROOM_MIN_IN } from "@/lib/design";
import { polygonBounds, wallSegmentLength, type CustomWall, type RoomVertex } from "@/lib/polygonRoom";

export const ROOM_SIZE_MIN_WALL_IN = 6;

export type RoomWallLength = {
  id: string;
  label: string;
  length: number;
};

export function clampRoomSpan(value: number, minimum = ROOM_MIN_IN): number {
  if (!Number.isFinite(value)) return minimum;
  return Math.max(minimum, Math.min(ROOM_MAX_IN, Math.round(value * 8) / 8));
}

export function clampWallLength(value: number): number {
  if (!Number.isFinite(value)) return ROOM_SIZE_MIN_WALL_IN;
  return Math.max(ROOM_SIZE_MIN_WALL_IN, Math.min(ROOM_MAX_IN, Math.round(value * 8) / 8));
}

/** L-shapes and other outlines with more than four walls. A rectangle stays width × depth. */
export function isShapedRoom(room: RoomData): boolean {
  return Boolean(room.vertices && room.vertices.length > 4 && room.customWalls && room.customWalls.length > 4);
}

export function roomWallLengths(room: RoomData): RoomWallLength[] {
  if (!room.vertices?.length || !room.customWalls?.length) return [];
  return room.customWalls.map((wall, index) => ({
    id: wall.id,
    label: wall.label?.trim() || `Wall ${index + 1}`,
    length: Math.round(wallSegmentLength(wall, room.vertices!) * 8) / 8,
  }));
}

export function scaleRoomBox(room: RoomData, width: number, depth: number, minimumDepth = ROOM_MIN_IN): RoomData {
  const nextWidth = clampRoomSpan(width);
  const nextDepth = clampRoomSpan(depth, minimumDepth);
  if (!isShapedRoom(room) || !room.vertices) {
    return { ...room, width: nextWidth, depth: nextDepth };
  }
  const bounds = polygonBounds(room.vertices);
  const sx = bounds.width > 0.5 ? nextWidth / bounds.width : 1;
  const sy = bounds.height > 0.5 ? nextDepth / bounds.height : 1;
  const vertices = room.vertices.map((vertex) => ({
    ...vertex,
    x: (vertex.x - bounds.minX) * sx,
    y: (vertex.y - bounds.minY) * sy,
  }));
  const nextBounds = polygonBounds(vertices);
  return {
    ...room,
    vertices,
    width: Math.round(nextBounds.width * 8) / 8,
    depth: Math.round(nextBounds.height * 8) / 8,
  };
}

function shiftClosedWall(
  vertices: RoomVertex[],
  wall: CustomWall,
  lengthIn: number,
): RoomVertex[] | null {
  const start = vertices.find((vertex) => vertex.id === wall.startVertexId);
  const end = vertices.find((vertex) => vertex.id === wall.endVertexId);
  if (!start || !end) return null;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const current = Math.hypot(dx, dy);
  if (current < 0.5) return null;
  const nextLength = clampWallLength(lengthIn);
  const delta = nextLength - current;
  if (Math.abs(delta) < 0.05) return vertices;
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const shiftX = horizontal ? (dx / current) * delta : 0;
  const shiftY = horizontal ? 0 : (dy / current) * delta;
  return vertices.map((vertex) => {
    if (vertex.id === start.id) return vertex;
    if (horizontal && Math.abs(vertex.x - end.x) < 0.75) return { ...vertex, x: vertex.x + shiftX };
    if (!horizontal && Math.abs(vertex.y - end.y) < 0.75) return { ...vertex, y: vertex.y + shiftY };
    return vertex;
  });
}

/** Move one orthogonal wall to a new length and keep the outline closed. */
export function setShapedWallLength(room: RoomData, wallId: string, lengthIn: number): RoomData {
  if (!room.vertices?.length || !room.customWalls?.length) return room;
  const wall = room.customWalls.find((candidate) => candidate.id === wallId);
  if (!wall) return room;
  const moved = shiftClosedWall(room.vertices, wall, lengthIn);
  if (!moved) return room;
  const bounds = polygonBounds(moved);
  const vertices = moved.map((vertex) => ({
    ...vertex,
    x: vertex.x - bounds.minX,
    y: vertex.y - bounds.minY,
  }));
  return {
    ...room,
    vertices,
    customWalls: room.customWalls,
    width: Math.round(bounds.width * 8) / 8,
    depth: Math.round(bounds.height * 8) / 8,
  };
}

export function applyRoomSizeDraft(
  room: RoomData,
  draft: { width: number; depth: number; walls?: RoomWallLength[] },
  minimumDepth = ROOM_MIN_IN,
): RoomData {
  if (!isShapedRoom(room)) return scaleRoomBox(room, draft.width, draft.depth, minimumDepth);
  let next = scaleRoomBox(room, draft.width, draft.depth, minimumDepth);
  for (const wall of draft.walls ?? []) {
    const current = roomWallLengths(next).find((candidate) => candidate.id === wall.id);
    if (!current || Math.abs(current.length - wall.length) < 0.5) continue;
    next = setShapedWallLength(next, wall.id, wall.length);
  }
  return next;
}
