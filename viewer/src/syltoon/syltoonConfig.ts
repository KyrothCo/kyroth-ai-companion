// Resolves syltoon.json into the uniform values for one material.
// Shape: { defaults, materials: [{ match, values }], presets: { name: values } }

export type SylToonRule = { match?: string | RegExp; values?: Record<string, unknown> };

export type SylToonPreset = Record<string, unknown> & { materials?: SylToonRule[] };

export type SylToonConfig = {
  defaults?: Record<string, unknown>;
  materials?: SylToonRule[];
  presets?: Record<string, SylToonPreset>;
  startPreset?: string;
  outline?: Record<string, unknown>;
  specular?: { fromAlbedo?: boolean; strength?: number; channel?: string; invert?: boolean };
  [key: string]: unknown;
};

type Selection = { preset?: string; materialName?: string };

function matches(pattern: string | RegExp | undefined, name: string | undefined) {
  if (!pattern || !name) return false;
  if (pattern instanceof RegExp) return pattern.test(name);
  const text = String(pattern);
  if (text.includes("|")) return new RegExp(text, "i").test(name);
  return name.toLowerCase().includes(text.toLowerCase());
}

export function resolveSylToonValues(
  config: SylToonConfig | null | undefined,
  selection: Selection = {}
): Record<string, unknown> {
  const { preset, materialName } = selection;
  const values: Record<string, unknown> = { ...(config?.defaults ?? {}) };

  const presetValues = preset ? config?.presets?.[preset] : null;
  if (presetValues) {
    const { materials: presetRules, ...presetUniforms } = presetValues;
    Object.assign(values, presetUniforms);
    for (const rule of presetRules ?? []) {
      if (!matches(rule?.match, materialName)) continue;
      Object.assign(values, rule.values ?? {});
    }
  }

  for (const rule of config?.materials ?? []) {
    if (!matches(rule?.match, materialName)) continue;
    Object.assign(values, rule.values ?? {});
  }

  return values;
}

export function listSylToonPresets(config: SylToonConfig | null | undefined) {
  return Object.keys(config?.presets ?? {});
}
