/**
 * Toggle Sylvia wardrobe by VRoid material names (multi-material SkinnedMesh).
 */

import type { Material, Mesh, Object3D } from "three";
import type { VRM } from "@pixiv/three-vrm";

export type WardrobeItem = { label?: string; materials: string[] };
export type WardrobeTextureVariant = {
  label: string;
  atelier?: boolean;
  collection?: string;
  replaces?: string;
  map: string;
  normalMap?: string;
  shadeMultiply?: string;
  matcap?: string;
  emissiveMap?: string;
  sylToon?: Record<string, number | number[]>;
  default?: boolean;
};
export type WardrobeModelConfig = {
  hiddenMaterials?: string[];
  defaultHiddenMaterials?: string[];
  textureVariants?: Record<string, WardrobeTextureVariant[]>;
  labels?: Record<string, string>;
  categories?: Record<string, string>;
};
export type WardrobeSlot = {
  label?: string;
  category?: string;
  textureVariants?: WardrobeTextureVariant[];
  control?: "select" | "toggle";
  enabledValue?: string;
  disabledValue?: string;
  items: Record<string, WardrobeItem>;
};
export type WardrobePreset = { label?: string } & Record<string, string | null | undefined>;
export type Wardrobe = {
  model?: string;
  defaultPreset?: string;
  discoveryPattern?: string;
  hiddenPattern?: string;
  models?: Record<string, WardrobeModelConfig>;
  defaultSelection?: OutfitSelection;
  slots: Record<string, WardrobeSlot>;
  presets: Record<string, WardrobePreset>;
  hiddenMaterials?: string[];
};

function materialLabel(name: string) {
  const vrmMaterial = name.match(/^N00_(\d+)(?:_(\d+))?_(.+)$/i);
  if (vrmMaterial) {
    const [, itemId, subId, rawFamily] = vrmMaterial;
    const family = rawFamily
      .replace(/_CLOTH(?:_.*)?$/i, "")
      .replace(/_MATCAP(?:_.*)?$/i, "")
      .replace(/_\d+$/, "")
      .replace(/_/g, " ")
      .trim();
    const itemSuffix = subId && subId !== "01" ? `-${subId}` : "";
    return `${family} ${itemId}${itemSuffix}`.trim();
  }
  return name
    .replace(/_(?:CLOTH|MATCAP)(?:_.*)?$/i, "")
    .replace(/_/g, " ")
    .trim();
}

function materialCategory(name: string) {
  const body = name.replace(/^N00_\d+_\d+_/i, "");
  const family = body.match(/^(Tops|Bottoms|Shoes|Onepiece)(?:_|$)/i)?.[1];
  if (family) return family;
  if (/Accessory|Glasses/i.test(body)) return "Accessories";
  return "Clothing";
}

export function discoverWardrobe(
  vrm: Pick<VRM, "scene">,
  discoveryPattern: string,
  options: WardrobeModelConfig & { hiddenPattern?: string } = {}
): Wardrobe {
  const matcher = new RegExp(discoveryPattern, "i");
  const hiddenMatcher = options.hiddenPattern ? new RegExp(options.hiddenPattern, "i") : null;
  const hiddenMaterials = new Set((options.hiddenMaterials ?? []).map(normalizeMaterialBase));
  const defaultHiddenMaterials = new Set(
    (options.defaultHiddenMaterials ?? []).map(normalizeMaterialBase)
  );
  const materials = new Map<string, { visible: boolean }>();
  forEachMaterial(vrm.scene, (material) => {
    const name = normalizeMaterialBase(material.name);
    if (!hiddenMaterials.has(name) && !hiddenMatcher?.test(name) && matcher.test(name)) {
      const entry = materials.get(name) ?? { visible: false };
      entry.visible ||= material.visible !== false && !defaultHiddenMaterials.has(name);
      materials.set(name, entry);
    }
  });
  const slots: Wardrobe["slots"] = {};
  const defaultSelection: OutfitSelection = {};
  for (const [name, material] of materials) {
    const id = `material:${name}`;
    slots[id] = {
      label: options.labels?.[name] ?? materialLabel(name),
      category: options.categories?.[name] ?? materialCategory(name),
      textureVariants: options.textureVariants?.[name] ?? [],
      control: "toggle",
      enabledValue: "visible",
      disabledValue: "hidden",
      items: {
        visible: { label: "On", materials: [name] },
        hidden: { label: "Off", materials: [] },
      },
    } as WardrobeSlot;
    defaultSelection[id] = material.visible ? "visible" : "hidden";
  }
  return {
    slots,
    presets: {},
    defaultSelection,
    hiddenPattern: options.hiddenPattern,
    hiddenMaterials: [...hiddenMaterials],
  };
}

export type OutfitSelection = Record<string, string | null>;

export type OutfitResult = {
  preset?: string;
  selection: OutfitSelection;
  materials: string[];
  warnings: string[];
};

export type WardrobeController = {
  getSelection: () => OutfitSelection;
  listPresets: () => { id: string; label: string }[];
  listSlots: () => {
    id: string;
    label: string;
    category?: string;
    textureVariants?: WardrobeTextureVariant[];
    control: "select" | "toggle";
    enabledValue?: string;
    disabledValue?: string;
    items: { id: string; label: string; materials: string[] }[];
  }[];
  applyPreset: (presetId: string) => OutfitResult & { preset: string };
  apply: (selection: OutfitSelection) => OutfitResult;
  findMatchingPreset: (selection?: OutfitSelection) => string | null;
  emptySelection: () => OutfitSelection;
  audit: () => { onModel: string[]; missing: string[] };
};

export function normalizeMaterialBase(name: string | undefined) {
  if (!name) return "";
  return name
    .replace(/\s*\(Instance\)\s*$/i, "")
    .replace(/\s*\(Outline\)\s*$/i, "");
}

export function slotKeys(wardrobe: Wardrobe) {
  return Object.keys(wardrobe.slots);
}

export function emptySelection(wardrobe: Wardrobe): OutfitSelection {
  return Object.fromEntries(slotKeys(wardrobe).map((k) => [k, null]));
}

export function allWardrobeMaterialBases(wardrobe: Wardrobe) {
  const set = new Set<string>();
  for (const slot of Object.values(wardrobe.slots)) {
    for (const item of Object.values(slot.items)) {
      for (const m of item.materials) set.add(normalizeMaterialBase(m));
    }
  }
  for (const m of wardrobe.hiddenMaterials ?? []) {
    set.add(normalizeMaterialBase(m));
  }
  return set;
}

function forEachMaterial(root: Object3D, fn: (mat: Material, obj: Mesh) => void) {
  root.traverse((obj) => {
    const mesh = obj as Mesh & { isSkinnedMesh?: boolean };
    if (!mesh.isSkinnedMesh && !mesh.isMesh) return;
    const mats: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat) fn(mat, mesh);
    }
  });
}

export function setMaterialBasesVisible(
  root: Object3D,
  baseNames: string | string[],
  visible: boolean
) {
  const want = new Set(
    (Array.isArray(baseNames) ? baseNames : [baseNames]).map(normalizeMaterialBase)
  );
  forEachMaterial(root, (mat) => {
    const base = normalizeMaterialBase(mat.name);
    if (want.has(base)) mat.visible = visible;
  });
}

export function hideAllWardrobeMaterials(root: Object3D, wardrobe: Wardrobe) {
  const bases = allWardrobeMaterialBases(wardrobe);
  const hiddenMatcher = wardrobe.hiddenPattern ? new RegExp(wardrobe.hiddenPattern, "i") : null;
  forEachMaterial(root, (mat) => {
    const base = normalizeMaterialBase(mat.name);
    if (bases.has(base)) mat.visible = false;
    if (hiddenMatcher?.test(base)) mat.visible = false;
  });
}

export function resolveSelectionToMaterialBases(selection: OutfitSelection, wardrobe: Wardrobe) {
  const show: string[] = [];
  for (const [slotKey, itemKey] of Object.entries(selection)) {
    if (itemKey == null || itemKey === "") continue;
    const slot = wardrobe.slots[slotKey];
    if (!slot) continue;
    const item = slot.items[itemKey];
    if (!item) continue;
    for (const m of item.materials) show.push(normalizeMaterialBase(m));
  }
  return show;
}

export function presetToSelection(presetId: string, wardrobe: Wardrobe): OutfitSelection {
  const preset = wardrobe.presets[presetId];
  if (!preset) throw new Error(`Unknown outfit preset: "${presetId}"`);
  const selection = emptySelection(wardrobe);
  for (const key of slotKeys(wardrobe)) {
    selection[key] = preset[key] ?? null;
  }
  return selection;
}

function selectionsEqual(a: OutfitSelection, b: OutfitSelection, keys: string[]) {
  return keys.every((k) => (a[k] ?? null) === (b[k] ?? null));
}

export function findMatchingPreset(selection: OutfitSelection, wardrobe: Wardrobe) {
  const keys = slotKeys(wardrobe);
  for (const [id, preset] of Object.entries(wardrobe.presets)) {
    const p = emptySelection(wardrobe);
    for (const key of keys) p[key] = preset[key] ?? null;
    if (selectionsEqual(selection, p, keys)) return id;
  }
  return null;
}

export function setOutfit(
  vrm: VRM | { scene: Object3D },
  outfit: OutfitSelection | string,
  wardrobe: Wardrobe
): OutfitResult {
  const root = ((vrm as VRM).scene ?? vrm) as Object3D;
  let selection: OutfitSelection;
  let presetId: string | undefined;

  if (typeof outfit === "string") {
    presetId = outfit;
    selection = presetToSelection(outfit, wardrobe);
  } else {
    selection = { ...emptySelection(wardrobe), ...outfit };
  }

  hideAllWardrobeMaterials(root, wardrobe);
  const bases = resolveSelectionToMaterialBases(selection, wardrobe);
  setMaterialBasesVisible(root, bases, true);

  return {
    preset: presetId,
    selection,
    materials: bases,
    warnings: [],
  };
}

export function listPresets(wardrobe: Wardrobe) {
  return Object.entries(wardrobe.presets).map(([id, p]) => ({
    id,
    label: p.label ?? id,
  }));
}

export function createWardrobeController(vrm: VRM, wardrobe: Wardrobe): WardrobeController {
  let current: OutfitSelection = { ...emptySelection(wardrobe), ...wardrobe.defaultSelection };

  const applyInternal = (selection: OutfitSelection) => {
    current = { ...emptySelection(wardrobe), ...selection };
    return setOutfit(vrm, current, wardrobe);
  };

  return {
    getSelection: () => ({ ...current }),
    listPresets: () => listPresets(wardrobe),
    listSlots: () =>
      Object.entries(wardrobe.slots).map(([id, slot]) => ({
        id,
        label: slot.label ?? id,
        category: slot.category,
        textureVariants: slot.textureVariants,
        control: slot.control ?? "select",
        enabledValue: slot.enabledValue,
        disabledValue: slot.disabledValue,
        items: Object.entries(slot.items).map(([itemId, item]) => ({
          id: itemId,
          label: item.label ?? itemId,
          materials: item.materials,
        })),
      })),
    applyPreset: (presetId) => {
      const selection = presetToSelection(presetId, wardrobe);
      const result = applyInternal(selection);
      return { ...result, preset: presetId };
    },
    apply: (selection) => applyInternal(selection),
    findMatchingPreset: (sel) => findMatchingPreset(sel ?? current, wardrobe),
    emptySelection: () => emptySelection(wardrobe),
    audit() {
      const bases = allWardrobeMaterialBases(wardrobe);
      const onModel = new Set<string>();
      forEachMaterial(vrm.scene, (mat) => {
        const base = normalizeMaterialBase(mat.name);
        if (bases.has(base)) onModel.add(base);
      });
      const missing = [...bases].filter((b) => !onModel.has(b));
      return { onModel: [...onModel].sort(), missing };
    },
  };
}
