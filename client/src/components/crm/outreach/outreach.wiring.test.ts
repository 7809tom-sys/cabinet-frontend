import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const board = readFileSync(new URL("../CrmBoard.tsx", import.meta.url), "utf8");
const importDialog = readFileSync(new URL("./CustomerListImportAdminDialog.tsx", import.meta.url), "utf8");
const panel = readFileSync(new URL("./OutreachPanel.tsx", import.meta.url), "utf8");

describe("admin CRM import + outreach wiring", () => {
  it("shows the admin import and the Outreach view only in the admin master CRM", () => {
    expect(board).toContain("{isMasterView && <CustomerListImportAdminDialog />}");
    expect(board).toContain('isMasterView ? (["board", "table", "email", "outreach", "distributors", "cabinetShops", "fabricators", "contractors"] as const) : (["board", "table", "email"] as const)');
    expect(board).toContain('crmView === "outreach" && isMasterView ? (');
    expect(board).toContain("<SequenceSettingsCard />");
    expect(board.indexOf("<SequenceSettingsCard />")).toBeLessThan(board.indexOf("<CartRemindersPanel />"));
    expect(board.indexOf("<CartRemindersPanel />")).toBeLessThan(board.indexOf("<OutreachPanel />"));
    // The Outreach pill (with its explainer) still switches to the Outreach view.
    expect(board).toContain("<OutreachViewButton key={view} active={crmView === view} onSelect={() => setCrmView(view)} />");
  });

  it("adds a master-only Distributors view that narrows the stage board to distributor prospects", () => {
    expect(board).toContain('const distributorsViewOpen = crmView === "distributors" && (data as any)?.isMasterView === true;');
    // Each prospect view narrows the same board; the last one listed wins when a
    // view is open, and the plain board is the fallback.
    expect(board).toContain("const viewDeals = distributorsViewOpen");
    expect(board).toContain("? distributorDeals");
    expect(board).toContain(": cabinetShopsViewOpen");
    expect(board).toContain("? cabinetShopStateDeals");
    expect(board).toContain(": fabricatorsViewOpen");
    expect(board).toContain("? fabricatorStateDeals");
    expect(board).toContain(": contractorsViewOpen");
    expect(board).toContain("? contractorStateDeals");
    expect(board).toContain(": mondayDeals;");
    expect(board).toContain('tx("Distributors ({0})", { "0": distributorDeals.length })');
    expect(board).toContain('tx("Contractors ({0})", { "0": contractorDeals.length })');
  });

  it("relabels the New column as Distributor only while the Distributors view is open", () => {
    expect(board).toContain('DISTRIBUTORS_VIEW_STAGE_LABELS: Partial<Record<CrmStage, string>> = { new: "Distributor" }');
    expect(board).toContain("distributorsViewOpen\n    ? DISTRIBUTORS_VIEW_STAGE_LABELS\n    : cabinetShopsViewOpen\n      ? CABINET_SHOPS_VIEW_STAGE_LABELS\n      : fabricatorsViewOpen\n        ? FABRICATORS_VIEW_STAGE_LABELS\n        : contractorsViewOpen ? CONTRACTORS_VIEW_STAGE_LABELS : undefined");
    expect(board).toContain("stageLabels={stageLabelOverrides}");
    expect(board).toContain("stageLabelOverrides?.[stage] ?? CRM_STAGE_LABELS[stage][lang]");
  });

  it("adds a master-only Cabinet Shops view with a state filter and its own New column label", () => {
    expect(board).toContain('const cabinetShopsViewOpen = crmView === "cabinetShops" && (data as any)?.isMasterView === true;');
    expect(board).toContain('tx("Cabinet Shops ({0})", { "0": cabinetShopDeals.length })');
    expect(board).toContain('CABINET_SHOPS_VIEW_STAGE_LABELS: Partial<Record<CrmStage, string>> = { new: "Cabinet shop" }');
    expect(board).toContain('aria-label={tx("Filter cabinet shops by state")}');
    expect(board).toContain("{isMasterView && <CabinetShopUploadDialog />}");
  });

  it("adds a master-only Contractors view for home and multifamily builders", () => {
    expect(board).toContain('const contractorDeals = useMemo(() => filterContractorProspects(mondayDeals), [mondayDeals]);');
    expect(board).toContain('const contractorsViewOpen = crmView === "contractors" && (data as any)?.isMasterView === true;');
    expect(board).toContain('CONTRACTORS_VIEW_STAGE_LABELS: Partial<Record<CrmStage, string>> = { new: "Contractor" }');
    expect(board).toContain('aria-label={tx("Filter contractors by state")}');
    expect(board).toContain('tx("Contractors ({0})", { "0": contractorDeals.length })');
  });

  it("opens Cabinet Shops on one remembered state with a follow-up list (inline status and due date)", () => {
    expect(board).toContain("const cabinetShopState = resolveCabinetShopState(cabinetShopPrefs.state, cabinetShopStates);");
    expect(board).toContain("window.localStorage.setItem(CABINET_SHOP_VIEW_PREFS_KEY, JSON.stringify(next))");
    expect(board).toContain('const cabinetShopListOpen = cabinetShopsViewOpen && cabinetShopPrefs.layout === "list";');
    expect(board).toContain('crmView === "table" || cabinetShopListOpen ? (');
    expect(board).toContain('aria-label={tx("Cabinet shops layout")}');
    expect(board).toContain('"Follow-up list"');
  });

  it("keeps the existing affiliate customer-list import untouched", () => {
    expect(board).toContain("<CustomerListImportDialog lang={lang} affiliateId={affiliateId} />");
    expect(board).toContain("trpc.crm.importCustomerList.useMutation");
  });

  it("imports in batches and reports imported / duplicates / skipped", () => {
    expect(importDialog).toContain("chunkRows(plan.valid)");
    expect(importDialog).toContain("trpc.crmOutreach.importBatch.useMutation");
    expect(importDialog).toMatch(/imported ·/);
    expect(importDialog).toMatch(/duplicates \(/);
    expect(importDialog).toMatch(/skipped \(no valid email\)/);
  });

  it("schedules Email 1 from an enrolled contact without a send button", () => {
    expect(panel).toContain("<ContactSequenceSchedule");
    expect(panel).toContain("dealId={schedule.dealId}");
    expect(panel).toContain("Choose Email dates on a contact");
  });

  it("never names a supplier in the admin outreach copy", () => {
    for (const source of [importDialog, panel]) {
      expect(source).not.toMatch(/US Cabinet Depot|USCD|Pelican/i);
    }
  });
});
