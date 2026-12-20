import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowRight, Bath, Building2, CheckCircle2, DoorOpen, FileSpreadsheet, Layers,
  PackageCheck, Palette, Plus, ShieldCheck, Truck, UserRound,
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { getSiteSignInUrl } from "@/const";
import { useSeo } from "@/hooks/useSeo";
import { multiUnitApi } from "@/lib/multiUnitApi";
import { PROJECT_TYPE_OPTIONS, formatShortDate, projectTypeLabel, statusBadgeClass } from "@/lib/multiUnitUi";
import {
  MULTI_UNIT_STATUS_LABELS,
  defaultMultiUnitRoomsFor,
  type MultiUnitProjectStatus,
} from "@shared/multiUnitBuilder";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

const PROJECT_TYPES = [...PROJECT_TYPE_OPTIONS];

const STEPS = [
  {
    icon: Layers,
    step: "01",
    title: "Design each floor plan once",
    body: "Kitchen, bathroom, laundry and closets. Bathroom builder plans open the existing Bathroom Designer for every Bathroom and Vanity room.",
  },
  {
    icon: Building2,
    step: "02",
    title: "Say how many units use it",
    body: "Enter a unit count on each plan. Six floor plans cover 400 units — you design six, not four hundred.",
  },
  {
    icon: Palette,
    step: "03",
    title: "Choose the project look once",
    body: "Pick one finish and one door style from the full catalog. Add a batch only when some units differ.",
  },
  {
    icon: Truck,
    step: "04",
    title: "Get one rolled-up order",
    body: "Cabinet codes multiply across every plan and unit count, with a container estimate and exportable build lists.",
  },
];

export default function MultiUnitBuilder() {
  useSeo({
    title: "Multi-Unit Builder — Old Guys Cabinetry",
    description: "Design each floor plan once and get one rolled-up build order sized in shipping containers.",
  });
  const { user, loading, isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [totalUnitCount, setTotalUnitCount] = useState("100");
  const [projectType, setProjectType] = useState("apartment");
  const defaultRoomNames = defaultMultiUnitRoomsFor(projectType).map((room) => room.name).join(", ");
  const projects = multiUnitApi.listProjects.useQuery(undefined, {
    enabled: isAuthenticated,
    retry: false,
  });
  const createProject = multiUnitApi.createProject.useMutation({
    onSuccess: (result: { id: number }) => {
      toast.success("Project created", { description: "Add your first floor plan and open it in the Designer." });
      setCreateOpen(false);
      setName("");
      setLocation("");
      setTotalUnitCount("100");
      setProjectType("apartment");
      navigate(`/multi-unit-builder/${result.id}`);
    },
    onError: (error: { message?: string }) => {
      toast.error(error.message || "Could not create the project.");
    },
  });

  const submitCreate = () => {
    const units = Number(totalUnitCount);
    if (name.trim().length < 2) {
      toast.error("Give the project a name.");
      return;
    }
    if (!Number.isInteger(units) || units < 1) {
      toast.error("Enter the total number of units.");
      return;
    }
    createProject.mutate({
      name: name.trim(),
      location: location.trim() || null,
      totalUnitCount: units,
      projectType,
    });
  };

  const openCreate = (initialType = "apartment") => {
    setProjectType(initialType);
    setCreateOpen(true);
  };

  const closeCreate = () => {
    setCreateOpen(false);
    setProjectType("apartment");
  };

  return (
    <div className="min-h-screen bg-stone-50">
      <section className="relative overflow-hidden bg-[#101c2c] text-white">
        <div className="absolute inset-0 opacity-40" style={{
          backgroundImage: "radial-gradient(circle at 15% 20%, rgba(216,171,82,0.32), transparent 32%), radial-gradient(circle at 85% 10%, rgba(88,133,177,0.3), transparent 36%), linear-gradient(120deg, transparent 45%, rgba(255,255,255,0.03) 45%, rgba(255,255,255,0.03) 55%, transparent 55%)",
        }} />
        <div className="relative mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <div className="max-w-3xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-amber-200">
              <Building2 className="h-3.5 w-3.5" /> Built for volume projects
            </div>
            <h1 className="font-serif text-4xl leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Design one floor plan.<br /><span className="text-amber-300">Roll it up for every unit.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
              Multi-Unit Builder is a mode inside the Old Guys Cabinetry Designer for apartment complexes, hotels and bathroom builders.
              Design each distinct plan once, assign its unit count, choose the project finish and get one build order. Bathroom plans open the existing Bathroom Designer.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <>
                  <Button size="lg" className="bg-amber-400 text-[#142033] hover:bg-amber-300" onClick={() => openCreate()}>
                    <Plus className="mr-2 h-4 w-4" /> New project
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-white/20 bg-white/[0.055] text-white hover:bg-white/10 hover:text-white"
                    onClick={() => openCreate("bathroom_builder")}
                  >
                    <Bath className="mr-2 h-4 w-4" /> Bathroom builder
                  </Button>
                </>
              ) : loading ? (
                <Skeleton className="h-11 w-48 bg-white/10" />
              ) : (
                <Button asChild size="lg" className="bg-amber-400 text-[#142033] hover:bg-amber-300">
                  <a href={getSiteSignInUrl("/multi-unit-builder")}>
                    <UserRound className="mr-2 h-4 w-4" /> Sign in to start
                  </a>
                </Button>
              )}
              <div className="flex items-center gap-2 text-sm text-slate-300">
                <ShieldCheck className="h-4 w-4 text-amber-300" /> Builder view: materials and finishes, no prices
              </div>
            </div>
          </div>

          <div className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((item) => (
              <div key={item.step} className="rounded-2xl border border-white/10 bg-white/[0.055] p-5 backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-300/15 text-amber-300">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs text-slate-500">{item.step}</span>
                </div>
                <h2 className="mt-4 font-semibold text-white">{item.title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">Your projects</p>
            <h2 className="mt-1 font-serif text-3xl text-stone-900">Multi-unit pipeline</h2>
          </div>
          {isAuthenticated && (
            <Button variant="outline" onClick={() => openCreate()}>
              <Plus className="mr-2 h-4 w-4" /> New project
            </Button>
          )}
        </div>

        {!isAuthenticated && !loading ? (
          <Card className="mt-8 border-stone-200 bg-white">
            <CardContent className="flex flex-col items-start gap-4 p-8 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-lg font-semibold text-stone-900">Sign in to see your projects</h3>
                <p className="mt-1 max-w-xl text-sm text-stone-600">
                  Your projects, floor plans, finish choices and samples stay with your Old Guys Cabinetry account.
                </p>
              </div>
              <Button asChild>
                <a href={getSiteSignInUrl("/multi-unit-builder")}>Sign in</a>
              </Button>
            </CardContent>
          </Card>
        ) : projects.isLoading ? (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <Skeleton className="h-44 rounded-2xl" />
            <Skeleton className="h-44 rounded-2xl" />
          </div>
        ) : projects.isError ? (
          <Card className="mt-8 border-red-200 bg-red-50">
            <CardContent className="p-6 text-sm text-red-800">
              Could not load your projects. {projects.error?.message ?? "Please try again."}
            </CardContent>
          </Card>
        ) : (projects.data ?? []).length === 0 ? (
          <Card className="mt-8 border-dashed border-stone-300 bg-white">
            <CardContent className="flex flex-col items-center px-6 py-14 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-stone-600">
                <Building2 className="h-7 w-7" />
              </div>
              <h3 className="mt-5 text-xl font-semibold text-stone-900">No multi-unit project yet</h3>
              <p className="mt-2 max-w-lg text-sm leading-6 text-stone-600">
                Start with the project name and total unit count. Then add each distinct floor plan and design it in the
                normal Designer.
              </p>
              {isAuthenticated && (
                <Button className="mt-5" onClick={() => openCreate()}>
                  <Plus className="mr-2 h-4 w-4" /> Create your first project
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {(projects.data as Array<{
              id: number; name: string; location: string | null; projectType: string;
              totalUnitCount: number; status: MultiUnitProjectStatus; planCount: number;
              designedPlanCount: number; designedUnits: number; updatedAt: string;
            }>).map((project) => (
              <Link key={project.id} href={`/multi-unit-builder/${project.id}`}>
                <Card className="group h-full cursor-pointer border-stone-200 bg-white transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-lg">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <CardTitle className="truncate font-serif text-2xl text-stone-900">{project.name}</CardTitle>
                        <CardDescription className="mt-1 flex items-center gap-1.5 text-stone-500">
                          <span>{projectTypeLabel(project.projectType)}</span>
                          {project.location ? <><span>·</span><span>{project.location}</span></> : null}
                        </CardDescription>
                      </div>
                      <Badge variant="outline" className={statusBadgeClass(project.status)}>
                        {MULTI_UNIT_STATUS_LABELS[project.status]}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-stone-500">Project units</p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums text-stone-900">{project.totalUnitCount.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-stone-500">Floor plans</p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums text-stone-900">{project.planCount}</p>
                        <p className="text-[11px] text-stone-500">{project.designedPlanCount} designed</p>
                      </div>
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-stone-500">Units assigned</p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums text-stone-900">{project.designedUnits.toLocaleString()}</p>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs text-stone-500">
                      <span>Updated {formatShortDate(project.updatedAt)}</span>
                      <span className="font-medium text-amber-700 transition-transform group-hover:translate-x-1">
                        Open project <ArrowRight className="inline h-3.5 w-3.5" />
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}

        <div className="mt-12 grid gap-4 rounded-2xl border border-stone-200 bg-white p-6 md:grid-cols-3">
          <div className="flex gap-3">
            <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h3 className="font-semibold text-stone-900">Container-sized estimates</h3>
              <p className="mt-1 text-sm leading-6 text-stone-600">
                About 700 flat-packed RTA cabinets per container is a working estimate. Factories and shippers confirm the real count.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Palette className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h3 className="font-semibold text-stone-900">One standard, every factory</h3>
              <p className="mt-1 text-sm leading-6 text-stone-600">
                Paint is chosen by Sherwin-Williams color, stain by Minwax. Each factory's finish name is mapped beside it.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h3 className="font-semibold text-stone-900">Separate quote lanes</h3>
              <p className="mt-1 text-sm leading-6 text-stone-600">
                Quartz countertops, hardware and Pelican items (backsplash, sinks, faucets, flooring) quote separately from the cabinet factories.
              </p>
            </div>
          </div>
        </div>

        {isAuthenticated && user?.role === "admin" && (
          <div className="mt-6 flex justify-end">
            <Button asChild variant="outline">
              <Link href="/multi-unit-builder/admin">
                <DoorOpen className="mr-2 h-4 w-4" /> Partner and commission settings
              </Link>
            </Button>
          </div>
        )}
      </main>

      <Dialog open={createOpen} onOpenChange={(open) => { if (!open) closeCreate(); else setCreateOpen(true); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              {projectType === "bathroom_builder" ? "New bathroom builder project" : "New multi-unit project"}
            </DialogTitle>
            <DialogDescription>
              {projectType === "bathroom_builder"
                ? "Name the project and enter the total units it contains. Each plan starts with Bathroom and Vanity rooms that open the existing Bathroom Designer."
                : "Name the project and enter the total units it contains. You will add floor plans next."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="mu-name">Project name</Label>
              <Input id="mu-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Oak Ridge Apartments" autoFocus />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="mu-location">Location</Label>
              <Input id="mu-location" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="City, state" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="mu-units">Total units</Label>
                <Input id="mu-units" type="number" min={1} value={totalUnitCount} onChange={(event) => setTotalUnitCount(event.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label>Project type</Label>
                <Select value={projectType} onValueChange={setProjectType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PROJECT_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {projectType === "bathroom_builder" && (
              <p className="rounded-lg bg-sky-50 px-3 py-2 text-xs leading-5 text-sky-950">
                Starts with {defaultRoomNames} rooms. They open the existing Bathroom Designer; other room types can still be added later.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeCreate}>Cancel</Button>
            <Button onClick={submitCreate} disabled={createProject.isPending}>
              {createProject.isPending ? "Creating…" : "Create project"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
