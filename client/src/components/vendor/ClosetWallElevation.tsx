import { closetDlShakerMembers } from "@/components/vendor/closetShakerFront";
import {
  STUDIO_BASKET_FRAME_HEX, STUDIO_BASKET_LINER_PLACEHOLDER_HEX, STUDIO_ROOM_HEIGHT_DEFAULT_IN, studioBasketPlacementsForWall, studioBayDoorBottomIn, studioBayDoorHeightIn, studioBayMountOffsetIn, studioBayOpeningFixedBottom, studioBayOpeningFixedTop, studioBays, studioCornerShelvesForWall, studioFixedBottom, studioFixedTop, studioItemHeight,
  studioBayFrame, studioHangRailAlongSpan, studioHangRailBottomAffIn, studioIsWallHung, studioMountOffsetIn, studioOmitsCornerUpright, studioPanelHeight, studioTowerFootprint, studioUprightGeometry, studioWallLength, studioWallPartitionCodes, studioWidthForWall,
  type StudioDesign, type StudioWall,
} from "@/lib/vendorClosetStudio";
import { STUDIO_DECOR_FABRIC_HEX, STUDIO_DECOR_SHOE_BOARD_IN, STUDIO_DECOR_SHOE_HEX, studioWallDecor, type StudioDecorBay } from "@/lib/vendorClosetDecor";
import { studioDoorCountForWidth } from "@/lib/clozxStudioRules";
import { CLOZX_CLEAT_WIDTH_IN, CLOZX_TOE_KICK_HEIGHT_IN, clozxFinishHex } from "@/lib/clozxCatalog";

const SCALE = 6; // px per inch
const MARGIN = { left: 76, right: 56, top: 34, bottom: 78 };
const UPRIGHT_IN = 0.75;
const finishFill = (finish: StudioDesign["finish"]) => clozxFinishHex(finish);
const wallTitles: Record<StudioWall, string> = { back: "Back wall", left: "Left wall", right: "Right wall", front: "Front wall" };
/** Inches, rounded for labels: 24 → 24″, 22.5 → 22.5″. */
const inches = (value: number) => `${Math.round(value * 100) / 100}″`;
const halo = { paintOrder: "stroke", stroke: "#fbfaf7", strokeWidth: 3, strokeLinejoin: "round" } as const;

/**
 * Front-view decoration for one tower: garments hanging from a rod, folded stacks on a shelf, and
 * shoes on a shoe board. Pure presentation — these shapes are never parts, never priced, and never
 * measured; they exist so a preview reads as a real closet.
 */
function DecorElevation({ bayLeftIn, decor, x, y }: { bayLeftIn: number; decor: StudioDecorBay; x: (inch: number) => number; y: (inch: number) => number }) {
  /** How far below the rod each garment type hangs, in inches. */
  const dropFor = (kind: string) => kind === "dress" ? 50 : kind === "coat" ? 44 : kind === "trouser" ? 34 : 28;
  return <g data-testid="elevation-decor" data-decor-hangers={decor.hangers.length} data-decor-folded={decor.folded.length} data-decor-shoes={decor.shoes.length} aria-hidden="true">
    {decor.hangers.map((hanger, index) => {
      const drop = dropFor(hanger.kind);
      const left = bayLeftIn + hanger.leftIn;
      const right = left + hanger.widthIn;
      const mid = left + hanger.widthIn / 2;
      const top = hanger.rodBottomIn;
      const bottom = top - drop;
      const color = STUDIO_DECOR_FABRIC_HEX[(index * 3 + hanger.kind.length) % STUDIO_DECOR_FABRIC_HEX.length];
      // Shoulder width narrower than the hanger pitch, so neighbouring garments read as separate.
      const shoulderIn = hanger.widthIn * 0.42;
      const shoulderY = top - Math.min(4, drop * 0.12);
      return <g key={`hanger-${index}`} data-decor="hanger" data-hanger-kind={hanger.kind} className="vendor-decor-hanger">
        {/* Hook and hanger shoulders. */}
        <path d={`M${x(mid)} ${y(top)} v-2.2`} stroke="#6f7378" strokeWidth="1.2" fill="none" />
        <path d={`M${x(mid - shoulderIn)} ${y(shoulderY)} L${x(mid)} ${y(top - 0.6)} L${x(mid + shoulderIn)} ${y(shoulderY)}`} stroke="#9a9287" strokeWidth="1.1" fill="none" strokeLinejoin="round" />
        {hanger.kind === "trouser" ? <>
          {/* Trousers: a waistband and two narrow legs with a gap between them. */}
          <rect x={x(left + hanger.widthIn * 0.2)} y={y(shoulderY)} width={hanger.widthIn * 0.6 * SCALE} height={5 * SCALE} fill={color} fillOpacity="0.95" stroke="#7c7468" strokeWidth="0.45" />
          {[0, 1].map((leg) => <rect key={leg} x={x(left + hanger.widthIn * (0.22 + leg * 0.33))} y={y(shoulderY - 5)} width={hanger.widthIn * 0.24 * SCALE} height={(drop - 5) * SCALE} fill={color} fillOpacity="0.95" stroke="#7c7468" strokeWidth="0.45" />)}
        </> : <>
          {/* Shirt/dress/coat: shoulders, then a body that widens slightly or stays straight. */}
          <path d={`M${x(mid - shoulderIn)} ${y(shoulderY)} L${x(mid - shoulderIn * 0.62)} ${y(bottom)} L${x(mid + shoulderIn * 0.62)} ${y(bottom)} L${x(mid + shoulderIn)} ${y(shoulderY)} Z`}
            fill={color} fillOpacity="0.95" stroke="#7c7468" strokeWidth="0.5" strokeLinejoin="round" />
          {/* Collar. */}
          <path d={`M${x(mid - shoulderIn * 0.34)} ${y(shoulderY)} L${x(mid)} ${y(shoulderY - 3.4)} L${x(mid + shoulderIn * 0.34)} ${y(shoulderY)}`} fill="none" stroke="#8f877b" strokeWidth="0.8" />
          {/* A hem line keeps a long dress from reading as one flat shape. */}
          {(hanger.kind === "dress" || hanger.kind === "coat") && <line x1={x(mid - shoulderIn * 0.62)} x2={x(mid + shoulderIn * 0.62)} y1={y(bottom + 1.2)} y2={y(bottom + 1.2)} stroke="#7c7468" strokeWidth="0.5" strokeOpacity="0.55" />}
        </>}
      </g>;
    })}
    {decor.folded.map((stack, index) => {
      const left = bayLeftIn + stack.leftIn;
      const layers = stack.stackIn;
      const layerHeightIn = 1.1;
      return <g key={`folded-${index}`} data-decor="folded">
        {Array.from({ length: layers }, (_, layer) => <rect key={layer}
          x={x(left)} y={y(stack.shelfBottomIn + 0.75 + layerHeightIn * (layer + 1) + layer * 0.12)}
          width={stack.widthIn * 0.92 * SCALE} height={layerHeightIn * SCALE}
          fill={STUDIO_DECOR_FABRIC_HEX[(stack.hueIndex + layer) % STUDIO_DECOR_FABRIC_HEX.length]}
          stroke="#8e8576" strokeWidth="0.3" />)}
      </g>;
    })}
    {decor.shoes.map((shoe, index) => {
      const left = bayLeftIn + shoe.leftIn;
      const base = STUDIO_DECOR_SHOE_HEX[shoe.hueIndex % STUDIO_DECOR_SHOE_HEX.length];
      // A shoe board is drawn at its illustrative pitch: the pair reads as a tapered side profile.
      // The pair rests on its own board, so its foot sits at the shelf's elevation plus the sourced
      // board thickness — never at a height of its own.
      const footIn = shoe.shelfBottomIn + STUDIO_DECOR_SHOE_BOARD_IN;
      return <g key={`shoe-${index}`} data-decor="shoe" data-shelf-bottom={shoe.shelfBottomIn}>
        {[0, 1].map((pair) => <path key={pair}
          d={`M${x(left + pair * shoe.widthIn * 0.52)} ${y(footIn)} l${shoe.widthIn * SCALE * 0.44} 0 l0 ${-shoe.heightIn * SCALE * 0.55} l${-shoe.widthIn * SCALE * 0.22} 0 Z`}
          fill={base} stroke="#3d362d" strokeWidth="0.5" strokeLinejoin="round" />)}
      </g>;
    })}
  </g>;
}

/**
 * Front view of one room wall drawn from the design state: uprights, towers, every placed part at its height from the floor,
 * and dimension lines (tower widths, used vs wall length, upright height, room height). Illustrative planning view, not an installation drawing.
 *
 * `decor` is presentation only: hanging clothes, folded stacks and shoes are drawn over the tower
 * but are not parts, so they never appear in the material reference or change a price.
 */
export function ClosetWallElevation({ design, wall, decor = false }: { design: StudioDesign; wall: StudioWall; decor?: boolean }) {
  const bays = studioBays(design, wall);
  const lengthIn = studioWallLength(design, wall);
  const roomIn = design.roomHeightIn ?? STUDIO_ROOM_HEIGHT_DEFAULT_IN;
  const panelIn = studioPanelHeight(design);
  const hangOffsetIn = studioMountOffsetIn(design);
  const panelBottomIn = hangOffsetIn;
  const panelTopIn = hangOffsetIn + panelIn;
  const bottomIn = studioFixedBottom(design) + hangOffsetIn;
  const topIn = studioFixedTop(design) + hangOffsetIn;
  const railBottomIn = studioHangRailBottomAffIn(design);
  const railSpan = studioHangRailAlongSpan(design, wall);
  const footprint = studioTowerFootprint(design, wall);
  const startIn = wall === "back" || wall === "front" ? footprint.xMin : footprint.zMin;
  const usedIn = studioWidthForWall(design, wall);
  const width = lengthIn * SCALE + MARGIN.left + MARGIN.right;
  const height = roomIn * SCALE + MARGIN.top + MARGIN.bottom;
  const x = (inch: number) => MARGIN.left + inch * SCALE;
  const y = (inchFromFloor: number) => MARGIN.top + (roomIn - inchFromFloor) * SCALE;
  const fill = finishFill(design.finish);
  let cursorIn = startIn;
  const columns = bays.map((bay) => {
    const left = cursorIn + UPRIGHT_IN;
    cursorIn = left + bay.widthIn;
    return { bay, left, right: left + bay.widthIn };
  });
  const placements = studioBasketPlacementsForWall(design, wall);
  const corners = studioCornerShelvesForWall(design, wall);
  /** Corner shelves occupy real inches of this wall, so the "used" line and any leftover both see them. */
  const cornerSpanIn = Math.round(corners.reduce((sum, shelf) => sum + shelf.nominalFootprintIn, 0) * 100) / 100;
  const wallDecor: StudioDecorBay[] = decor ? studioWallDecor(design, wall) : [];
  const dimY = y(0) + 18;
  const totalY = y(0) + 44;

  return <svg role="img" aria-label={`${wallTitles[wall]} elevation: ${bays.length} tower${bays.length === 1 ? "" : "s"}, ${inches(usedIn)} of ${inches(lengthIn)} used, ${inches(roomIn)} room height`}
    viewBox={`0 0 ${width} ${height}`} className="h-full w-full" preserveAspectRatio="xMidYMid meet" data-testid="closet-wall-elevation" data-wall={wall}>
    <rect x="0" y="0" width={width} height={height} fill="#f4f1ea" />
    <text x={MARGIN.left} y="18" fontSize="12" fontWeight="700" fill="#4b4338">{wallTitles[wall]} · front view</text>
    {/* Room height line and wall */}
    <rect x={x(0)} y={y(roomIn)} width={lengthIn * SCALE} height={roomIn * SCALE} fill="#fbfaf7" stroke="#cfc6b8" />
    <line x1={x(0)} x2={x(lengthIn)} y1={y(roomIn)} y2={y(roomIn)} stroke="#9a8f80" strokeDasharray="6 4" />
    <text x={x(lengthIn) + 6} y={y(roomIn) + 4} fontSize="10" fill="#6d6458">ceiling</text>
    <line x1={x(0) - 46} x2={x(0) - 46} y1={y(0)} y2={y(roomIn)} stroke="#6d6458" />
    <line x1={x(0) - 50} x2={x(0) - 42} y1={y(0)} y2={y(0)} stroke="#6d6458" /><line x1={x(0) - 50} x2={x(0) - 42} y1={y(roomIn)} y2={y(roomIn)} stroke="#6d6458" />
    <text transform={`translate(${x(0) - 52} ${(y(0) + y(roomIn)) / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fill="#4b4338">{inches(roomIn)} room height</text>
    <line x1={x(0)} x2={x(lengthIn)} y1={y(0)} y2={y(0)} stroke="#4b4338" strokeWidth="2" />
    {!bays.length && <text x={x(lengthIn / 2)} y={y(roomIn / 2)} textAnchor="middle" fontSize="13" fill="#7a7062">No towers on this wall</text>}
    {bays.length > 0 && <>
      {/* Upright height */}
      <line x1={x(startIn) - 22} x2={x(startIn) - 22} y1={y(panelBottomIn)} y2={y(panelTopIn)} stroke="#6d6458" />
      <line x1={x(startIn) - 26} x2={x(startIn) - 18} y1={y(panelBottomIn)} y2={y(panelBottomIn)} stroke="#6d6458" /><line x1={x(startIn) - 26} x2={x(startIn) - 18} y1={y(panelTopIn)} y2={y(panelTopIn)} stroke="#6d6458" />
      <text transform={`translate(${x(startIn) - 28} ${(y(panelBottomIn) + y(panelTopIn)) / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fill="#4b4338">{inches(panelIn)} upright</text>
      {/* Uprights */}
      {[startIn, ...columns.map((column) => column.right)].map((at, index, all) => {
        if (index === 0 && studioOmitsCornerUpright(design, wall, "start")) return null;
        if (index === all.length - 1 && studioOmitsCornerUpright(design, wall, "end")) return null;
        const upright = studioUprightGeometry(design, index, wall);
        return <rect key={`upright-${index}`} data-partition-code={upright.code} x={x(at)} y={y(upright.topAffIn)} width={UPRIGHT_IN * SCALE} height={upright.heightIn * SCALE} fill={fill} stroke="#8e8576" strokeWidth="0.8" />;
      })}
      {design.mount !== "cleat" && <g data-testid="elevation-wall-track">
        <rect x={x(railSpan.startIn)} y={y(railBottomIn + 1.15)} width={Math.max(railSpan.widthIn, 12) * SCALE} height={1.15 * SCALE} fill="#9aa3a8" stroke="#5f676c" strokeWidth="0.6" />
        <rect x={x(railSpan.startIn)} y={y(railBottomIn + 1.5)} width={Math.max(railSpan.widthIn, 12) * SCALE} height={0.35 * SCALE} fill="#d5dbe0" stroke="#8b9398" strokeWidth="0.5" />
        <text x={x(railSpan.startIn)} y={y(railBottomIn + 1.7) - 4} fontSize="9" fill="#5f676c">CLOzX wall track + cover · rail bottom {railBottomIn}″</text>
      </g>}
      {design.mount === "cleat" && <g data-testid="elevation-wall-cleat">
        <rect x={x(startIn)} y={y(panelIn)} width={Math.max(usedIn, 12) * SCALE} height={CLOZX_CLEAT_WIDTH_IN * SCALE} fill="#cfc6b8" stroke="#8e8576" strokeWidth="0.6" />
        <text x={x(startIn)} y={y(panelIn) - 4} fontSize="9" fill="#5f676c">CLOzX wall cleat · 3.75″ · 2 RTA cams</text>
      </g>}
      {studioWallPartitionCodes(design, wall).some((code) => code === "P_96") && design.mount !== "hanging" && <g data-testid="elevation-toe-kick">
        <rect x={x(startIn)} y={y(CLOZX_TOE_KICK_HEIGHT_IN)} width={Math.max(usedIn, 12) * SCALE} height={CLOZX_TOE_KICK_HEIGHT_IN * SCALE} fill={fill} stroke="#8e8576" strokeWidth="0.6" />
        <text x={x(startIn)} y={y(0) + 12} fontSize="9" fill="#5f676c">3.75″ finished toe kick</text>
      </g>}
      {columns.map(({ bay, left, right }, index) => {
        const bayOffset = studioBayMountOffsetIn(design, index, wall);
        const bayBottom = studioBayOpeningFixedBottom(design, index, wall) + bayOffset;
        const bayTop = studioBayOpeningFixedTop(design, index, wall) + bayOffset;
        const bayFrame = studioBayFrame(design, index, wall);
        return <g key={bay.id} data-testid={`elevation-tower-${index + 1}`}>
        <rect x={x(left)} y={y(bayFrame.topAffIn)} width={bay.widthIn * SCALE} height={bayFrame.heightIn * SCALE} fill="#fffdf9" fillOpacity="0.55" stroke="#d6cdbf" strokeWidth="0.6" />
        <rect x={x(left)} y={y(bayBottom + UPRIGHT_IN)} width={bay.widthIn * SCALE} height={UPRIGHT_IN * SCALE} fill={fill} stroke="#8e8576" strokeWidth="0.8" />
        <rect x={x(left)} y={y(bayTop + UPRIGHT_IN)} width={bay.widthIn * SCALE} height={UPRIGHT_IN * SCALE} fill={fill} stroke="#8e8576" strokeWidth="0.8" />
        {/* Presentation only: clothes, folded stacks and shoes sit behind the dimension labels. */}
        {decor && wallDecor[index] && <DecorElevation bayLeftIn={left} decor={wallDecor[index]} x={x} y={y} />}
        {bay.items.map((item) => {
          const itemHeight = studioItemHeight(item.kind);
          const itemBottomIn = item.bottomIn + bayOffset;
          const label = <text x={x(left + bay.widthIn / 2)} y={y(itemBottomIn + itemHeight) - 3} textAnchor="middle" fontSize="10" fontWeight="600" fill="#3d362d" style={halo}>{inches(item.bottomIn)}</text>;
          if (item.kind === "rod") return <g key={item.id} data-item={item.kind}>
            <line x1={x(left) + 3} x2={x(left + bay.widthIn) - 3} y1={y(itemBottomIn)} y2={y(itemBottomIn)} stroke="#8c8f94" strokeWidth="3" strokeLinecap="round" />
            <circle cx={x(left) + 4} cy={y(itemBottomIn)} r="2.5" fill="#6f7378" /><circle cx={x(left + bay.widthIn) - 4} cy={y(itemBottomIn)} r="2.5" fill="#6f7378" />{label}
          </g>;
          if (item.kind === "shelf") return <g key={item.id} data-item={item.kind}><rect x={x(left)} y={y(itemBottomIn + itemHeight)} width={bay.widthIn * SCALE} height={Math.max(2.5, itemHeight * SCALE)} fill={fill} stroke="#8e8576" strokeWidth="0.8" />{label}</g>;
          if (item.kind === "drawer") {
            const faceWidth = bay.widthIn - 0.3;
            const frame = closetDlShakerMembers(faceWidth, itemHeight);
            const outerX = x(left) + 1;
            const outerY = y(itemBottomIn + itemHeight);
            const outerW = bay.widthIn * SCALE - 2;
            const outerH = itemHeight * SCALE;
            const insetX = frame.stileIn * SCALE;
            const insetY = frame.railIn * SCALE;
            return <g key={item.id} data-item={item.kind} data-shaker-frame={frame.railIn} data-slab-front={frame.slab ? "true" : undefined}>
              <rect x={outerX} y={outerY} width={outerW} height={outerH} fill={fill} stroke="#4c291f" strokeWidth="1" strokeLinejoin="miter" />
              {!frame.slab && <rect x={outerX + insetX} y={outerY + insetY} width={Math.max(1, outerW - insetX * 2)} height={Math.max(1, outerH - insetY * 2)} fill="#5c382c" stroke="#4c291f" strokeWidth="0.6" strokeLinejoin="miter" />}
              {label}
            </g>;
          }
          return <g key={item.id} data-item={item.kind}><rect x={x(left) + 1} y={y(itemBottomIn + itemHeight)} width={bay.widthIn * SCALE - 2} height={itemHeight * SCALE} fill="#e9dcc7" fillOpacity="0.7" stroke="#8e8576" strokeDasharray="4 3" strokeWidth="1" /><line x1={x(left) + 1} x2={x(left + bay.widthIn) - 1} y1={y(itemBottomIn)} y2={y(itemBottomIn + itemHeight)} stroke="#8e8576" strokeWidth="1.2" />{label}</g>;
        })}
        {placements.filter((placement) => placement.bayId === bay.id).map((placement) => <g key={placement.id} data-item="basket"><rect x={x(left) + 2} y={y(placement.bottomIn + bayOffset + placement.nominalHeightIn)} width={bay.widthIn * SCALE - 4} height={placement.nominalHeightIn * SCALE} fill={STUDIO_BASKET_LINER_PLACEHOLDER_HEX} fillOpacity="1" stroke={STUDIO_BASKET_FRAME_HEX} strokeWidth="1.6" /><text x={x(left + bay.widthIn / 2)} y={y(placement.bottomIn + bayOffset + placement.nominalHeightIn) - 3} textAnchor="middle" fontSize="10" fontWeight="600" fill="#3d362d" style={halo}>{inches(placement.bottomIn)}</text></g>)}
        {bay.doors && (() => {
          const doorCount = studioDoorCountForWidth(bay.widthIn);
          const doorHeight = studioBayDoorHeightIn(design, bay, index, wall);
          const doorBottom = studioBayDoorBottomIn(design, bay, index, wall) + bayOffset;
          const gap = doorCount === 2 ? 0.35 : 0.12;
          const doorWidth = (bay.widthIn - gap * (doorCount - 1)) / doorCount;
          return <g data-testid={`elevation-doors-${index + 1}`} data-door-count={doorCount}>
            {Array.from({ length: doorCount }, (_, doorIndex) => {
              const doorLeft = left + doorIndex * (doorWidth + gap);
              return <g key={`door-${doorIndex}`}>
                <rect x={x(doorLeft)} y={y(doorBottom + doorHeight)} width={doorWidth * SCALE} height={doorHeight * SCALE} fill={fill} fillOpacity="0.82" stroke="#4c291f" strokeWidth="1" />
                <circle cx={x(doorLeft + (doorIndex === 0 && doorCount === 2 ? doorWidth - 1.4 : 1.4))} cy={y(doorBottom + doorHeight / 2)} r="1.6" fill="#c4b49a" />
              </g>;
            })}
          </g>;
        })()}
        {/* Tower width dimension */}
        <line x1={x(left)} x2={x(left + bay.widthIn)} y1={dimY} y2={dimY} stroke="#6d6458" />
        <line x1={x(left)} x2={x(left)} y1={dimY - 4} y2={dimY + 4} stroke="#6d6458" /><line x1={x(left + bay.widthIn)} x2={x(left + bay.widthIn)} y1={dimY - 4} y2={dimY + 4} stroke="#6d6458" />
        <text x={x(left + bay.widthIn / 2)} y={dimY + 15} textAnchor="middle" fontSize="11" fill="#3d362d">{inches(bay.widthIn)}{bay.stockWidthIn ? ` (cut from ${inches(bay.stockWidthIn)})` : ""}</text>
      </g>;
      })}
      {corners.length > 0 && null}
      {/* Total used vs wall length. A side run starts at `startIn`, and the shared-corner offset and
          the corner shelves are accounted for separately rather than reported as planning gaps. */}
      <line x1={x(startIn)} x2={x(startIn + usedIn)} y1={totalY} y2={totalY} stroke="#4b4338" />
      <line x1={x(startIn)} x2={x(startIn)} y1={totalY - 5} y2={totalY + 5} stroke="#4b4338" /><line x1={x(startIn + usedIn)} x2={x(startIn + usedIn)} y1={totalY - 5} y2={totalY + 5} stroke="#4b4338" />
      <text x={x(startIn + usedIn / 2)} y={totalY + 16} textAnchor="middle" fontSize="11" fontWeight="700" fill="#3d362d">{inches(usedIn)} of towers · {inches(lengthIn)} wall{cornerSpanIn > 0 ? ` · ${inches(cornerSpanIn)} corner shelf` : startIn > 0 ? ` · ${inches(startIn)} shared corner` : ""}</text>
      {/* An unused span is stated, never left to look like a drawing mistake. The corner end of a
          wall is either closed by a 29.5 in corner shelf or by the shared geometry the back run
          occupies — never both — so it is counted once, alongside the tower run itself. */}
      {(() => {
        const cornerEndIn = Math.max(startIn, cornerSpanIn);
        const unusedIn = Math.round((lengthIn - cornerEndIn - usedIn) * 100) / 100;
        if (unusedIn <= UPRIGHT_IN + 0.01) return null;
        return <text x={x(lengthIn - unusedIn / 2)} y={totalY + 29} textAnchor="middle" fontSize="10" fill="#8a5a2b" data-testid="elevation-leftover">{inches(unusedIn)} unused: no further sourced width fits</text>;
      })()}
    </>}
  </svg>;
}
