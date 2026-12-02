-- REVIEW ONLY / DO NOT RUN FROM CI.
-- Restore DL Cabinetry "Shaker · Driftwood" (door_styles.id = 600008, styleCode DL-DW)
-- after the 2026-12-01 11:26:41 PM CT (2026-12-02T05:26:41.000Z) admin edit.
--
-- Tom approved writing this SQL on 2026-12-02 2:18 AM CT ("That door only")
-- so he can run it himself in TiDB. This file was not executed.
--
-- Schema (verified against cabinet-backend drizzle/schema.ts and
-- server/lib/doorColorSourceColumns.ts at cd030c1):
--   All of the columns below live on the door_styles table.
--   doorColorSource / doorColorSourceValue / doorColorSourceUpdatedAt were added
--   by docs/sql/0280_door_color_source.tidb.sql and are read through
--   doorColorSourceColumns.ts (the Drizzle doorStyles object does not declare
--   them, but they are physically on door_styles, not a separate table).
--   If a column is missing in your TiDB, STOP and do not run a partial update.
--
-- Snapshot used: /workspace/dl-3d-inv/dl-styles.json (mtime 2026-12-01
-- 11:09:11 PM CT), captured before the 11:26:41 PM CT write.
--
-- What this restores:
--   * renderHex back to the approved #756c63 (Tom's request).
--     The 11:09 PM snapshot had renderHex NULL. The pre-#209 Designer grain
--     tint was #78726d. Setting renderHex here does not retint the 3D grain by
--     itself; clearing doorColorSource* is what takes the face off the Wix
--     photo / wizard-paint path and back to native DL grain
--     (/textures/dlc-fr26/grain/driftwood.png). The 3D crop's solidColor may
--     still be the catalog #78726d until a later color pass. If you would
--     rather match the 11:09 snapshot exactly, use renderHex = NULL instead.
--   * finishSheen back to satin (the edit wrote matte).
--   * woodSpecies, railWidth, stileWidth, profileDescription and
--     sourceSpecification cleared (removes Birch, stored 2.75 rails, the AI
--     profile text, and the WalzCraft S899 citation).
--   * doorColorSource* cleared so the hex {#b0a8a0} selection is gone.
--
-- What this does NOT change:
--   * doorSampleImageUrl / thumbnailImageUrl — the Wix sample URL was already
--     on the 11:09 PM record (doorSampleVerified = 1). The photo path was
--     driven by the hex color source, not by replacing that URL.
--   * markup, pricing, or any other door_styles row.
--   * approvedVersionId (already NULL).
--
-- FLAG — drawerFrontType:
--   The 11:09 PM snapshot had drawerFrontType = 'slab'.
--   PR #629 (cabinet-frontend) intends five-piece-flat drawer fronts
--   (2 in top/bottom rails, 2.75 in stiles) for regular shakers.
--   The 11:26 PM edit set five-piece-flat, which is what made #629 visible
--   on Driftwood drawers, including faces under 7 in.
--   The statement below KEEPS five-piece-flat to honor #629. To restore the
--   11:09 snapshot instead, swap the commented alternative in.
--
-- Guard: only updates this row if it still looks like the 11:26:41 PM CT
-- write (id/code/distributor plus the known updatedAt and/or #b0a8a0 hex).
-- If someone has edited 600008 again since then, this no-ops; inspect first.

START TRANSACTION;

SELECT
  id,
  styleCode,
  distributorId,
  renderHex,
  woodSpecies,
  railWidth,
  stileWidth,
  drawerFrontType,
  finishSheen,
  LEFT(profileDescription, 80) AS profileDescriptionPrefix,
  sourceSpecification,
  doorColorSource,
  doorColorSourceValue,
  doorColorSourceUpdatedAt
FROM door_styles
WHERE id = 600008;

UPDATE door_styles
SET
  renderHex = '#756c63',
  woodSpecies = NULL,
  railWidth = NULL,
  stileWidth = NULL,
  -- FLAG: keep five-piece-flat per PR #629. Snapshot alternative:
  -- drawerFrontType = 'slab',
  drawerFrontType = 'five-piece-flat',
  finishSheen = 'satin',
  profileDescription = NULL,
  sourceSpecification = NULL,
  doorColorSource = NULL,
  doorColorSourceValue = NULL,
  doorColorSourceUpdatedAt = NULL
WHERE id = 600008
  AND styleCode = 'DL-DW'
  AND distributorId = 450001
  AND (
    doorColorSourceUpdatedAt = '2026-12-02 05:26:41'
    OR renderHex = '#b0a8a0'
    OR doorColorSource = 'hex'
  );

SELECT
  id,
  styleCode,
  renderHex,
  woodSpecies,
  railWidth,
  stileWidth,
  drawerFrontType,
  finishSheen,
  profileDescription,
  sourceSpecification,
  doorColorSource,
  doorColorSourceValue,
  doorColorSourceUpdatedAt,
  ROW_COUNT() AS rowsUpdated
FROM door_styles
WHERE id = 600008;

-- COMMIT;   -- run the SELECTs, then COMMIT yourself if the before/after looks right.
-- ROLLBACK;
