-- TiDB SQL editor version. Numbered 0319. Run after 0318.
-- One statement per line. Every table is cabinet_dealz.<table>.
-- Do not run this from an application. Tom pastes it in the TiDB editor.
-- This file was NOT executed against production.
--
-- O339624 (id 9360188, "Oven Pantry - 33"W X 96"H X 24"D ... Two Door, One Large Open
-- Shelf, Three Bottom Drawers") is stored as 0 doors and 0 drawers.
--   numberOfDoors   -> 2. Every oven cabinet has two doors on top.
--   numberOfDrawers -> 3. Matches the row's own description and the single-oven default.
--   The live table has no ovenType column. The cabinet is universal: the customer picks
--   single or double in the designer (saved with the design, not in this table), and the
--   designer then draws 3 drawers (single) or 1 drawer (double) no matter what
--   numberOfDrawers says. This number only shows in catalog listings and specs.
-- The update only touches the row if it is still O339624 with 0 doors, so a second run,
-- or a row someone already fixed, changes nothing.
--
-- UOC339624: not changed. Its description in the July 23 2026 database export ends at
-- '... Opening - 2 Doors 3'. No source file has the rest, so it is not guessed here.
-- The last SELECT shows what the database holds now.

-- 1. Before: look at the row.
SELECT id, masterCode, description, placementType, width, height, depth, numberOfDoors, numberOfDrawers, isActive FROM cabinet_dealz.cabinets WHERE id = 9360188;

-- 2. The change.
UPDATE cabinet_dealz.cabinets SET numberOfDoors = 2, numberOfDrawers = 3 WHERE id = 9360188 AND masterCode = 'O339624' AND numberOfDoors = 0;

-- 3. After: should show 2 doors, 3 drawers.
SELECT id, masterCode, numberOfDoors, numberOfDrawers FROM cabinet_dealz.cabinets WHERE id = 9360188;

-- 4. Read only: the current UOC339624 / UOC3396 rows and their full descriptions.
SELECT id, masterCode, description, CHAR_LENGTH(description) AS descriptionLength, numberOfDoors, numberOfDrawers, isActive FROM cabinet_dealz.cabinets WHERE masterCode IN ('UOC339624', 'UOC3396', 'UOC3396(O339624)');
