import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ContractorPricingCard } from "@/components/affiliate/ContractorPricingCard";
import {
  affiliateSubmitterLabel,
  affiliateSubmitterOptions,
  contractorAccessListInput,
  contractorAccessSourceLabel,
  contractorPagePath,
  contractorRequestStatusLabel,
  listRowContractorEmail,
  listRowContractorName,
  listRowSubmitter,
} from "@/lib/contractorAccessForm";
import { useContractorAccessProcedures } from "@/lib/contractorAccessProcedures";
import { useAdminCopy } from "@/hooks/useAdminCopy";


export default function ContractorAccessAdmin() {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const api = useContractorAccessProcedures();
  const [affiliateUserId, setAffiliateUserId] = useState<number | null>(null);
  const directory = api.contractorAccess.list.useQuery(undefined, { retry: false });
  const list = api.contractorAccess.list.useQuery(contractorAccessListInput(affiliateUserId), { retry: false });
  const review = trpc.contractorAccess.review.useMutation({
    onSuccess: () => {
      toast.success(tx("Request updated"));
      void utils.contractorAccess.list.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });
  const rows = list.data ?? [];
  const submitters = useMemo(() => affiliateSubmitterOptions(directory.data ?? []), [directory.data]);
  const selectedSubmitter = submitters.find((option) => option.userId === affiliateUserId) ?? null;

  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold">{tx("Contractor access")}</h2>
        <p className="text-sm text-muted-foreground">{tx("Approve a request to grant the contractor role. Reject leaves the account as a customer. Affiliate and admin roles are not changed. Any admin can open a contractor's page and set that affiliate's markup.")}</p>
      </div>
      <Label className="text-sm block max-w-md">
        {tx("Affiliate")}
        <select
          aria-label={tx("Filter by affiliate")}
          className="mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
          value={affiliateUserId == null ? "" : String(affiliateUserId)}
          onChange={(event) => {
            const value = event.target.value;
            setAffiliateUserId(value ? Number(value) : null);
          }}
        >
          <option value="">{tx("All pending requests")}</option>
          {submitters.map((option) => (
            <option key={option.userId} value={String(option.userId)}>{affiliateSubmitterLabel(option)}</option>
          ))}
        </select>
      </Label>
      {selectedSubmitter ? (
        <p className="text-sm text-muted-foreground">
          {tx("Showing every request from")} {affiliateSubmitterLabel(selectedSubmitter)}{tx(". This is the same set they see under My contractor requests. Follow up if this affiliate is not responding.")}
        </p>
      ) : null}
      {list.isLoading ? <p className="text-sm text-muted-foreground">{tx("Loading requests…")}</p> : null}
      {list.error ? <p className="text-sm text-destructive">{list.error.message}</p> : null}
      {directory.error && !list.error ? <p className="text-sm text-destructive">{directory.error.message}</p> : null}
      {!list.isLoading && rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-sm text-muted-foreground">
          {affiliateUserId == null ? tx("No pending contractor requests.") : tx("This affiliate has no contractor requests.")}
        </p>
      ) : null}
      <div className="space-y-3">
        {affiliateSubmitterOptions(rows).map((option) => (
          <ContractorPricingCard
            key={option.userId}
            affiliateUserId={option.userId}
            idPrefix={`affiliate-${option.userId}`}
            heading={`Contractor pricing for ${affiliateSubmitterLabel(option)}`}
          />
        ))}
        {rows.map((row) => (
          <article key={row.id} className="rounded-xl border border-border p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{row.businessName}</h3>
              <Badge variant="outline">{contractorRequestStatusLabel(row.status)}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{row.name || tx("Customer")} · {row.email || tx("No email")} · {row.phone}</p>
            <p className="text-sm">{tx("Source:")} {contractorAccessSourceLabel(row.source)}</p>
            <p className="text-sm">{tx("Affiliate:")} {row.source === "affiliate" ? listRowSubmitter(row) : tx("None")}</p>
            <p className="text-sm">{tx("Submitted by:")} {listRowSubmitter(row)}</p>
            <p className="text-sm">{tx("Contractor:")} {listRowContractorName(row)} · {listRowContractorEmail(row)}</p>
            {row.licenseNumber ? <p className="text-sm">{tx("License")} {row.licenseNumber}</p> : null}
            <div className="flex flex-wrap gap-2">
              {row.userId != null ? (
                <Button asChild size="sm" variant="outline">
                  <a href={contractorPagePath(row.userId)}>{tx("View contractor")}</a>
                </Button>
              ) : (
                <p className="text-sm text-muted-foreground">{tx("No contractor account yet")}</p>
              )}
              {row.status === "pending" ? (
                <>
                  <Button size="sm" disabled={review.isPending} onClick={() => review.mutate({ id: row.id, decision: "approved" })}>{tx("Approve")}</Button>
                  <Button size="sm" variant="outline" disabled={review.isPending} onClick={() => review.mutate({ id: row.id, decision: "rejected" })}>{tx("Reject")}</Button>
                </>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
