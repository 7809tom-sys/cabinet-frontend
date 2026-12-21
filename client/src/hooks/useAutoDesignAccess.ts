import { useAuth } from "@/_core/hooks/useAuth";
import { autoDesignSubscriptionGateEnabled } from "@/lib/autoDesignAccessFlag";
import { useAutoDesignAccessProcedures } from "@/lib/autoDesignAccessProcedures";
import { decideAutoDesignRun, type AutoDesignRunDecision } from "@shared/autoDesignAccess";

/** Gate for the Auto Design Build action. With the flag off (default) no request is made. */
export function useAutoDesignAccess() {
  const gateEnabled = autoDesignSubscriptionGateEnabled();
  const { user } = useAuth();
  const api = useAutoDesignAccessProcedures();
  const statusQuery = api.status.useQuery(undefined, { enabled: gateEnabled && Boolean(user), retry: false });
  const decision: AutoDesignRunDecision = decideAutoDesignRun(gateEnabled, Boolean(user), statusQuery.data);

  return { gateEnabled, decision, refetch: statusQuery.refetch };
}
