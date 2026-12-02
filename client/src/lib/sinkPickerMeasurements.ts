/**
 * Measurements shown under each item number on Pick your sink.
 *
 * Every figure is the Exterior Measurements line on the Pelican spec
 * sheet linked from that SKU's product page (buildpelican.com, read
 * 2026-12-02). Double-bowl sizes are included only when that same sheet
 * lists them. These sheets do not label an apron height, so none is
 * stored. A SKU that is not here has no listed size.
 */

export type SinkBowlSize = {
  width: string;
  depth: string;
  bowlDepth: string;
};

export type SinkPickerMeasurement = {
  width: string;
  depth: string;
  bowlDepth: string;
  /** One entry: both bowls are that size. Two entries: left, then right. */
  bowls?: readonly SinkBowlSize[];
  sourceUrl: string;
};

export const SINK_PICKER_MEASUREMENTS: Record<string, SinkPickerMeasurement> = {
  "PL-GMB135 R0 16G": {
    width: "35 1/2",
    depth: "21 1/4",
    bowlDepth: "9 3/8",
    sourceUrl:
      "https://cdn.accentuate.io/8978112348300/1775067777812/PL-GMB135-R0.pdf?v=1775067777812",
  },
  "PL-HA104 R0 16G": {
    width: "17",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665278604/1729872420755/PL-HA104-R0.pdf?v=1729872420755",
  },
  "PL-HA104 R15 16G": {
    width: "17",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665278604/1724947189303/PL-HA104-R15.pdf?v=1729872437056",
  },
  "PL-HA108 R0 16G": {
    width: "23",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665376908/1729872673252/PL-HA108-R0.pdf?v=1729872673252",
  },
  "PL-HA108 R0 18G": {
    width: "23",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665376908/1729872673252/PL-HA108-R0.pdf?v=1729872673252",
  },
  "PL-HA109 ADA R0 18G": {
    width: "30",
    depth: "18",
    bowlDepth: "5 1/2",
    sourceUrl:
      "https://cdn.accentuate.io/7876665442444/1742318026789/PL-HA109-ADA-R0-18g-Spec.pdf?v=1742318026789",
  },
  "PL-HA109 ADA R15 18G": {
    width: "30",
    depth: "18",
    bowlDepth: "5 1/2",
    sourceUrl:
      "https://cdn.accentuate.io/7876665442444/1742318067484/PL-HA109-ADA-R15-18g-Spec.pdf?v=1742318067484",
  },
  "PL-HA109 R0 16G": {
    width: "30",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665442444/1729872829476/PL-HA109-R0.pdf?v=1729872829477",
  },
  "PL-HA109 R0 18G": {
    width: "30",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665442444/1729872829476/PL-HA109-R0.pdf?v=1729872829477",
  },
  "PL-HA109 R15 16G": {
    width: "30",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665442444/1729872904659/PL-HA109-R15.pdf?v=1729872904659",
  },
  "PL-HA109 R15 18G": {
    width: "30",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665442444/1729872904659/PL-HA109-R15.pdf?v=1729872904659",
  },
  "PL-HA111 R0 16G": {
    width: "27",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665802892/1729873006384/PL-HA111-R0.pdf?v=1729873006384",
  },
  "PL-HA111 R0 18G": {
    width: "27",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665802892/1729873006384/PL-HA111-R0.pdf?v=1729873006384",
  },
  "PL-HA115 R0 16G": {
    width: "32",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665966732/1729873248748/PL-HA115-R0.pdf?v=1729873248749",
  },
  "PL-HA115 R0 18G": {
    width: "32",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665966732/1729873248748/PL-HA115-R0.pdf?v=1729873248749",
  },
  "PL-HA115 R15 16G": {
    width: "32",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665966732/1729873320389/PL-HA115-R15.pdf?v=1729873320389",
  },
  "PL-HA115 R15 18G": {
    width: "32",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876665966732/1729873320389/PL-HA115-R15.pdf?v=1729873320389",
  },
  "PL-HA117 R0 16G": {
    width: "32",
    depth: "18",
    bowlDepth: "10",
    bowls: [{ width: "14 1/2", depth: "16", bowlDepth: "10" }],
    sourceUrl:
      "https://cdn.accentuate.io/7876666130572/1729873362647/PL-HA117-R0.pdf?v=1729873362647",
  },
  "PL-HA117 R0 18G": {
    width: "32",
    depth: "18",
    bowlDepth: "10",
    bowls: [{ width: "14 1/2", depth: "16", bowlDepth: "10" }],
    sourceUrl:
      "https://cdn.accentuate.io/7876666130572/1729873362647/PL-HA117-R0.pdf?v=1729873362647",
  },
  "PL-HA118 R15 16G": {
    width: "30",
    depth: "21",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876666196108/1729873514105/PL-HA118-R15.pdf?v=1729873514105",
  },
  "PL-HA119 R19 18G": {
    width: "31 1/4",
    depth: "18",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/8978112544908/1775067326529/PL-HA119-R15.pdf?v=1775067326529",
  },
  "PL-HA122 R15 16G": {
    width: "32 7/8",
    depth: "20 3/4",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876666261644/1729873641877/PL-HA122-R15-(1).pdf?v=1729873641877",
  },
  "PL-HA124 R0 16G": {
    width: "35 7/8",
    depth: "20 3/4",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/7876666294412/1729873733866/PL-HA124-R0.pdf?v=1729873733866",
  },
  "PL-HA125 R0 16G": {
    width: "35 7/8",
    depth: "20 3/4",
    bowlDepth: "10",
    bowls: [
      { width: "19", depth: "16", bowlDepth: "10" },
      { width: "13", depth: "16", bowlDepth: "10" },
    ],
    sourceUrl:
      "https://cdn.accentuate.io/7876666392716/1729873787540/PL-HA125-R0.pdf?v=1729873787540",
  },
  "PL-HA126 R0 16G": {
    width: "31 1/4",
    depth: "20 1/2",
    bowlDepth: "10",
    bowls: [
      { width: "14", depth: "18", bowlDepth: "10" },
      { width: "13 1/2", depth: "16", bowlDepth: "10" },
    ],
    sourceUrl:
      "https://cdn.accentuate.io/7876666523788/1729873836731/PL-HA126-R0.pdf?v=1729873836732",
  },
  "PL-HA126 R0 18G": {
    width: "31 1/4",
    depth: "20 1/2",
    bowlDepth: "10",
    bowls: [
      { width: "14", depth: "18", bowlDepth: "10" },
      { width: "13 1/2", depth: "16", bowlDepth: "10" },
    ],
    sourceUrl:
      "https://cdn.accentuate.io/7876666523788/1729873836731/PL-HA126-R0.pdf?v=1729873836732",
  },
  "PL-HA128 R15 16G": {
    width: "33",
    depth: "21",
    bowlDepth: "10",
    bowls: [{ width: "14 1/2", depth: "16", bowlDepth: "10" }],
    sourceUrl:
      "https://cdn.accentuate.io/7876666720396/1729873935066/PL-HA128-R15-(2).pdf?v=1729873935067",
  },
  "PL-HA130 R0 16G": {
    width: "36",
    depth: "21",
    bowlDepth: "10",
    bowls: [{ width: "16", depth: "16", bowlDepth: "10" }],
    sourceUrl:
      "https://cdn.accentuate.io/7876666818700/1729873984961/PL-HA130-R0.pdf?v=1729873984961",
  },
  "PL-HA135 R0 16G": {
    width: "35 1/2",
    depth: "21 1/4",
    bowlDepth: "9 3/8",
    sourceUrl:
      "https://cdn.accentuate.io/8978112643212/1775067586424/PL-HA135-R0.pdf?v=1775067586424",
  },
  "PL-HA139 R15 16G": {
    width: "33",
    depth: "21",
    bowlDepth: "10",
    bowls: [
      { width: "12", depth: "16", bowlDepth: "10" },
      { width: "17", depth: "16", bowlDepth: "10" },
    ],
    sourceUrl:
      "https://cdn.accentuate.io/7876666982540/1729874196839/PL-HA139-R15.pdf?v=1729874196839",
  },
  "PL-HA144 R10 16G": {
    width: "33",
    depth: "21",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/8978112807052/1775059262434/PL-HA144-R10.pdf?v=1775059262434",
  },
  "PL-HA148 R10 16G": {
    width: "36",
    depth: "21",
    bowlDepth: "10",
    sourceUrl:
      "https://cdn.accentuate.io/8978112938124/1775058900343/PL-HA148-R10.pdf?v=1775058900343",
  },
  "PL-VR1816 R20": {
    width: "18",
    depth: "16",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876649877644/1729874954761/PL-VR1816-R20.pdf?v=1742389823793",
  },
  "PL-VR2318 R20": {
    width: "23",
    depth: "18",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876650336396/1729875037735/PL-VR2318-R20.pdf?v=1742390106955",
  },
  "PL-VR2718 ADA": {
    width: "27",
    depth: "18",
    bowlDepth: "5 1/2",
    sourceUrl:
      "https://cdn.accentuate.io/7876650500236/1729875077545/PL-VR2718-ADA.pdf?v=1742390303513",
  },
  "PL-VR2718 R20": {
    width: "27",
    depth: "18",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876650631308/1729875123836/PL-VR2718-R20.pdf?v=1742390450234",
  },
  "PL-VR3118 ADA": {
    width: "31",
    depth: "18",
    bowlDepth: "5 1/2",
    sourceUrl:
      "https://cdn.accentuate.io/7876650729612/1729875276603/PL-VR3118-ADA.pdf?v=1742390573768",
  },
  "PL-VR3118 R20": {
    width: "31",
    depth: "18",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876650827916/1729875323884/PL-VR3118-R20.pdf?v=1742390804855",
  },
  "PL-VR4060 R20": {
    width: "31 1/2",
    depth: "20 1/2",
    bowlDepth: "9",
    bowls: [
      { width: "12 3/4", depth: "16", bowlDepth: "8" },
      { width: "15 3/4", depth: "18 1/2", bowlDepth: "9" },
    ],
    sourceUrl:
      "https://cdn.accentuate.io/7876650958988/1742389325891/_PL-VR4060-R20.pdf?v=1742389325891",
  },
  "PL-VR5050 R20": {
    width: "31",
    depth: "18",
    bowlDepth: "9",
    bowls: [{ width: "14", depth: "16", bowlDepth: "9" }],
    sourceUrl:
      "https://cdn.accentuate.io/7876651090060/1729875615547/PL-VR5050-R20.pdf?v=1742390973929",
  },
  "PL-VR6040 R20": {
    width: "31 1/2",
    depth: "20 1/2",
    bowlDepth: "9",
    bowls: [
      { width: "15 3/4", depth: "18 1/2", bowlDepth: "9" },
      { width: "12 3/4", depth: "16", bowlDepth: "8" },
    ],
    sourceUrl:
      "https://cdn.accentuate.io/7876651253900/1729875738021/PL-VR6040-R20.pdf?v=1742391112882",
  },
  "PL-VS1513 18G": {
    width: "15",
    depth: "12 3/4",
    bowlDepth: "6 3/4",
    sourceUrl:
      "https://cdn.accentuate.io/7876667211916/1729875794169/PL-VS1513.pdf?v=1742391224100",
  },
  "PL-VS1815 18G": {
    width: "18 1/2",
    depth: "15",
    bowlDepth: "7",
    sourceUrl:
      "https://cdn.accentuate.io/7876667375756/1729875932156/PL-VS1815.pdf?v=1742391310508",
  },
  "PL-VS2118 18G": {
    width: "20 5/8",
    depth: "17 7/8",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876667408524/1729875967180/PL-VS2118.pdf?v=1742391427922",
  },
  "PL-VS2318 16G": {
    width: "23",
    depth: "17 3/4",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876667474060/1729876113634/PL-VS2318-.pdf?v=1742392230407",
  },
  "PL-VS2318 18G": {
    width: "23",
    depth: "17 3/4",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876667474060/1729876113634/PL-VS2318-.pdf?v=1742392230407",
  },
  "PL-VS2718 16G": {
    width: "27",
    depth: "18",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876667900044/1729876262131/PL-VS2718.pdf?v=1742392624082",
  },
  "PL-VS2718 18G": {
    width: "27",
    depth: "18",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876667900044/1729876262131/PL-VS2718.pdf?v=1742392624082",
  },
  "PL-VS3018 16G": {
    width: "30",
    depth: "18",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876667965580/1729876393881/PL-VS3018.pdf?v=1758828574961",
  },
  "PL-VS3018 18G": {
    width: "30",
    depth: "18",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876667965580/1729876393881/PL-VS3018.pdf?v=1758828574961",
  },
  "PL-VS3018 ADA": {
    width: "30",
    depth: "18",
    bowlDepth: "5 1/2",
    sourceUrl:
      "https://cdn.accentuate.io/7876667965580/1729876415168/PL-VS3018-ADA.pdf?v=1742392774085",
  },
  "PL-VS3070 16G": {
    width: "31 1/2",
    depth: "20 1/2",
    bowlDepth: "9",
    bowls: [
      { width: "10 5/8", depth: "16", bowlDepth: "7" },
      { width: "17 3/4", depth: "18 1/2", bowlDepth: "9" },
    ],
    sourceUrl:
      "https://cdn.accentuate.io/7876668129420/1729876545002/PL-VS3070.pdf?v=1742392860993",
  },
  "PL-VS3070 18G": {
    width: "31 1/2",
    depth: "20 1/2",
    bowlDepth: "9",
    bowls: [
      { width: "10 5/8", depth: "16", bowlDepth: "7" },
      { width: "17 3/4", depth: "18 1/2", bowlDepth: "9" },
    ],
    sourceUrl:
      "https://cdn.accentuate.io/7876668129420/1729876545002/PL-VS3070.pdf?v=1742392860993",
  },
  "PL-VS3218 16G": {
    width: "32 1/8",
    depth: "18",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876668227724/1729876598079/PL-VS3218.pdf?v=1758834311979",
  },
  "PL-VS3218 18G": {
    width: "32 1/8",
    depth: "18",
    bowlDepth: "9",
    sourceUrl:
      "https://cdn.accentuate.io/7876668227724/1729876598079/PL-VS3218.pdf?v=1758834311979",
  },
  "PL-VS4040 18G": {
    width: "29 1/8",
    depth: "18 1/2",
    bowlDepth: "8",
    bowls: [{ width: "13", depth: "16 1/2", bowlDepth: "8" }],
    sourceUrl:
      "https://cdn.accentuate.io/7876668391564/1729876706766/PL-VS4040.pdf?v=1742393226362",
  },
  "PL-VS4060 16G": {
    width: "32 1/8",
    depth: "20 5/8",
    bowlDepth: "9",
    bowls: [
      { width: "13", depth: "16 1/2", bowlDepth: "7" },
      { width: "15 7/8", depth: "18 5/8", bowlDepth: "9" },
    ],
    sourceUrl:
      "https://cdn.accentuate.io/7876668522636/1729876762122/PL-VS4060.pdf?v=1742393327883",
  },
  "PL-VS4060 18G": {
    width: "32 1/8",
    depth: "20 5/8",
    bowlDepth: "9",
    bowls: [
      { width: "13", depth: "16 1/2", bowlDepth: "7" },
      { width: "15 7/8", depth: "18 5/8", bowlDepth: "9" },
    ],
    sourceUrl:
      "https://cdn.accentuate.io/7876668522636/1729876762122/PL-VS4060.pdf?v=1742393327883",
  },
  "PL-VS5050 16G": {
    width: "32 1/8",
    depth: "18",
    bowlDepth: "9",
    bowls: [{ width: "14 1/2", depth: "16", bowlDepth: "9" }],
    sourceUrl:
      "https://cdn.accentuate.io/7876668752012/1729876810836/PL-VS5050.pdf?v=1758902044753",
  },
  "PL-VS5050 18G": {
    width: "32 1/8",
    depth: "18",
    bowlDepth: "9",
    bowls: [{ width: "14 1/2", depth: "16", bowlDepth: "9" }],
    sourceUrl:
      "https://cdn.accentuate.io/7876668752012/1729876810836/PL-VS5050.pdf?v=1758902044753",
  },
  "PL-VS5050 ADA": {
    width: "32 1/8",
    depth: "18",
    bowlDepth: "5 1/2",
    bowls: [{ width: "14 1/2", depth: "16", bowlDepth: "5 1/2" }],
    sourceUrl:
      "https://cdn.accentuate.io/7876668752012/1729876868211/PL-VS5050-ADA.pdf?v=1742393422746",
  },
  "PL-VS7030 16G": {
    width: "31 1/2",
    depth: "20 1/2",
    bowlDepth: "9",
    bowls: [
      { width: "17 3/4", depth: "18 1/2", bowlDepth: "9" },
      { width: "10 5/8", depth: "16", bowlDepth: "7" },
    ],
    sourceUrl:
      "https://cdn.accentuate.io/7876669014156/1729877038011/PL-VS7030.pdf?v=1742393657703",
  },
  "PL-VS7030 18G": {
    width: "31 1/2",
    depth: "20 1/2",
    bowlDepth: "9",
    bowls: [
      { width: "17 3/4", depth: "18 1/2", bowlDepth: "9" },
      { width: "10 5/8", depth: "16", bowlDepth: "7" },
    ],
    sourceUrl:
      "https://cdn.accentuate.io/7876669014156/1729877038011/PL-VS7030.pdf?v=1742393657703",
  },
};

function measurementKey(code: string | null | undefined): string {
  return (code ?? "").trim().replace(/\s+/g, " ").toUpperCase();
}

/** The catalog row for this item number, or null when no size is listed. */
export function sinkPickerMeasurement(
  code: string | null | undefined,
): SinkPickerMeasurement | null {
  const key = measurementKey(code);
  if (!key) return null;
  return SINK_PICKER_MEASUREMENTS[key] ?? null;
}

function inch(value: string): string {
  return `${value}"`;
}

function bowlPlan(bowl: SinkBowlSize, showDepth: boolean): string {
  const plan = `${inch(bowl.width)} x ${inch(bowl.depth)}`;
  return showDepth ? `${plan} x ${inch(bowl.bowlDepth)}` : plan;
}

/**
 * The size line under the item number. `primary` is overall width,
 * front-to-back depth, and bowl depth. `secondary` is the double-bowl
 * sizes when the spec lists them. Missing data is "Size not listed".
 */
export function formatSinkPickerMeasurement(code: string | null | undefined): {
  primary: string;
  secondary: string | null;
} {
  const row = sinkPickerMeasurement(code);
  if (!row?.width || !row.depth || !row.bowlDepth) {
    return { primary: "Size not listed", secondary: null };
  }
  const primary = `${inch(row.width)} W x ${inch(row.depth)} D x ${inch(row.bowlDepth)} deep bowl`;
  const bowls = row.bowls ?? [];
  if (bowls.length === 0) return { primary, secondary: null };
  if (bowls.length === 1) {
    return { primary, secondary: `Bowls ${bowlPlan(bowls[0]!, false)} each` };
  }
  const depthsDiffer = bowls[0]!.bowlDepth !== bowls[1]!.bowlDepth;
  return {
    primary,
    secondary: `Bowls ${bowlPlan(bowls[0]!, depthsDiffer)} and ${bowlPlan(bowls[1]!, depthsDiffer)}`,
  };
}
