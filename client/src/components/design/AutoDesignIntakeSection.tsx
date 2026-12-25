import {
  type AutoDesignIntake,
  UTILITY_QUESTIONS,
  PREFERENCE_OPTIONS,
  togglePreference,
  intakeMissing,
  emptyAutoDesignIntake,
  type UtilityId,
  type PreferenceId,
  type IslandOrPeninsula,
  resolvedIslandCooktop,
  AUTO_DESIGN_PENINSULA_WALL_CHOICES,
  AUTO_DESIGN_PENINSULA_RAISED_PROMPT,
  recommendedPeninsulaSinkCenterIn,
  peninsulaSinkDishwasherRecommendation,
} from "@/lib/autoDesignFifteenRules";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

export function AutoDesignIntakeSection(props: {
  intake: AutoDesignIntake;
  onChange: (next: AutoDesignIntake) => void;
  /** A tall oven cabinet was picked: "Cooktop in the island?" starts at yes. */
  ovenCabinetChosen?: boolean;
}) {
  const { intake, onChange, ovenCabinetChosen = false } = props;
  const islandCooktop = resolvedIslandCooktop(intake, ovenCabinetChosen);
  const islandBothSides = intake.islandBothSides !== false;

  const missing = intakeMissing(intake);

  const constructionLine =
    intake.construction === "new"
      ? "More room to play with the dimensions."
      : intake.construction === "old"
        ? "The layout respects the existing walls and openings."
        : "Pick one before the layout math starts.";

  // Tom, Dec 21 2026: "When we type new construction, you can put utilities
  // anywhere you want, so it should not have those questions." New construction
  // hides Step 2 (utilities and wiggle room) and treats every utility as movable.
  const newConstruction = intake.construction === "new";

  const setCanMove = (id: UtilityId, value: boolean) => {
    onChange({
      ...intake,
      canMove: { ...intake.canMove, [id]: value },
    });
  };

  const setIslandOrPeninsula = (value: IslandOrPeninsula) => {
    onChange({
      ...intake,
      islandOrPeninsula: value,
      peninsulaSide: value === "peninsula" ? intake.peninsulaSide : null,
      peninsulaWall: value === "peninsula" ? intake.peninsulaWall ?? null : null,
      peninsulaFromCornerIn: value === "peninsula" ? intake.peninsulaFromCornerIn ?? null : null,
    });
  };

  const setPeninsulaSide = (wall: "top" | "bottom" | "left" | "right") => {
    onChange({
      ...intake,
      peninsulaWall: wall,
      // Older readers only know left/right; top/bottom leave peninsulaSide empty.
      peninsulaSide: wall === "left" || wall === "right" ? wall : null,
    });
  };

  return (
    <section
      data-testid="auto-design-intake"
      className="grid gap-3 rounded-lg border border-[#d7a46c]/60 bg-[#fffdf9] p-3"
    >
      {/* Step 1 · New or old construction (rule 11) */}
      <div className="grid gap-2">
        <p className="text-sm font-semibold text-[#244338]">
          Step 1 · New or old construction
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={intake.construction === "new" ? "default" : "outline"}
            className={intake.construction === "new" ? "bg-[#244338] text-[#fffdf9] hover:bg-[#244338]/90" : undefined}
            aria-pressed={intake.construction === "new"}
            data-testid="intake-construction-new"
            onClick={() =>
              onChange({
                ...intake,
                construction: "new",
                // New construction can put utilities anywhere: drop any earlier
                // "cannot move" answers so nothing is locked.
                canMove: { ...emptyAutoDesignIntake().canMove },
              })
            }
          >
            New construction
          </Button>
          <Button
            type="button"
            size="sm"
            variant={intake.construction === "old" ? "default" : "outline"}
            className={intake.construction === "old" ? "bg-[#244338] text-[#fffdf9] hover:bg-[#244338]/90" : undefined}
            aria-pressed={intake.construction === "old"}
            data-testid="intake-construction-old"
            onClick={() => onChange({ ...intake, construction: "old" })}
          >
            Old construction
          </Button>
        </div>
        <p className="text-xs text-neutral-500">{constructionLine}</p>
      </div>

      {/* Step 2 · Utilities and wiggle room (rule 2) — skipped for new construction */}
      {newConstruction ? (
        <p
          data-testid="intake-utilities-skipped-new-construction"
          className="text-xs text-neutral-500"
        >
          New construction: utilities can go anywhere, so there are no utility questions. Auto-Design places the sink, range, dishwasher, and refrigerator.
        </p>
      ) : (
      <div className="grid gap-2" data-testid="intake-utilities-step">
        <p className="text-sm font-semibold text-[#244338]">
          Step 2 · Utilities and wiggle room
        </p>
        <p className="text-xs text-neutral-500">
          Yes keeps the standard 3 in wiggle room each way. No locks it where it is.
        </p>
        <div className="grid gap-2">
          {UTILITY_QUESTIONS.map((q) => {
            const value = intake.canMove[q.id];
            return (
              <div key={q.id} className="grid gap-1">
                <p className="text-xs font-bold text-[#244338]">{q.label}</p>
                <p className="text-xs text-neutral-600">{q.question}</p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={value === true ? "default" : "outline"}
                    className={value === true ? "bg-[#244338] text-[#fffdf9] hover:bg-[#244338]/90" : undefined}
                    aria-pressed={value === true}
                    data-testid={`intake-move-${q.id}-yes`}
                    onClick={() => setCanMove(q.id, true)}
                  >
                    Yes
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={value === false ? "default" : "outline"}
                    className={value === false ? "bg-[#244338] text-[#fffdf9] hover:bg-[#244338]/90" : undefined}
                    aria-pressed={value === false}
                    data-testid={`intake-move-${q.id}-no`}
                    onClick={() => setCanMove(q.id, false)}
                  >
                    No
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Step 3 · What the customer wants (rule 12) */}
      <div className="grid gap-2">
        <p className="text-sm font-semibold text-[#244338]">
          Step 3 · What the customer wants
        </p>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="intake-preferences-trigger"
            >
              Pick options ({intake.preferences.length} selected)
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72">
            <DropdownMenuLabel>Customer preferences</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {PREFERENCE_OPTIONS.map((opt) => (
              <DropdownMenuCheckboxItem
                key={opt.id}
                checked={intake.preferences.includes(opt.id)}
                onCheckedChange={(checked) =>
                  onChange(togglePreference(intake, opt.id, checked === true))
                }
                onSelect={(e) => e.preventDefault()}
              >
                <span className="flex flex-col">
                  <span>{opt.label}</span>
                  <span className="text-xs text-neutral-500">{opt.hint}</span>
                </span>
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {intake.preferences.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {intake.preferences.map((id: PreferenceId) => {
              const opt = PREFERENCE_OPTIONS.find((o) => o.id === id);
              return (
                <span
                  key={id}
                  data-testid={`intake-pref-chip-${id}`}
                  className="rounded-full bg-[#f6f3ed] px-2 py-0.5 text-xs text-[#244338]"
                >
                  {opt ? opt.label : id}
                </span>
              );
            })}
          </div>
        ) : null}

        <div className="grid gap-2">
          <Select
            value={intake.islandOrPeninsula}
            onValueChange={(value) => setIslandOrPeninsula(value as IslandOrPeninsula)}
          >
            <SelectTrigger size="sm" aria-label="Island or peninsula">
              <SelectValue placeholder="Island or peninsula" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Neither</SelectItem>
              <SelectItem value="island">Island</SelectItem>
              <SelectItem value="peninsula">Peninsula</SelectItem>
            </SelectContent>
          </Select>

          {intake.islandOrPeninsula === "island" ? (
            <div className="grid gap-2" data-testid="intake-island-options">
              <p className="text-xs font-semibold text-[#244338]">How do you want your island?</p>
              <Select
                value={islandCooktop ? "yes" : "no"}
                onValueChange={(value) => onChange({ ...intake, islandCooktop: value === "yes" })}
              >
                <SelectTrigger size="sm" aria-label="Cooktop in the island" data-testid="intake-island-cooktop">
                  <SelectValue placeholder="Cooktop in the island?" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="yes">Cooktop in the island</SelectItem>
                  <SelectItem value="no">No cooktop in the island</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={islandBothSides ? "both" : "front"}
                onValueChange={(value) => onChange({ ...intake, islandBothSides: value === "both" })}
              >
                <SelectTrigger size="sm" aria-label="Island cabinet sides" data-testid="intake-island-sides">
                  <SelectValue placeholder="Cabinets on both sides?" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="both">Cabinets on both sides when there is room</SelectItem>
                  <SelectItem value="front">Cabinets on one side, seating on the other</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-neutral-500" data-testid="intake-island-cooktop-hint">
                {islandCooktop
                  ? "The cooktop sits on a cooktop base in the island, so no range goes on the wall."
                  : "The range stays on the wall."}
                {ovenCabinetChosen && intake.islandCooktop == null
                  ? " Picked for you because an oven cabinet is in the plan; change it if the customer wants a range."
                  : ""}
              </p>
            </div>
          ) : null}

          {intake.islandOrPeninsula === "peninsula" ? (
            <div className="grid gap-2" data-testid="intake-peninsula-options">
              <Select
                value={intake.peninsulaWall ?? intake.peninsulaSide ?? undefined}
                onValueChange={(value) => setPeninsulaSide(value as "top" | "bottom" | "left" | "right")}
              >
                <SelectTrigger size="sm" aria-label="Peninsula wall">
                  <SelectValue placeholder="Peninsula wall" />
                </SelectTrigger>
                <SelectContent>
                  {AUTO_DESIGN_PENINSULA_WALL_CHOICES.map((choice) => (
                    <SelectItem key={choice.wall} value={choice.wall}>{choice.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <label className="grid gap-1 text-xs font-semibold text-[#244338]">
                How many inches from that wall&apos;s corner?
                <input
                  type="number"
                  min={0}
                  step={0.125}
                  inputMode="decimal"
                  aria-label="How many inches from that wall's corner?"
                  data-testid="intake-peninsula-from-corner"
                  className="h-8 rounded-md border border-input bg-transparent px-2 text-sm font-normal"
                  placeholder={'e.g. 96"'}
                  value={intake.peninsulaFromCornerIn ?? ""}
                  onChange={(event) => {
                    const raw = event.target.value;
                    const parsed = raw === "" ? null : Number(raw);
                    onChange({
                      ...intake,
                      peninsulaFromCornerIn: parsed != null && Number.isFinite(parsed) ? parsed : null,
                    });
                  }}
                />
              </label>
              <p className="text-xs text-neutral-500">
                The peninsula turns off that wall there and runs as long as it can while keeping 42 in of walk space from its end to the cabinets opposite. The wall run stops at the peninsula.
              </p>
              {(intake.peninsulaWall ?? intake.peninsulaSide) ? (
                <>
                  <label className="grid gap-1 text-xs font-semibold text-[#244338]">
                    Sink base center on the peninsula (inches from the wall, on center)
                    <input
                      type="number"
                      min={0}
                      step={0.125}
                      inputMode="decimal"
                      aria-label="Sink base center on the peninsula (inches from the wall, on center)"
                      data-testid="intake-peninsula-sink-center"
                      className="h-8 rounded-md border border-input bg-transparent px-2 text-sm font-normal"
                      value={intake.peninsulaSinkCenterIn ?? recommendedPeninsulaSinkCenterIn()}
                      onChange={(event) => {
                        const raw = event.target.value;
                        const parsed = raw === "" ? null : Number(raw);
                        onChange({
                          ...intake,
                          peninsulaSinkCenterIn: parsed != null && Number.isFinite(parsed) ? parsed : null,
                        });
                      }}
                    />
                  </label>
                  <p className="text-xs text-neutral-500" data-testid="intake-peninsula-sink-recommendation">
                    {peninsulaSinkDishwasherRecommendation(
                      AUTO_DESIGN_PENINSULA_WALL_CHOICES.find((choice) => choice.wall === (intake.peninsulaWall ?? intake.peninsulaSide))?.label ?? "selected",
                    )}
                  </p>
                  <div className="grid gap-1" data-testid="intake-peninsula-raised">
                    <span className="text-xs font-semibold text-[#244338]">{AUTO_DESIGN_PENINSULA_RAISED_PROMPT}</span>
                    <div className="flex gap-2">
                      <Button type="button" size="sm" variant={intake.peninsulaRaised === true ? "default" : "outline"} aria-pressed={intake.peninsulaRaised === true} onClick={() => onChange({ ...intake, peninsulaRaised: true })}>Yes</Button>
                      <Button type="button" size="sm" variant={intake.peninsulaRaised === false ? "default" : "outline"} aria-pressed={intake.peninsulaRaised === false} onClick={() => onChange({ ...intake, peninsulaRaised: false })}>No</Button>
                    </div>
                    {intake.peninsulaRaised === true ? (
                      <p className="text-xs text-neutral-500">Raised bar top on the room-facing side, opposite the doors and drawers, so people in the room do not see the sink or dishwasher on the lower work side.</p>
                    ) : null}
                  </div>
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Missing answers */}
      {missing.length > 0 ? (
        <ul data-testid="intake-missing" className="grid gap-1">
          {missing.map((sentence) => (
            <li key={sentence} className="text-xs font-medium text-[#244338]">
              {sentence}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
