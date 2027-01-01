import {
  FLIP_JOINT_ANGLE_LABELS,
  FLIP_JOINT_ANGLES,
  describeFlipWallJoint,
  disconnectedFlipPerimeterWalls,
  isFlipIslandWall,
  updateFlipWallJoint,
  type FlipJointAngle,
  type FlipKitchenShape,
  type FlipShapeWall,
  type FlipWallJoint,
} from "@shared/flipKitchenShape";
import { flipWallRoleBadge, normalizeFlipWallKind } from "@shared/flipMyKitchen";

function wallName(wall: FlipShapeWall): string {
  return flipWallRoleBadge(normalizeFlipWallKind(wall.kind, wall.label), wall.label);
}

export function FlipWallConnections({
  shape,
  walls,
  joints,
  onChange,
  skippedWallIds = [],
}: {
  shape: FlipKitchenShape;
  walls: readonly FlipShapeWall[];
  joints: readonly FlipWallJoint[];
  onChange: (joints: FlipWallJoint[]) => void;
  /** Walls without photos are skipped, so their corner connections are not used. */
  skippedWallIds?: readonly number[];
}) {
  const disconnected = disconnectedFlipPerimeterWalls(shape, walls, joints);
  const skippedWallIdSet = new Set(skippedWallIds);
  const skippedConnections = joints.filter(
    (joint) =>
      joint.angle !== "standalone" &&
      joint.toWallId != null &&
      (skippedWallIdSet.has(joint.fromWallId) || skippedWallIdSet.has(joint.toWallId)),
  );

  function patchJoint(fromWallId: number, patch: Partial<FlipWallJoint>) {
    const wall = walls.find((item) => item.id === fromWallId);
    if (wall && isFlipIslandWall(wall)) return;
    onChange(updateFlipWallJoint(joints, fromWallId, patch));
  }

  return (
    <div className="space-y-3 rounded-lg border bg-card p-3" data-testid="flip-wall-connections">
      <div>
        <p className="text-sm font-semibold">Wall Connections</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          Map each corner: Wall A (Right end) connects to Wall B (Left end). Use 90°, 45°, or 135°
          for turns, or mark a wall Standalone. Islands stay standalone.
        </p>
      </div>

      {skippedConnections.length > 0 && (
        <div
          className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs leading-5 text-amber-950"
          data-testid="flip-skipped-connections-warning"
        >
          <span className="font-semibold">Skipped walls are ignored as connections.</span>{" "}
          {skippedConnections
            .map((joint) => {
              const from = walls.find((wall) => wall.id === joint.fromWallId);
              const to = walls.find((wall) => wall.id === joint.toWallId);
              return `${from ? wallName(from) : "Wall"} → ${to ? wallName(to) : "Wall"}`;
            })
            .join("; ")}{" "}
          will not be used in the designer because the target wall has no photo. Connect your photographed walls only.
        </div>
      )}

      {disconnected.length > 0 && (
        <div
          className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs leading-5 text-amber-950"
          data-testid="flip-disconnected-wall-warning"
        >
          <span className="mr-2 inline-flex rounded-full bg-amber-200 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide">
            Not connected
          </span>
          {disconnected.map(wallName).join(", ")} {disconnected.length === 1 ? "is" : "are"} not connected
          to another wall. Connect every perimeter wall for this kitchen shape.
        </div>
      )}

      <div className="space-y-2">
        {walls.map((wall) => {
          const joint =
            joints.find((item) => item.fromWallId === wall.id) ?? {
              fromWallId: wall.id,
              fromEnd: "right" as const,
              toWallId: null,
              toEnd: null,
              angle: "standalone" as const,
            };
          const island = isFlipIslandWall(wall);
          const disconnectedWall = disconnected.some((item) => item.id === wall.id);
          return (
            <div
              key={wall.id}
              className={`rounded-md border p-2 ${disconnectedWall ? "border-amber-300 bg-amber-50/60" : "border-border"}`}
              data-testid={`flip-wall-joint-${wall.id}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold">{wallName(wall)}</span>
                {island && (
                  <span className="rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
                    Standalone
                  </span>
                )}
                {disconnectedWall && (
                  <span
                    className="rounded-full bg-amber-200 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-950"
                    data-testid={`flip-wall-disconnected-badge-${wall.id}`}
                  >
                    Not connected
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] leading-4 text-muted-foreground" data-testid={`flip-wall-joint-copy-${wall.id}`}>
                {describeFlipWallJoint(joint, walls)}
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Connects to
                  <select
                    aria-label={`${wallName(wall)} connects to`}
                    data-testid={`flip-wall-joint-target-${wall.id}`}
                    disabled={island}
                    value={joint.toWallId ?? ""}
                    onChange={(event) => {
                      const raw = event.target.value;
                      if (!raw) {
                        patchJoint(wall.id, { toWallId: null, toEnd: null, angle: "standalone" });
                        return;
                      }
                      patchJoint(wall.id, {
                        toWallId: Number(raw),
                        toEnd: "left",
                        angle: joint.angle === "standalone" ? 90 : joint.angle,
                      });
                    }}
                    className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm font-normal text-foreground"
                  >
                    <option value="">Standalone / Not connected</option>
                    {walls
                      .filter((other) => other.id !== wall.id)
                      .map((other) => (
                        <option key={other.id} value={other.id}>
                          {wallName(other)}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Corner angle
                  <select
                    aria-label={`${wallName(wall)} corner angle`}
                    data-testid={`flip-wall-joint-angle-${wall.id}`}
                    disabled={island}
                    value={String(joint.angle)}
                    onChange={(event) => {
                      const raw = event.target.value;
                      const angle: FlipJointAngle = raw === "standalone" ? "standalone" : (Number(raw) as 90 | 45 | 135);
                      if (angle === "standalone") {
                        patchJoint(wall.id, { toWallId: null, toEnd: null, angle: "standalone" });
                        return;
                      }
                      patchJoint(wall.id, { angle, toWallId: joint.toWallId, toEnd: joint.toEnd ?? "left" });
                    }}
                    className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm font-normal text-foreground"
                  >
                    {FLIP_JOINT_ANGLES.filter((angle) => angle !== "standalone").map((angle) => (
                      <option key={String(angle)} value={String(angle)}>
                        {FLIP_JOINT_ANGLE_LABELS[String(angle)]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
