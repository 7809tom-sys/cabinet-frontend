import { useMemo, useState } from "react";
import { Mail, Phone, User, Search, Users } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  EMPTY_LEAD_VALUE,
  designLeadCampaign,
  designLeadDevice,
  designLeadLandingPage,
  designLeadLocation,
  designLeadMatchesSearch,
  designLeadReferrer,
  formatLeadActivity,
  leadText,
  type DesignLeadRow,
} from "@/lib/designLeadDetails";

// This checkout has no AppRouter, so the generated client cannot type design.listLeads.
// Cast until AppRouter includes it. Extra attribution fields stay optional.
function useDesignLeadsQuery() {
  return (trpc as unknown as {
    design: {
      listLeads: {
        useQuery: () => { data?: DesignLeadRow[] | null; isLoading: boolean };
      };
    };
  }).design.listLeads.useQuery();
}

function MissingValue() {
  return <span className="text-muted-foreground">{EMPTY_LEAD_VALUE}</span>;
}

function LeadValue({ value, className }: { value: string; className?: string }) {
  if (!value) return <MissingValue />;
  return <span className={className}>{value}</span>;
}

function AccountBadge({ userId }: { userId: number | null | undefined }) {
  return userId ? <Badge variant="outline">Member</Badge> : <Badge variant="secondary">Guest</Badge>;
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm">
        <LeadValue value={value} />
      </dd>
    </div>
  );
}

// Admin view of contacts captured by the designer launch gate. These are people
// who started a design — they may or may not have saved a design or requested a
// quote, so this is the top-of-funnel follow-up list for reps.
export default function DesignLeadsAdmin() {
  const { data: leads, isLoading } = useDesignLeadsQuery();
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const rows = Array.isArray(leads) ? leads : [];
    return rows.filter((lead) => designLeadMatchesSearch(lead, q));
  }, [leads, q]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Users className="h-5 w-5 text-muted-foreground" />
            Design Leads
          </h2>
          <p className="text-sm text-muted-foreground">
            Contacts captured when visitors launch the kitchen designer. Email is
            required; name and phone are collected when provided.
          </p>
        </div>
        <div className="flex w-full items-center gap-3 sm:w-auto">
          <Badge variant="secondary">{(Array.isArray(leads) ? leads : []).length} total</Badge>
          <div className="relative min-w-0 flex-1 sm:flex-none">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search name, email, phone, location, source"
              className="pl-8 w-full sm:w-72"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground border rounded-lg">
          <Users className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p>{q ? "No leads match your search." : "No design leads captured yet."}</p>
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden" data-testid="design-leads-cards">
            {filtered.map((lead, index) => {
              const email = leadText(lead.email);
              const phone = leadText(lead.phone);
              return (
                <article
                  key={lead.id ?? `${email}-${index}`}
                  className="rounded-lg border p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium break-words">
                        <LeadValue value={leadText(lead.name)} />
                      </p>
                      {email ? (
                        <a className="text-primary hover:underline break-all text-sm" href={`mailto:${email}`}>
                          {email}
                        </a>
                      ) : (
                        <MissingValue />
                      )}
                    </div>
                    <AccountBadge userId={lead.userId} />
                  </div>
                  {phone ? (
                    <a className="hover:underline text-sm" href={`tel:${phone}`}>{phone}</a>
                  ) : (
                    <p className="text-sm"><MissingValue /></p>
                  )}
                  <dl className="grid grid-cols-2 gap-3">
                    <DetailItem label="Room" value={leadText(lead.roomType)} />
                    <DetailItem label="Launches" value={lead.launchCount == null ? "" : String(lead.launchCount)} />
                    <DetailItem
                      label="Last activity"
                      value={formatLeadActivity(lead.lastLaunchAt) === EMPTY_LEAD_VALUE ? "" : formatLeadActivity(lead.lastLaunchAt)}
                    />
                    <DetailItem label="Location" value={designLeadLocation(lead)} />
                    <DetailItem label="Device" value={designLeadDevice(lead)} />
                    <DetailItem label="Source" value={designLeadReferrer(lead)} />
                    <div className="col-span-2">
                      <DetailItem label="Landing page" value={designLeadLandingPage(lead)} />
                    </div>
                    <div className="col-span-2">
                      <DetailItem label="Campaign" value={designLeadCampaign(lead)} />
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>

          <div className="hidden border rounded-lg overflow-x-auto md:block" data-testid="design-leads-table">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead><User className="inline h-3.5 w-3.5 mr-1" />Name</TableHead>
                  <TableHead><Mail className="inline h-3.5 w-3.5 mr-1" />Email</TableHead>
                  <TableHead><Phone className="inline h-3.5 w-3.5 mr-1" />Phone</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead className="text-center">Launches</TableHead>
                  <TableHead>Last activity</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Device</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Landing page</TableHead>
                  <TableHead>Campaign</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((lead, index) => {
                  const email = leadText(lead.email);
                  const phone = leadText(lead.phone);
                  const room = leadText(lead.roomType);
                  return (
                    <TableRow key={lead.id ?? `${email}-${index}`}>
                      <TableCell className="font-medium">
                        <LeadValue value={leadText(lead.name)} />
                      </TableCell>
                      <TableCell>
                        {email ? (
                          <a className="text-primary hover:underline" href={`mailto:${email}`}>{email}</a>
                        ) : (
                          <MissingValue />
                        )}
                      </TableCell>
                      <TableCell>
                        {phone ? (
                          <a className="hover:underline" href={`tel:${phone}`}>{phone}</a>
                        ) : (
                          <MissingValue />
                        )}
                      </TableCell>
                      <TableCell className="capitalize">
                        {room || <MissingValue />}
                      </TableCell>
                      <TableCell className="text-center">
                        {lead.launchCount == null ? <MissingValue /> : lead.launchCount}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                        {formatLeadActivity(lead.lastLaunchAt)}
                      </TableCell>
                      <TableCell>
                        <AccountBadge userId={lead.userId} />
                      </TableCell>
                      <TableCell className="max-w-[12rem] break-words">
                        <LeadValue value={designLeadLocation(lead)} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <LeadValue value={designLeadDevice(lead)} />
                      </TableCell>
                      <TableCell className="max-w-[12rem] break-all">
                        <LeadValue value={designLeadReferrer(lead)} />
                      </TableCell>
                      <TableCell className="max-w-[14rem] break-all">
                        <LeadValue value={designLeadLandingPage(lead)} />
                      </TableCell>
                      <TableCell className="max-w-[12rem] break-words">
                        <LeadValue value={designLeadCampaign(lead)} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
