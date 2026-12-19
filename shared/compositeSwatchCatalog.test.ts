import { describe, expect, it } from "vitest";
import audit from "./compositeSwatchCatalog.audit.json";
import { isPrestonCompositeSwatch, prestonCompositeSwatchWindow } from "./prestonSampleDoorFace";

/**
 * Live catalog audit, Dec 19 2026. Every door-style image URL from
 * doorStyles.list plus accepted faces: catalog swatches, drawer samples,
 * accepted 3D faces, thumbnails, and corner swatches across Ashford, Madison,
 * Preston / Skyline Milestone, Frameless, and Line DL.
 *
 * A URL is composite only when the photograph itself is a drawer front over a
 * door. Door-only photos, including Milestone glass doors and Slim Shaker
 * door samples, stay whole.
 */
const COMPOSITE_CATALOG_URLS = [
  "/manus-storage/TDW_1afbd203.png",
  "/manus-storage/TGW_832184e9.png",
  "/manus-storage/TWP_2f0bf5fe.png",
  "/manus-storage/aef-syncron-scm-clean-swatch_66df202b.png",
  "/manus-storage/aef-syncron-scz-clean-swatch_2c89c79e.png",
  "/manus-storage/aef-syncron-ssj-clean-swatch_912f2be6.png",
  "/manus-storage/aef-syncron-ssl-clean-swatch_118bfeb1.png",
  "/manus-storage/aef-syncron-ssn-clean-swatch_5536b021.png",
  "/manus-storage/aspen-charcoal-ac-door-reference_c039c830.jpg",
  "/manus-storage/catalog-images/1784681392824_Casselberry_Saddle_05f6f306.webp",
  "/manus-storage/catalog-images/1784687798236_1000002585_a3a12c36.webp",
  "/manus-storage/door-samples/milestone/390001_b8e64c6f.jpg",
  "/manus-storage/door-samples/milestone/390002_d9661c57.jpg",
  "/manus-storage/door-samples/milestone/390003_6d7e24cd.jpg",
  "/manus-storage/door-samples/milestone/390004_b67b3d4d.jpg",
  "/manus-storage/door-samples/milestone/390005_c1e4ffee.jpg",
  "/manus-storage/door-samples/milestone/390006_ae971f79.jpg",
  "/manus-storage/door-samples/milestone/390007_6cbacfcb.jpg",
  "/manus-storage/door-samples/milestone/390008_489b2eb5.jpg",
  "/manus-storage/door-samples/milestone/390010_78f67604.jpg",
  "/manus-storage/door-samples/milestone/390011_8730b248.jpg",
  "/manus-storage/door-samples/milestone/390012_af604ace.jpg",
  "/manus-storage/door-samples/milestone/390013_63bd5823.jpg",
  "/manus-storage/door-samples/milestone/390014_9eb3ffef.jpg",
  "/manus-storage/door-samples/milestone/390016_6b2db4ae.jpg",
  "/manus-storage/door-samples/milestone/390017_849557d3.jpg",
  "/manus-storage/door-samples/milestone/390018_7d6482d5.jpg",
  "/manus-storage/door-samples/milestone/390019_d2736f8e.jpg",
  "/manus-storage/door-samples/milestone/390020_58a26625.jpg",
  "/manus-storage/door-samples/milestone/390021_41c0d5e7.jpg",
  "/manus-storage/door-samples/milestone/390022_d77974a8.jpg",
  "/manus-storage/door-samples/milestone/390023_10af9f39.jpg",
  "/manus-storage/door-samples/milestone/390024_586675f6.jpg",
  "/manus-storage/door-samples/milestone/390025_33e59aac.jpg",
  "/manus-storage/door-samples/milestone/390026_2f2fab1e.jpg",
  "/manus-storage/media-library/1785510786737_10279_c89fe895",
  "/manus-storage/media-library/1786710006445_11201_93d61e10",
  "/manus-storage/media-library/1789888557746_harbor_door_0d168e09",
  "/manus-storage/media-library/1789937682528_watermarked_img_1986564652958852718_f3cedb6c",
  "/manus-storage/media-library/1794784774177_images__3__877103c2",
  "/manus-storage/media-library/1796171421865_uscd_haven_sage_door_e622ca66",
  "/manus-storage/vendor-styles/180001/390003-thumbnail_4ef5bcb0.jpeg",
  "https://static.wixstatic.com/media/036bd4_3fc9c355e975457086694b61d2007631~mv2.png",
  "https://static.wixstatic.com/media/036bd4_45048b6e533448d7a6754e900444ccc2~mv2.png",
  "https://static.wixstatic.com/media/036bd4_464438d9cdcb4c43987f5837e14e1159~mv2.png",
  "https://static.wixstatic.com/media/036bd4_5f4c6789cab54564b781feac9d7ab224~mv2.png",
  "https://static.wixstatic.com/media/036bd4_90049ee3006a4f14a297b76cfe211385~mv2.png",
  "https://static.wixstatic.com/media/036bd4_b53a6ff0e8c54384823f5c617acbe921~mv2.png",
  "https://static.wixstatic.com/media/036bd4_b67e74ffa0364c189b61c66decede0d8~mv2.png",
  "https://static.wixstatic.com/media/036bd4_c92d989e97b0433baa1b8c2578026de6~mv2.png",
  "https://static.wixstatic.com/media/036bd4_cc5c724139c24be6b5d338d00fea97d1~mv2.jpg",
  "https://static.wixstatic.com/media/036bd4_dace97097f16498cb3060363b9da35ab~mv2.png",
  "https://static.wixstatic.com/media/036bd4_f5976823f3dd46f3b5aa09906768268c~mv2.jpg",
] as const;

const DOOR_OR_DRAWER_ONLY_CATALOG_URLS = [
  "/manus-storage/catalog-images/1784674698729_1000002562_ad50e032.webp",
  "/manus-storage/catalog-images/1784674713491_RH-Full-Door_023e5641.webp",
  "/manus-storage/catalog-images/1784679711193_Haven_Dune-Door_and_drawer_08d94126.webp",
  "/manus-storage/catalog-images/1784682048267_Designer_Natural_13ca6191.webp",
  "/manus-storage/catalog-images/1784682553083_Edgeline_White_62ca7dca.webp",
  "/manus-storage/catalog-images/1784684818313_Haven_Ember_884b43d8.webp",
  "/manus-storage/catalog-images/1784685462959_Iron_Black_97353861.webp",
  "/manus-storage/catalog-images/1784843672867_Aston_Green_6b3f185b.webp",
  "/manus-storage/catalog-images/1784911045349_West-Point-Grey-door_e40b5d19.webp",
  "/manus-storage/catalog-images/1784921621921_Screenshot_2026-07-24_143316_f4c753f5.webp",
  "/manus-storage/catalog-images/1784927738501_1000002688_3353cd5b.webp",
  "/manus-storage/door-rendering-audit/style-390001/run-150002_e2c539b6.png",
  "/manus-storage/door-rendering-audit/style-540004/run-390002_db90f56e.png",
  "/manus-storage/door-samples/milestone/390027_9618dba7.jpg",
  "/manus-storage/door-samples/milestone/390028_e37a50e3.jpg",
  "/manus-storage/media-library/1785001322411_1000002726_44c46f0b",
  "/manus-storage/media-library/1785260625907_classic_cream_drawer_2a77eee5",
  "/manus-storage/media-library/1785261615471_hickory_shaker_door_6297a4ee",
  "/manus-storage/media-library/1785261623957_hickory_shaker_drawer_c2c5fa8b",
  "/manus-storage/media-library/1785262427396_carmel_shaker_door_239b4a70",
  "/manus-storage/media-library/1785262433778_carmel_shaker_drawer_e24625c7",
  "/manus-storage/media-library/1785262579097_crystal_glass_full_door_a403ccc2",
  "/manus-storage/media-library/1785262589505_crystal_glass_full_door_8a1e43d6",
  "/manus-storage/media-library/1785262748765_double_dove_white_door_e3607993",
  "/manus-storage/media-library/1785262755673_double_dove_white_drawer_74202cd5",
  "/manus-storage/media-library/1785262839525_double_smokey_gray_door_8b35746a",
  "/manus-storage/media-library/1785262847928_double_smokey_gray_drawer_5ceabc12",
  "/manus-storage/media-library/1785263440109_greek_villa_door_0a7b99bf",
  "/manus-storage/media-library/1785263447600_greek_villa_drawer_f2208404",
  "/manus-storage/media-library/1785263945346_high_gloss_white_door_8ad1a475",
  "/manus-storage/media-library/1785263952152_high_gloss_white_drawer_5b7ed42d",
  "/manus-storage/media-library/1785436538723_shaker_gray_door_6180caf3",
  "/manus-storage/media-library/1785436623594_shaker_essence_oak_door_ed75ff5f",
  "/manus-storage/media-library/1785436631475_shaker_essence_oak_drawer_458fd734",
  "/manus-storage/media-library/1785436666914_shaker_dove_door_5d6513a4",
  "/manus-storage/media-library/1785436673765_shaker_dove_drawer_9b363f72",
  "/manus-storage/media-library/1785436833242_haven_dune_drawer_bcbddf34",
  "/manus-storage/media-library/1785436842300_haven_dune_door_514b32b3",
  "/manus-storage/media-library/1785436877396_haven_ember_door_0bae07a1",
  "/manus-storage/media-library/1785436883189_haven_ember_drawer_50e90b6e",
  "/manus-storage/media-library/1785436917918_hign_gloss_gray_door_3979fa5b",
  "/manus-storage/media-library/1785436924836_hign_gloss_gray_drawer_9e2ffcf9",
  "/manus-storage/media-library/1785437045498_iron_black_drawer_d5f2a95c",
  "/manus-storage/media-library/1785437543315_matte_ivory_drawer_6d27370b",
  "/manus-storage/media-library/1785437725250_midnight_black_shaker_door_0cd4e19f",
  "/manus-storage/media-library/1785437734543_midnight_black_shaker_drawer_daf674f5",
  "/manus-storage/media-library/1785437827812_midnight_glass_5371ce16",
  "/manus-storage/media-library/1785437841481_midnight_glass_3d5a2e87",
  "/manus-storage/media-library/1785437970467_designer_natural_door_e92f1e17",
  "/manus-storage/media-library/1785437978539_designer_natural_drawer_a037bc05",
  "/manus-storage/media-library/1785438083006_navy_blue_drawer_2e1819d5",
  "/manus-storage/media-library/1785507698828_lunar_gray_door_5e6edc25",
  "/manus-storage/media-library/1785507712032_lunar_gray_drawer_0d23c349",
  "/manus-storage/media-library/1785507763508_matte_black_door_07ebf3bb",
  "/manus-storage/media-library/1785507777058_matte_black_drawer_ff0bc9aa",
  "/manus-storage/media-library/1785508136878_oak_blonde_door_4ec637da",
  "/manus-storage/media-library/1785508147893_oak_blonde_drawer_dfcd14bb",
  "/manus-storage/media-library/1785508648171_oxford_mist_door_089b8d4d",
  "/manus-storage/media-library/1785508655897_oxford_mist_full_drawer_bd729c64",
  "/manus-storage/media-library/1785508805308_oxford_toffee_door_4839dda3",
  "/manus-storage/media-library/1785508815212_oxford_toffee_drawer_78e696ac",
  "/manus-storage/media-library/1785508933988_oxford_white_door_6f742792",
  "/manus-storage/media-library/1785508940588_oxford_white_drawer_260a0b6a",
  "/manus-storage/media-library/1785509155920_platinum_shaker_door_95fb6af8",
  "/manus-storage/media-library/1785509163013_platinumm_shaker_drawer_fadcb829",
  "/manus-storage/media-library/1785509493760_rustic_wood_door_6fae4a95",
  "/manus-storage/media-library/1785509513481_rustic_wood_drawer_72e328e1",
  "/manus-storage/media-library/1785509745071_sage_breeze_door_c2d7a87f",
  "/manus-storage/media-library/1785509750841_sage_breeze_drawer_f28e8809",
  "/manus-storage/media-library/1785509931221_oxford_sage_door_5c80c26d",
  "/manus-storage/media-library/1785509937666_oxford_sage_drawer_16b1bff8",
  "/manus-storage/media-library/1785510177299_shaker_antique_white_door_73018e8c",
  "/manus-storage/media-library/1785510181943_shaker_antique_white_drawer_26389a28",
  "/manus-storage/media-library/1785510294964_shaker_black_door_29edce6b",
  "/manus-storage/media-library/1785510300610_shaker_black_drawer_817d70b6",
  "/manus-storage/media-library/1785510407094_shaker_cinder_door_430ce138",
  "/manus-storage/media-library/1785510414583_shaker_cinder_drawer_72a8df82",
  "/manus-storage/media-library/1785510764427_shaker_espresso_door_648478b4",
  "/manus-storage/media-library/1785510775971_shaker_espresso_drawer_46318da8",
  "/manus-storage/media-library/1785511957735_shaker_grey_door_6baf52ec",
  "/manus-storage/media-library/1785511963717_shaker_grey_drawer_89c708fc",
  "/manus-storage/media-library/1785512205261_shaker_honey_door_19c306bb",
  "/manus-storage/media-library/1785512216074_shaker_honey_drawer_40bc29c9",
  "/manus-storage/media-library/1785523902479_shaker_ivy_door_b6a8a5c3",
  "/manus-storage/media-library/1785523912496_shaker_ivy_drawer_9019d5cd",
  "/manus-storage/media-library/1785526222037_shaker_navy_door_98f196c6",
  "/manus-storage/media-library/1785526227587_shaker_navy_drawer_a53afcaf",
  "/manus-storage/media-library/1785526599449_shaker_white_door_ef36086c",
  "/manus-storage/media-library/1785526605437_shaker_white_drawer_0ac8697f",
  "/manus-storage/media-library/1785526706787_oak_shade_door_bcf41298",
  "/manus-storage/media-library/1785526713318_oak_shade_drawer_6d62fb4d",
  "/manus-storage/media-library/1785527947431_slim_amber_oak_door_0ab689e2",
  "/manus-storage/media-library/1785527955242_slim_amber_oak_drawer_6d5f32d1",
  "/manus-storage/media-library/1785528267526_slim_aston_green_door_44edecca",
  "/manus-storage/media-library/1785528274739_slim_aston_green_drawer_165cefb7",
  "/manus-storage/media-library/1785528407210_slim_dove_white_door_b0df5275",
  "/manus-storage/media-library/1785528413501_slim_dove_white_drawer_5aab817e",
  "/manus-storage/media-library/1785528511975_slim_iron_black_door_ce8bbd92",
  "/manus-storage/media-library/1785528517103_slim_iron_black_drawer_dea31398",
  "/manus-storage/media-library/1785771706716_shaker_white_door_219edf23",
  "/manus-storage/media-library/1785771713634_shaker_white_drawer_55ec4466",
  "/manus-storage/media-library/1785772112715_edgeline_white_door_01b38660",
  "/manus-storage/media-library/1785772121357_edgeline_white_drawer_5477abac",
  "/manus-storage/media-library/1785772300418_slim_white_oak_door_6aaf6fef",
  "/manus-storage/media-library/1785772306630_slim_white_oak_drawer_4c5e32e0",
  "/manus-storage/media-library/1785772449150_smokey_ash_door_3ce51d61",
  "/manus-storage/media-library/1785772455670_smokey_ash_drawer_a8e863ce",
  "/manus-storage/media-library/1785772565744_treasure_chest_drawer_17f8b449",
  "/manus-storage/media-library/1785772662859_aston_green_drawer_a5ca8b78",
  "/manus-storage/media-library/1785772967276_west_point_grey_door_28d27fa3",
  "/manus-storage/media-library/1785772973312_west_point_grey_drawer_a2acf294",
  "/manus-storage/media-library/1785773080642_white_shaker_door_d2b8c1e4",
  "/manus-storage/media-library/1785773086258_white_shaker_drawer_01a60fcf",
  "/manus-storage/media-library/1785773176492_winchester_grey_door_9159daab",
  "/manus-storage/media-library/1785773182095_winchester_grey_drawer_22074bcd",
  "/manus-storage/media-library/1786402441358_shaker_gray_door_333aa887",
  "/manus-storage/media-library/1786572506414_screenshot_2026_08_12_170137_aa19a572",
  "/manus-storage/media-library/1786572550215_screenshot_2026_08_12_170856_d2f96aba",
  "/manus-storage/media-library/1786572564559_screenshot_2026_08_12_170856_2f148d76",
  "/manus-storage/media-library/1789888514808_harbor_door_only_77628bcf",
  "/manus-storage/media-library/1789888535588_screenshot_2026_09_20_021430_f17e7654",
  "/manus-storage/media-library/1789937640210_screenshot_2026_09_20_154920_bfffd1b7",
  "/manus-storage/media-library/1789937667168_screenshot_2026_09_20_154905_714f0d93",
  "/manus-storage/media-library/1790014172134_shaker_unfinished_drawer_361076c8",
  "/manus-storage/media-library/1790014179423_shaker_unfinished_door_9c5c27d9",
  "/manus-storage/media-library/1790014711680_casselberry_antique_white_door_a1b2bf15",
  "/manus-storage/media-library/1790014718920_casselberry_antique_white_drawer_ab0c060e",
  "/manus-storage/media-library/1790014806544_casselberry_saddle_door_18113335",
  "/manus-storage/media-library/1790014811534_casselberry_saddle_drawer_42e2e2dc",
  "/manus-storage/media-library/1793294251061_pgw_door_304f4bb3",
  "/manus-storage/media-library/1793294252190_pgw_drawer_front_c6e311fc",
  "/manus-storage/media-library/1793294266094_scm_door_9bd97803",
  "/manus-storage/media-library/1793294267456_scm_drawer_front_45ed6dcf",
  "/manus-storage/media-library/1793294283578_tgw_door_6b253a75",
  "/manus-storage/media-library/1793294285248_tgw_drawer_front_2599b419",
  "/manus-storage/media-library/1793518789541_aspen_white_drawer_front_71682ae9",
  "/manus-storage/media-library/1793572190513_forestrust_door_faircrest_e5ca45ce",
  "/manus-storage/media-library/1793572198546_forestrust_drawer_faircrest_670abe28",
  "/manus-storage/media-library/1794252409017_screenshot_2026_11_09_132626_87c91430",
  "/manus-storage/media-library/1794252512451_screenshot_2026_11_09_132813_2989ec06",
  "/manus-storage/media-library/1794785397229_screenshot_2026_11_15_172929_24b3b5cf",
  "/manus-storage/media-library/1794785410326_screenshot_2026_11_15_172845_e6c93976",
  "/manus-storage/media-library/1796163562313_shaker_gray_drawer_dd9ad464",
  "/manus-storage/media-library/1796171404358_uscd_haven_sage_door_1fa28bc6",
  "/manus-storage/media-library/1796171410163_uscd_haven_sage_drawer_d7f3c7fd",
  "/manus-storage/vendor-styles/210001/330009-thumbnail_de7d0dc6.png",
] as const;

describe("audited catalog composite vs door-only photographs", () => {
  it("crops every audited drawer-over-door photograph, including absolute URLs", () => {
    expect(COMPOSITE_CATALOG_URLS.length).toBe(53);
    for (const url of COMPOSITE_CATALOG_URLS) {
      const absolute = url.startsWith("http") ? url : "https://www.cabinetdealz.com" + url;
      expect(isPrestonCompositeSwatch(url), url).toBe(true);
      expect(isPrestonCompositeSwatch(absolute), absolute).toBe(true);
      const door = prestonCompositeSwatchWindow(url, "door");
      const drawer = prestonCompositeSwatchWindow(url, "drawer");
      expect(door, url).not.toBeNull();
      expect(drawer, url).not.toBeNull();
      expect(door!.offsetY).toBeGreaterThanOrEqual(0);
      expect(drawer!.offsetY + drawer!.repeatY).toBeLessThanOrEqual(1);
      // The door window starts below the drawer, and the drawer window ends
      // above the door. Layout-specific photos are checked in the next test.
      expect(1 - (door!.offsetY + door!.repeatY)).toBeGreaterThanOrEqual(0.28 - 1e-9);
      expect(1 - drawer!.offsetY).toBeLessThanOrEqual(0.2 + 1e-9);
    }
  });

  it("uses the audited layout window for side-by-side, captioned, and low-reveal composites", () => {
    const scz = "/manus-storage/aef-syncron-scz-clean-swatch_2c89c79e.png";
    const sczDoor = prestonCompositeSwatchWindow(scz, "door")!;
    const sczDrawer = prestonCompositeSwatchWindow(scz, "drawer")!;
    expect(sczDoor.offsetX).toBe(0);
    expect(sczDoor.repeatX).toBeCloseTo(0.79, 6);
    expect(sczDrawer.repeatX).toBeCloseTo(0.79, 6);
    expect(sczDoor.offsetX + sczDoor.repeatX).toBeLessThan(0.8);

    for (const url of [
      "/manus-storage/TWP_2f0bf5fe.png",
      "/manus-storage/TGW_832184e9.png",
      "/manus-storage/TDW_1afbd203.png",
    ]) {
      const door = prestonCompositeSwatchWindow(url, "door")!;
      const drawer = prestonCompositeSwatchWindow(url, "drawer")!;
      expect(door.repeatX, url).toBeLessThan(1);
      expect(door.offsetX, url).toBeGreaterThan(0);
      // Caption sits below 0.833, so the door window must stop there.
      expect(1 - door.offsetY, url).toBeCloseTo(0.833, 6);
      expect(1 - (drawer.offsetY + drawer.repeatY), url).toBeCloseTo(0.06, 6);
    }

    const pgw = "/manus-storage/media-library/1794784774177_images__3__877103c2";
    const pgwDoor = prestonCompositeSwatchWindow(pgw, "door")!;
    expect(1 - (pgwDoor.offsetY + pgwDoor.repeatY)).toBeCloseTo(0.29, 6);
    expect(pgwDoor.repeatX).toBe(1);

    // These reveals extend past 25.5%, so a 0.255 door crop still showed the drawer rail.
    for (const url of [
      "/manus-storage/media-library/1789888557746_harbor_door_0d168e09",
      "/manus-storage/media-library/1789937682528_watermarked_img_1986564652958852718_f3cedb6c",
      "/manus-storage/aef-syncron-scm-clean-swatch_66df202b.png",
      "https://static.wixstatic.com/media/036bd4_c92d989e97b0433baa1b8c2578026de6~mv2.png",
      "/manus-storage/door-samples/milestone/390021_41c0d5e7.jpg",
      "/manus-storage/door-samples/milestone/390022_d77974a8.jpg",
    ]) {
      const door = prestonCompositeSwatchWindow(url, "door")!;
      expect(1 - (door.offsetY + door.repeatY), url).toBeGreaterThanOrEqual(0.28 - 1e-9);
    }

    // Vertical slab composites, including Syncron SSJ, keep the full-width band.
    const ssj = prestonCompositeSwatchWindow("/manus-storage/aef-syncron-ssj-clean-swatch_912f2be6.png", "door")!;
    expect(ssj.offsetX).toBe(0);
    expect(ssj.repeatX).toBe(1);
    expect(1 - (ssj.offsetY + ssj.repeatY)).toBeCloseTo(0.28, 6);
  });

  it("never crops a door-only or drawer-only catalog photograph", () => {
    expect(DOOR_OR_DRAWER_ONLY_CATALOG_URLS.length).toBe(146);
    for (const url of DOOR_OR_DRAWER_ONLY_CATALOG_URLS) {
      expect(isPrestonCompositeSwatch(url), url).toBe(false);
      expect(prestonCompositeSwatchWindow(url, "door"), url).toBeNull();
      expect(prestonCompositeSwatchWindow(url, "drawer"), url).toBeNull();
    }
  });

  it("does not treat Milestone glass doors as composites just because they share the folder", () => {
    expect(isPrestonCompositeSwatch("/manus-storage/door-samples/milestone/390027_9618dba7.jpg")).toBe(false);
    expect(isPrestonCompositeSwatch("/manus-storage/door-samples/milestone/390028_e37a50e3.jpg")).toBe(false);
    expect(isPrestonCompositeSwatch("/manus-storage/door-samples/milestone/390026_2f2fab1e.jpg")).toBe(true);
  });

  it("covers every cabinet line in the audited catalog", () => {
    const lines = {
      Ashford: COMPOSITE_CATALOG_URLS.some((url) => url.includes("1786710006445_11201_93d61e10")),
      Madison: COMPOSITE_CATALOG_URLS.some((url) => url.includes("1789888557746_harbor_door_0d168e09")),
      Preston: COMPOSITE_CATALOG_URLS.some((url) => url.includes("/door-samples/milestone/390012_")),
      Frameless: COMPOSITE_CATALOG_URLS.some((url) => url.includes("aef-syncron-ssj-clean-swatch")),
      "Line DL": COMPOSITE_CATALOG_URLS.some((url) => url.includes("036bd4_b67e74ffa0364c189b61c66decede0d8")),
    };
    expect(lines).toEqual({ Ashford: true, Madison: true, Preston: true, Frameless: true, "Line DL": true });
    expect(DOOR_OR_DRAWER_ONLY_CATALOG_URLS.some((url) => url.includes("hickory_shaker_door"))).toBe(true);
    expect(DOOR_OR_DRAWER_ONLY_CATALOG_URLS.some((url) => url.includes("shaker_gray_door"))).toBe(true);
    expect(DOOR_OR_DRAWER_ONLY_CATALOG_URLS.some((url) => url.includes("slim_dove_white_door"))).toBe(true);
    expect(COMPOSITE_CATALOG_URLS.some((url) => url.includes("aef-syncron-scz-clean-swatch"))).toBe(true);
    expect(COMPOSITE_CATALOG_URLS.some((url) => url.includes("aef-syncron-scm-clean-swatch"))).toBe(true);
    expect(DOOR_OR_DRAWER_ONLY_CATALOG_URLS.some((url) => url.includes("scm_door_"))).toBe(true);
    expect(DOOR_OR_DRAWER_ONLY_CATALOG_URLS.some((url) => url.includes("1785261615471_hickory_shaker_door"))).toBe(true);
  });

  it("classifies every audited style and image on every cabinet line", () => {
    expect(audit.styles).toHaveLength(83);
    expect(new Set(audit.styles.map((style) => style.line))).toEqual(new Set(["Ashford", "Madison", "Preston", "Frameless", "Line DL"]));
    const seen = new Set<string>();
    for (const style of audit.styles) {
      expect(style.images.length, `${style.line} ${style.id} ${style.name}`).toBeGreaterThan(0);
      for (const image of style.images) {
        seen.add(image.url);
        const composite = image.kind === "composite";
        expect(isPrestonCompositeSwatch(image.url), `${style.line} ${style.name} ${image.role} ${image.url}`).toBe(composite);
        if (composite) {
          expect(prestonCompositeSwatchWindow(image.url, "door")).not.toBeNull();
          expect(prestonCompositeSwatchWindow(image.url, "drawer")).not.toBeNull();
        } else {
          expect(image.kind).toBe("door-or-drawer-only");
          expect(prestonCompositeSwatchWindow(image.url, "door")).toBeNull();
        }
      }
    }
    expect(seen.size).toBe(199);
    for (const url of COMPOSITE_CATALOG_URLS) expect(seen.has(url), url).toBe(true);
    for (const url of DOOR_OR_DRAWER_ONLY_CATALOG_URLS) expect(seen.has(url), url).toBe(true);
  });
});
