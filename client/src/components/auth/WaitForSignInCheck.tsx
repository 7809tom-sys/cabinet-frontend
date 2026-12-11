import type { ReactNode } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Spinner } from "@/components/ui/spinner";

/**
 * Holds a page on a spinner until the server has answered "who is signed in"
 * (auth.me), then renders it.
 *
 * Without this, a page that asks guests for their email shows that form to a
 * signed-in person for the second or so before auth.me answers, which reads as
 * "sign in again". `useAuth().loading` is false once auth.me has answered OR
 * failed, so a failed check shows the page (and a guest its form), never an
 * endless spinner. It changes no role or access check; it only waits.
 */
export function WaitForSignInCheck({ children }: { children: ReactNode }) {
  const { loading } = useAuth();
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]" data-testid="waiting-for-sign-in-check">
        <Spinner className="h-8 w-8 text-primary" />
      </div>
    );
  }
  return <>{children}</>;
}
