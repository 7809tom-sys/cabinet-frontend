import type { ReactNode } from "react";
import { Link } from "wouter";
import { Building2, ShieldCheck } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { getSiteSignInUrl } from "@/const";
import {
  MULTI_UNIT_BUILDER_ADMIN_ONLY,
  canUseMultiUnitBuilder,
} from "@shared/multiUnitBuilder";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Multi-Unit Builder is being trialled with the Old Guys Cabinetry admin role only.
 * The shared MULTI_UNIT_BUILDER_ADMIN_ONLY switch controls this gate, the nav
 * links, the Designer button and the API check together.
 */
export function MultiUnitAccessGate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center bg-stone-50 px-4">
        <p className="text-sm text-stone-500">Checking Multi-Unit Builder access…</p>
      </div>
    );
  }
  if (!user) {
    if (!MULTI_UNIT_BUILDER_ADMIN_ONLY) return <>{children}</>;
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-stone-50 px-4 py-12">
        <Card className="w-full max-w-md border-stone-200 bg-white">
          <CardContent className="flex flex-col items-center p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#142033] text-amber-300">
              <Building2 className="h-7 w-7" />
            </div>
            <h1 className="mt-4 font-serif text-2xl text-stone-900">Multi-Unit Builder</h1>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              This mode is currently open to Old Guys Cabinetry admin accounts only. Sign in with an admin account to continue.
            </p>
            <Button asChild className="mt-5">
              <a href={getSiteSignInUrl(typeof window !== "undefined" ? window.location.pathname + window.location.search : "/multi-unit-builder")}>
                Sign in
              </a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }
  if (!canUseMultiUnitBuilder(user.role)) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-stone-50 px-4 py-12">
        <Card className="w-full max-w-md border-stone-200 bg-white">
          <CardContent className="flex flex-col items-center p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h1 className="mt-4 font-serif text-2xl text-stone-900">Admin-only preview</h1>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              Multi-Unit Builder is being tested with the Old Guys Cabinetry admin role. Builder accounts will be enabled when the rollout flag is turned off.
            </p>
            <Button asChild variant="outline" className="mt-5">
              <Link href="/">Back to the site</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }
  return <>{children}</>;
}
