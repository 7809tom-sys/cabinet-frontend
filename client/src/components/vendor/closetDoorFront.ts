import * as THREE from "three";
import { clozxDoorStyleSpec, studioDrawerFrontIsSlab, studioGrainForFront } from "@/lib/clozxStudioRules";
import { createClosetDlShakerFront } from "./closetShakerFront";

const IN = 1 / 12;

function grainMaterial(finishHex: string, role: "door" | "drawer") {
  const material = new THREE.MeshStandardMaterial({ color: finishHex, roughness: 0.55, metalness: 0.02 });
  material.toneMapped = false;
  material.userData = { closetGrain: studioGrainForFront(role), grainAxis: studioGrainForFront(role) };
  return material;
}

/** Closet door or drawer front for one of the five Quest CLOzX catalog styles. */
export function createClozxCatalogFront(
  widthIn: number,
  heightIn: number,
  finishHex: string,
  doorStyle: string | undefined,
  role: "door" | "drawer",
) {
  const spec = clozxDoorStyleSpec(doorStyle);
  const aluminum = spec.id.startsWith("aluminum");
  const slab = role === "drawer" ? studioDrawerFrontIsSlab(spec.id, heightIn) : spec.id === "quest-pure";
  if (!aluminum && !slab && (spec.id === "quest-profile" || spec.id === "quest-profile-slim")) {
    const front = createClosetDlShakerFront(widthIn, heightIn, finishHex, role);
    front.userData = {
      ...front.userData,
      clozxDoorStyle: spec.id,
      closetGrain: studioGrainForFront(role),
      coreThicknessIn: spec.coreThicknessIn,
      construction: spec.construction,
    };
    return front;
  }

  const group = new THREE.Group();
  const thicknessIn = aluminum ? 0.875 : spec.coreThicknessIn;
  const material = grainMaterial(finishHex, role);
  if (aluminum) {
    const frameIn = spec.id === "aluminum-af003" ? 2.125 : 0.8125;
    const metal = new THREE.MeshStandardMaterial({ color: "#c5c9cd", metalness: 0.72, roughness: 0.28 });
    metal.toneMapped = false;
    const addBar = (w: number, h: number, x: number, y: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w * IN, h * IN, thicknessIn * IN), metal);
      mesh.position.set(x * IN, y * IN, 0);
      mesh.userData = { aluminumFrame: true, frameWidthIn: frameIn, mitered: true };
      group.add(mesh);
    };
    addBar(widthIn, frameIn, 0, heightIn / 2 - frameIn / 2);
    addBar(widthIn, frameIn, 0, -heightIn / 2 + frameIn / 2);
    addBar(frameIn, Math.max(0.2, heightIn - frameIn * 2), -widthIn / 2 + frameIn / 2, 0);
    addBar(frameIn, Math.max(0.2, heightIn - frameIn * 2), widthIn / 2 - frameIn / 2, 0);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.2, widthIn - frameIn * 2) * IN, Math.max(0.2, heightIn - frameIn * 2) * IN, 0.25 * IN),
      material,
    );
    panel.userData = { closetGrain: studioGrainForFront(role), aluminumPanel: true };
    group.add(panel);
  } else {
    const slabMesh = new THREE.Mesh(new THREE.BoxGeometry(widthIn * IN, heightIn * IN, thicknessIn * IN), material);
    slabMesh.userData = { slabFront: true, closetGrain: studioGrainForFront(role), pvcEdgebandMm: spec.id === "quest-pure" ? 1 : undefined };
    group.add(slabMesh);
  }
  group.userData = {
    clozxCatalogFront: true,
    clozxDoorStyle: spec.id,
    closetGrain: studioGrainForFront(role),
    faceRole: role,
    coreThicknessIn: spec.coreThicknessIn,
    construction: spec.construction,
  };
  return group;
}
