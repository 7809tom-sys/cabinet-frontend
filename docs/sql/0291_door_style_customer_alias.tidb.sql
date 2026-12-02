-- NOT APPLIED. Proposed data backfill for review only. Nothing in cabinet-frontend runs this.
-- TiDB SQL editor version. Numbered 0291. One statement per line. Every table is cabinet_dealz.<table>.
-- Do not run this from the application. Tom pastes it by hand.
--
-- Sets door_styles.aliasName only. aliasName is the customer-facing name in the
-- Edit Door Style dialog (Alias Name). It falls back to ourName when blank.
-- styleCode, ourName, images, geometry, prices, and markup are not written.
--
-- A row Tom already gave an alias is skipped: every UPDATE requires a blank alias.
-- Re-running is safe. The second run matches zero rows.
--
-- Fills, all on DL Cabinetry (distributorId 450001), and only when ourName still
-- matches the catalog snapshot:
--   DL-SSA Slim Shaker Alabaster -> Alabaster Slim Shaker
--   DL-SSE Slim Shaker Ebony      -> Ebony Slim Shaker
--   DL-PW  Pearl White             -> Pearl White Raised Panel
--   DL-DC  Dark Caramel            -> Dark Caramel Raised Panel
--   DL-EWO European White Oak      -> European White Oak Traditional Panel
--   DL-GW  Glacier White           -> Glacier White Raised Panel
--     (DL design catalog p.25, "The Perfect Transitional Raised Panel". doorStyle stays as it is.)
--
-- Left blank on purpose, so the customer keeps the current name:
--   DL-WS White Shaker, DL-VS Versa Shaker (already color + style, or no separate color)
--   DL-DW Driftwood, DL-DG Dove Grey, DL-CG Cyber Grey (door style type is not in the data)
--   DL-CM Champagne Mist, DL-MC Midnight Cove, DL-LUXE-TBD (no style type established)
-- Every other distributor already has an alias. Those rows are not in the UPDATEs.

USE cabinet_dealz;

-- 1  PREVIEW (read only): every door style that still has no alias.
SELECT door_styles.id, door_styles.distributorId, distributors.code AS distributorCode, distributors.name AS distributorName, door_styles.styleCode, door_styles.ourName, door_styles.aliasName, door_styles.doorStyle, door_styles.color FROM cabinet_dealz.door_styles INNER JOIN cabinet_dealz.distributors ON distributors.id = door_styles.distributorId WHERE door_styles.aliasName IS NULL OR TRIM(door_styles.aliasName) = '' ORDER BY door_styles.distributorId, door_styles.styleCode;

-- 2  FILL blank DL aliases. Each statement changes aliasName on one style code.
UPDATE cabinet_dealz.door_styles SET aliasName = 'Alabaster Slim Shaker' WHERE distributorId = 450001 AND styleCode = 'DL-SSA' AND ourName = 'Slim Shaker Alabaster' AND (aliasName IS NULL OR TRIM(aliasName) = '');
UPDATE cabinet_dealz.door_styles SET aliasName = 'Ebony Slim Shaker' WHERE distributorId = 450001 AND styleCode = 'DL-SSE' AND ourName = 'Slim Shaker Ebony' AND (aliasName IS NULL OR TRIM(aliasName) = '');
UPDATE cabinet_dealz.door_styles SET aliasName = 'Pearl White Raised Panel' WHERE distributorId = 450001 AND styleCode = 'DL-PW' AND ourName = 'Pearl White' AND (aliasName IS NULL OR TRIM(aliasName) = '');
UPDATE cabinet_dealz.door_styles SET aliasName = 'Dark Caramel Raised Panel' WHERE distributorId = 450001 AND styleCode = 'DL-DC' AND ourName = 'Dark Caramel' AND (aliasName IS NULL OR TRIM(aliasName) = '');
UPDATE cabinet_dealz.door_styles SET aliasName = 'European White Oak Traditional Panel' WHERE distributorId = 450001 AND styleCode = 'DL-EWO' AND ourName = 'European White Oak' AND (aliasName IS NULL OR TRIM(aliasName) = '');
UPDATE cabinet_dealz.door_styles SET aliasName = 'Glacier White Raised Panel' WHERE distributorId = 450001 AND styleCode = 'DL-GW' AND ourName = 'Glacier White' AND (aliasName IS NULL OR TRIM(aliasName) = '');

-- 3  CHECK (read only): the six DL rows, alias filled, style code and internal name unchanged.
SELECT id, distributorId, styleCode, ourName, aliasName, doorStyle FROM cabinet_dealz.door_styles WHERE distributorId = 450001 AND styleCode IN ('DL-SSA', 'DL-SSE', 'DL-PW', 'DL-DC', 'DL-EWO', 'DL-GW') ORDER BY styleCode;

-- 4  CHECK (read only): blank aliases that this file intentionally did not fill.
SELECT id, distributorId, styleCode, ourName, aliasName, doorStyle FROM cabinet_dealz.door_styles WHERE (aliasName IS NULL OR TRIM(aliasName) = '') ORDER BY distributorId, styleCode;
