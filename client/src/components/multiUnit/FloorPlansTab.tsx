import { useMemo, useState } from "react";
import { ArrowUpRight, Bath, Building2, Calculator, DoorOpen, Pencil, Plus, Ruler, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { multiUnitApi } from "@/lib/multiUnitApi";
import {
  formatNumber,
  isBathroomDesignerRoomType,
  multiUnitRoomDesignerLabel,
  multiUnitRoomParam,
} from "@/lib/multiUnitUi";
import { MULTI_UNIT_ROOM_TYPES, defaultMultiUnitRoomsFor } from "@shared/multiUnitBuilder";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";

type Room = {
  id: number;
  name: string;
  roomType: string;
  kitchenDesignId: number | null;
  hasDesign: boolean;
  designSavedAt: string | null;
  itemCount: number;
  cabinetCodeCount: number;
  bathroomFixtureCount: number;
  sortOrder: number;
};

type Plan = {
  id: number;
  name: string;
  roomType: string;
  unitCount: number;
  hasDesign: boolean;
  designSavedAt: string | null;
  itemCount: number;
  cabinetCodeCount: number;
  bathroomFixtureCount: number;
  designRoomCount: number;
  roomCount: number;
  rooms: Room[];
  sortOrder: number;
};

function roomDesignerHref(projectId: number, room: Room): string {
  const params = new URLSearchParams();
  if (room.hasDesign && room.kitchenDesignId) params.set("load", String(room.kitchenDesignId));
  else params.set("new", "1");
  params.set("multiUnitProject", String(projectId));
  params.set("multiUnitRoom", String(room.id));
  params.set("room", multiUnitRoomParam(room.roomType));
  return `/design?${params.toString()}`;
}

export function FloorPlansTab({ data, refetch }: { data: any; refetch: () => Promise<unknown> }) {
  const { project, plans, permissions } = data;
  const isHotel = project.projectType === "hotel";
  const isBathroomBuilder = project.projectType === "bathroom_builder";
  const defaultRoomNames = defaultMultiUnitRoomsFor(project.projectType)
    .map((room) => room.name)
    .join(", ");
  const parentLabel = isHotel ? "Room type" : "Floor plan";
  const [planDialog, setPlanDialog] = useState<{ mode: "add" | "edit"; plan?: Plan } | null>(null);
  const [planName, setPlanName] = useState("");
  const [planType, setPlanType] = useState("");
  const [planUnits, setPlanUnits] = useState("");
  const [roomDialog, setRoomDialog] = useState<{ mode: "add" | "edit"; plan: Plan; room?: Room } | null>(null);
  const [roomName, setRoomName] = useState("");
  const [roomType, setRoomType] = useState("Kitchen");
  const addPlan = multiUnitApi.addFloorPlan.useMutation({
    onSuccess: async () => {
      toast.success("Floor plan added", { description: "Its standard room designs are ready. Open each room in the Designer." });
      setPlanDialog(null);
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not add the floor plan."),
  });
  const updatePlan = multiUnitApi.updateFloorPlan.useMutation({
    onSuccess: async () => {
      toast.success("Floor plan updated");
      setPlanDialog(null);
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not update the floor plan."),
  });
  const deletePlan = multiUnitApi.deleteFloorPlan.useMutation({
    onSuccess: async () => {
      toast.success("Floor plan removed");
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not remove the floor plan."),
  });
  const addRoom = multiUnitApi.addFloorPlanRoom.useMutation({
    onSuccess: async () => {
      toast.success("Room added");
      setRoomDialog(null);
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not add the room."),
  });
  const updateRoom = multiUnitApi.updateFloorPlanRoom.useMutation({
    onSuccess: async () => {
      toast.success("Room updated");
      setRoomDialog(null);
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not update the room."),
  });
  const deleteRoom = multiUnitApi.deleteFloorPlanRoom.useMutation({
    onSuccess: async () => {
      toast.success("Room removed");
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not remove the room."),
  });
  const assignedUnits = useMemo(() => plans.reduce((sum: number, plan: Plan) => sum + plan.unitCount, 0), [plans]);
  const roomCount = useMemo(() => plans.reduce((sum: number, plan: Plan) => sum + plan.rooms.length, 0), [plans]);
  const designedRoomCount = useMemo(() => plans.reduce((sum: number, plan: Plan) => sum + plan.rooms.filter((room: Room) => room.hasDesign).length, 0), [plans]);
  const remainingUnits = Math.max(0, project.totalUnitCount - assignedUnits);

  const openAddPlan = () => {
    setPlanName(`Plan ${plans.length + 1}`);
    setPlanType(isHotel ? "Hotel room type" : "Apartment unit");
    setPlanUnits("");
    setPlanDialog({ mode: "add" });
  };
  const openEditPlan = (plan: Plan) => {
    setPlanName(plan.name);
    setPlanType(plan.roomType);
    setPlanUnits(String(plan.unitCount));
    setPlanDialog({ mode: "edit", plan });
  };
  const submitPlan = () => {
    const units = Number(planUnits);
    if (!planName.trim()) {
      toast.error("Name the plan.");
      return;
    }
    if (!Number.isInteger(units) || units < 0) {
      toast.error("Enter how many units use this plan.");
      return;
    }
    if (planDialog?.mode === "edit" && planDialog.plan) {
      updatePlan.mutate({
        projectId: project.id,
        planId: planDialog.plan.id,
        name: planName.trim(),
        roomType: planType.trim() || "Unit",
        unitCount: units,
      });
    } else {
      addPlan.mutate({
        projectId: project.id,
        name: planName.trim(),
        roomType: planType.trim() || "Unit",
        unitCount: units,
      });
    }
  };
  const removePlan = (plan: Plan) => {
    if (!window.confirm(`Remove "${plan.name}", its room designs and its unit count from this project?`)) return;
    deletePlan.mutate({ projectId: project.id, planId: plan.id });
  };
  const openAddRoom = (plan: Plan) => {
    setRoomName("");
    setRoomType(isHotel ? "Vanity" : isBathroomBuilder ? "Bathroom" : "Kitchen");
    setRoomDialog({ mode: "add", plan });
  };
  const openEditRoom = (plan: Plan, room: Room) => {
    setRoomName(room.name);
    setRoomType(room.roomType);
    setRoomDialog({ mode: "edit", plan, room });
  };
  const submitRoom = () => {
    if (!roomDialog) return;
    if (!roomName.trim()) {
      toast.error("Name the room.");
      return;
    }
    if (roomDialog.mode === "edit" && roomDialog.room) {
      updateRoom.mutate({
        projectId: project.id,
        roomId: roomDialog.room.id,
        name: roomName.trim(),
        roomType,
      });
    } else {
      addRoom.mutate({
        projectId: project.id,
        planId: roomDialog.plan.id,
        name: roomName.trim(),
        roomType,
      });
    }
  };
  const removeRoom = (plan: Plan, room: Room) => {
    if (!window.confirm(`Remove "${room.name}" from "${plan.name}"? Its cabinet list comes off the project.`)) return;
    deleteRoom.mutate({ projectId: project.id, roomId: room.id });
  };
  const planBusy = addPlan.isPending || updatePlan.isPending;
  const roomBusy = addRoom.isPending || updateRoom.isPending;

  return (
    <div className="space-y-6">
      <Card className="border-stone-200 bg-white">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-stone-900">Units assigned to {isHotel ? "room types" : "floor plans"}</h2>
              <p className="text-sm text-stone-600">
                The unit count belongs to the plan. Each plan has its own kitchen, bathroom, laundry, closet or other room designs, and every room shares that one unit count.
              </p>
            </div>
          </div>
          <div className="min-w-[220px]">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium text-stone-900">{formatNumber(assignedUnits)} / {formatNumber(project.totalUnitCount)} units</span>
              <span className="text-stone-500">{remainingUnits > 0 ? `${formatNumber(remainingUnits)} left` : "All assigned"}</span>
            </div>
            <Progress
              value={project.totalUnitCount > 0 ? Math.min(100, Math.round((assignedUnits / project.totalUnitCount) * 100)) : 0}
              className="mt-2 h-2 bg-stone-100"
            />
            <p className="mt-2 text-xs text-stone-500">{designedRoomCount} of {roomCount} room designs saved</p>
          </div>
        </CardContent>
      </Card>

      {isBathroomBuilder && (
        <div
          data-testid="bathroom-designer-integration-note"
          className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950"
        >
          <Bath className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
          <div>
            <p className="font-semibold">Uses the existing Bathroom Designer</p>
            <p className="mt-1 leading-6 text-sky-900/80">
              Bathroom and Vanity rooms on this plan open the same Bathroom Designer used across Old Guys Cabinetry. Design the room once; its takeoff comes back into this Multi-Unit project.
            </p>
          </div>
        </div>
      )}

      {!permissions.canEditFloorPlans && (
        <div className="rounded-xl border border-stone-200 bg-stone-100/70 px-4 py-3 text-sm text-stone-700">
          Plans and room designs are locked at this stage. You can still open a saved room in the Designer to view it.
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl text-stone-900">{isHotel ? "Room types" : "Floor plans"}</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
            {isBathroomBuilder
              ? "A bathroom plan is one unit layout. Its Bathroom and Vanity rooms open the existing Bathroom Designer; design each room once, then save it to the project."
              : "A floor plan is one apartment layout; a hotel room type works the same way. Design every room once, then save it to the project from the normal Designer."}
          </p>
        </div>
        {permissions.canEditFloorPlans && (
          <Button onClick={openAddPlan}><Plus className="mr-2 h-4 w-4" /> Add {parentLabel.toLowerCase()}</Button>
        )}
      </div>

      {plans.length === 0 ? (
        <Card className="border-dashed border-stone-300 bg-white">
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-stone-500">
              <Ruler className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-stone-900">Add the first {parentLabel.toLowerCase()}</h3>
            <p className="mt-2 max-w-md text-sm leading-6 text-stone-600">
              Name it, enter how many units use it, and we start it with the usual room designs. You can add or remove rooms from there.
            </p>
            {permissions.canEditFloorPlans && (
              <Button className="mt-5" onClick={openAddPlan}><Plus className="mr-2 h-4 w-4" /> Add {parentLabel.toLowerCase()}</Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {plans.map((plan: Plan) => (
            <Card key={plan.id} className="overflow-hidden border-stone-200 bg-white">
              <div className="h-1 w-full bg-gradient-to-r from-[#142033] via-[#d8ab52] to-[#f6e7c4]" />
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-serif text-2xl text-stone-900">{plan.name}</h3>
                      <Badge variant="outline" className="border-stone-200 bg-stone-50 text-stone-600">{plan.unitCount} units</Badge>
                      {plan.hasDesign && <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">{plan.designRoomCount} / {plan.roomCount} rooms designed</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-stone-600">
                      {plan.unitCount === 0
                        ? "No units are assigned to this plan yet."
                        : `Each unit repeats every room below ${plan.unitCount} times.`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {permissions.canEditFloorPlans && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => openEditPlan(plan)}>
                          <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit {parentLabel.toLowerCase()}
                        </Button>
                        <Button variant="ghost" size="sm" className="text-stone-500 hover:text-red-700" onClick={() => removePlan(plan)}>
                          <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Remove
                        </Button>
                      </>
                    )}
                    <div className="rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-500">
                      {formatNumber(plan.itemCount)} cabinets / unit
                    </div>
                    {plan.bathroomFixtureCount > 0 && (
                      <div className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-800">
                        {formatNumber(plan.bathroomFixtureCount)} bathroom fixture{plan.bathroomFixtureCount === 1 ? "" : "s"} / unit
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  {plan.rooms.map((room) => (
                    <div key={room.id} className="flex flex-col gap-3 rounded-xl border border-stone-200 p-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${room.hasDesign ? "bg-emerald-50 text-emerald-700" : "bg-stone-100 text-stone-500"}`}>
                          {isBathroomDesignerRoomType(room.roomType)
                            ? <Bath className="h-4 w-4" />
                            : <DoorOpen className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium text-stone-900">{room.name}</p>
                            <Badge variant="secondary" className="bg-stone-100 text-stone-600">{room.roomType}</Badge>
                            {room.hasDesign
                              ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">{room.itemCount} cabinets / unit</Badge>
                              : <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Not designed</Badge>}
                            {room.bathroomFixtureCount > 0 && (
                              <Badge variant="outline" className="border-sky-200 bg-sky-50 text-sky-800">
                                {room.bathroomFixtureCount} fixture{room.bathroomFixtureCount === 1 ? "" : "s"} / unit
                              </Badge>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-stone-500">
                            {room.hasDesign
                              ? `Saved ${new Date(room.designSavedAt!).toLocaleDateString()} · ${formatNumber(room.cabinetCodeCount)} master code${room.cabinetCodeCount === 1 ? "" : "s"}`
                              : isBathroomDesignerRoomType(room.roomType)
                                ? "Open the existing Bathroom Designer to lay out this bathroom."
                                : "Open the normal Designer to place the cabinets for this room."}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button asChild size="sm" variant={room.hasDesign ? "outline" : "default"}>
                          <a href={roomDesignerHref(project.id, room)}>
                            {multiUnitRoomDesignerLabel(room.roomType, room.hasDesign)}
                            <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
                          </a>
                        </Button>
                        {permissions.canEditFloorPlans && (
                          <>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditRoom(plan, room)} aria-label={`Edit ${room.name}`}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-stone-400 hover:text-red-700" onClick={() => removeRoom(plan, room)} aria-label={`Remove ${room.name}`}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                  {plan.rooms.length === 0 && (
                    <p className="rounded-xl border border-dashed border-stone-200 px-4 py-4 text-sm text-stone-500">
                      This plan has no rooms yet. Add a kitchen, bathroom, laundry or closet design.
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex items-start gap-2 text-xs leading-5 text-stone-500">
                    <Calculator className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    The quantity roll-up multiplies every room’s cabinet list by this plan’s {plan.unitCount} unit{plan.unitCount === 1 ? "" : "s"}, once.
                  </p>
                  {permissions.canEditFloorPlans && (
                    <Button variant="outline" size="sm" onClick={() => openAddRoom(plan)}>
                      <Plus className="mr-1.5 h-3.5 w-3.5" /> Add room
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={planDialog != null} onOpenChange={(open) => { if (!open) setPlanDialog(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">{planDialog?.mode === "edit" ? `Edit ${parentLabel.toLowerCase()}` : `Add ${parentLabel.toLowerCase()}`}</DialogTitle>
            <DialogDescription>
              The unit count is how many {isHotel ? "hotel rooms" : isBathroomBuilder ? "bathroom units" : "apartments"} use this exact plan. Every room in the plan shares that count.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="mu-plan-name">Name</Label>
              <Input id="mu-plan-name" value={planName} onChange={(event) => setPlanName(event.target.value)} placeholder={isHotel ? "e.g. King Suite" : isBathroomBuilder ? "e.g. Plan A — Two-bath unit" : "e.g. Plan A — One bedroom"} autoFocus />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="mu-plan-type">Unit note <span className="font-normal text-stone-500">(optional)</span></Label>
                <Input id="mu-plan-type" value={planType} onChange={(event) => setPlanType(event.target.value)} placeholder="e.g. One-bedroom" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="mu-plan-units">Units using this plan</Label>
                <Input id="mu-plan-units" type="number" min={0} step={1} value={planUnits} onChange={(event) => setPlanUnits(event.target.value)} placeholder="e.g. 70" />
              </div>
            </div>
            {planDialog?.mode === "add" && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-950">
                Starts with {defaultRoomNames} room designs. Add or remove rooms after the plan is created.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPlanDialog(null)}>Cancel</Button>
            <Button onClick={submitPlan} disabled={planBusy}>{planBusy ? "Saving…" : "Save plan"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={roomDialog != null} onOpenChange={(open) => { if (!open) setRoomDialog(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">{roomDialog?.mode === "edit" ? "Edit room" : "Add room"}</DialogTitle>
            <DialogDescription>
              A room design shares its floor plan's unit count. It does not get a unit count of its own.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label>Room type</Label>
              <Select value={roomType} onValueChange={(value) => { setRoomType(value); if (!roomName.trim()) setRoomName(value); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MULTI_UNIT_ROOM_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="mu-room-name">Room name</Label>
              <Input id="mu-room-name" value={roomName} onChange={(event) => setRoomName(event.target.value)} placeholder="e.g. Master bathroom" autoFocus />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRoomDialog(null)}>Cancel</Button>
            <Button onClick={submitRoom} disabled={roomBusy}>{roomBusy ? "Saving…" : "Save room"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
