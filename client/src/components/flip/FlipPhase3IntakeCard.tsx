import { FLIP_ADA_NOTICE, type FlipPhase3Intake, type FlipProjectGoal, type FlipRoomType } from "@/lib/flipPhase3Quote";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FlipRefaceMaterialSelect } from "@/components/flip/FlipRefaceMaterialSelect";
import { useFlipRefaceMaterials } from "@/lib/flipRefaceMaterials";
import { FLIP_DEFAULT_REFACE_SUPPLIER_NAME } from "@shared/flipPricingConfig";

const ROOM_OPTIONS: Array<{ value: FlipRoomType; label: string }> = [
  { value: "kitchen", label: "Kitchen" },
  { value: "bathroom", label: "Bathroom Vanity" },
];

const GOAL_OPTIONS: Array<{ value: FlipProjectGoal; label: string }> = [
  { value: "compare", label: "Compare Reface vs. New Kitchen" },
  { value: "reface", label: "Cabinet Refacing Only" },
  { value: "new_kitchen", label: "Full New Kitchen" },
];

export function FlipPhase3IntakeCard({
  intake,
  onChange,
}: {
  intake: FlipPhase3Intake;
  onChange: (next: FlipPhase3Intake) => void;
}) {
  const { materials, supplierName } = useFlipRefaceMaterials();
  return (
    <Card className="mt-6 border-[#e4d3b0] bg-[#fffaf1]" data-testid="flip-phase3-intake">
      <CardHeader className="pb-2">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b88a3d]">Project setup</p>
        <CardTitle className="font-serif text-2xl">Answer these before photos and walls</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <fieldset>
          <legend className="text-sm font-semibold">Is this an ADA kitchen?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className={`rounded-md border px-4 py-2 text-sm font-semibold ${
                intake.isAda ? "border-[#b88a3d] bg-[#f4ead8] text-[#8b6427]" : "border-border bg-background"
              }`}
              aria-pressed={intake.isAda}
              data-testid="flip-ada-yes"
              onClick={() => onChange({ ...intake, isAda: true })}
            >
              Yes
            </button>
            <button
              type="button"
              className={`rounded-md border px-4 py-2 text-sm font-semibold ${
                !intake.isAda ? "border-[#b88a3d] bg-[#f4ead8] text-[#8b6427]" : "border-border bg-background"
              }`}
              aria-pressed={!intake.isAda}
              data-testid="flip-ada-no"
              onClick={() => onChange({ ...intake, isAda: false })}
            >
              No
            </button>
          </div>
          {intake.isAda && (
            <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm leading-6 text-amber-950" data-testid="flip-ada-notice">
              {FLIP_ADA_NOTICE}
            </p>
          )}
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold">Room type</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {ROOM_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`rounded-md border px-4 py-2 text-sm font-semibold ${
                  intake.roomType === option.value
                    ? "border-[#b88a3d] bg-[#f4ead8] text-[#8b6427]"
                    : "border-border bg-background"
                }`}
                aria-pressed={intake.roomType === option.value}
                data-testid={`flip-room-${option.value}`}
                onClick={() => onChange({ ...intake, roomType: option.value })}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <FlipRefaceMaterialSelect
          value={intake.refaceMaterialId}
          materials={materials}
          supplierName={supplierName || FLIP_DEFAULT_REFACE_SUPPLIER_NAME}
          onChange={(refaceMaterialId) => onChange({ ...intake, refaceMaterialId })}
        />

        <fieldset>
          <legend className="text-sm font-semibold">Project goal</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {GOAL_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`rounded-md border px-4 py-2 text-sm font-semibold ${
                  intake.projectGoal === option.value
                    ? "border-[#b88a3d] bg-[#f4ead8] text-[#8b6427]"
                    : "border-border bg-background"
                }`}
                aria-pressed={intake.projectGoal === option.value}
                data-testid={`flip-goal-${option.value}`}
                onClick={() => onChange({ ...intake, projectGoal: option.value })}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>
      </CardContent>
    </Card>
  );
}
