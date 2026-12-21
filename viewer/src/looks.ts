export type SavedLook = Record<string, unknown>;
export type LooksMap = Record<string, SavedLook>;

function cleanName(name: string): string {
  const trimmed = String(name ?? "").trim();
  if (!trimmed) throw new Error("Enter a look name.");
  if (trimmed.length > 48) throw new Error("Look name must be 48 characters or fewer.");
  return trimmed;
}

export function saveLook(
  looks: LooksMap,
  name: string,
  snapshot: SavedLook
): LooksMap {
  const key = cleanName(name);
  return { ...looks, [key]: snapshot };
}

export function updateLook(
  looks: LooksMap,
  currentName: string,
  nextName: string,
  snapshot: SavedLook
): LooksMap {
  const from = cleanName(currentName);
  if (!Object.prototype.hasOwnProperty.call(looks, from)) {
    throw new Error("Look not found.");
  }
  const to = cleanName(nextName || from);
  if (to !== from && Object.prototype.hasOwnProperty.call(looks, to)) {
    throw new Error("A look with that name already exists.");
  }
  const next: LooksMap = { ...looks };
  if (to !== from) delete next[from];
  next[to] = snapshot;
  return next;
}

export function deleteLook(looks: LooksMap, name: string): LooksMap {
  const key = cleanName(name);
  if (!Object.prototype.hasOwnProperty.call(looks, key)) {
    throw new Error("Look not found.");
  }
  const next: LooksMap = { ...looks };
  delete next[key];
  return next;
}

export function suggestedLookName(looks: LooksMap): string {
  let index = Object.keys(looks).length + 1;
  while (Object.prototype.hasOwnProperty.call(looks, `Look ${index}`)) {
    index += 1;
  }
  return `Look ${index}`;
}
