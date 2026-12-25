export type SylviaSettingIcon = "sparkles" | "folder" | "mic" | "activity";

export type SylviaSettingControl =
  | { kind: "value"; value: string }
  | { kind: "toggle"; on: boolean; label: string; action: "toggle-low-power" };

export type SylviaSettingRow = {
  id: "persona" | "renderer" | "model" | "voice" | "low-power";
  icon: SylviaSettingIcon;
  title: string;
  detail: string;
  control?: SylviaSettingControl;
};

export type SylviaSettingsSnapshot = {
  modelUrl: string | null;
  lowPower: boolean;
};

export type SylviaSettingsSection = {
  id: "sylvia";
  label: "Sylvia";
  keywords: string;
  rows: SylviaSettingRow[];
};

export type SylviaModelSection = {
  id: "sylvia-model";
  label: "Sylvia model";
  heading: "Sylvia model";
  keywords: string;
};

export const SYLVIA_PERSONA = { name: "Sylvia Kore", initials: "SK" } as const;

export const SYLVIA_RENDER_BUDGET = {
  targetFps: 30,
  maxDpr: 2,
  lowPowerTargetFps: 20,
  lowPowerMaxDpr: 1
} as const;

export const SYLVIA_MODEL_SECTION: SylviaModelSection = {
  id: "sylvia-model",
  label: "Sylvia model",
  heading: "Sylvia model",
  keywords: "import vrm vrma model stage asset"
};

export function sylviaModelFileName(url: string | null): string {
  if (!url) return "None loaded";
  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    // Keep raw URL when percent-encoding is incomplete.
  }
  const clean = decoded.split(/[?#]/)[0];
  return clean.split(/[\\/]/).pop() ?? clean;
}

export function resolveSylviaSettings(
  snapshot: SylviaSettingsSnapshot
): SylviaSettingsSection {
  const fps = snapshot.lowPower
    ? SYLVIA_RENDER_BUDGET.lowPowerTargetFps
    : SYLVIA_RENDER_BUDGET.targetFps;
  const maxDpr = snapshot.lowPower
    ? SYLVIA_RENDER_BUDGET.lowPowerMaxDpr
    : SYLVIA_RENDER_BUDGET.maxDpr;
  return {
    id: "sylvia",
    label: "Sylvia",
    keywords: "sylvia persona companion model renderer voice low power vrma vrm stage",
    rows: [
      {
        id: "persona",
        icon: "sparkles",
        title: "Persona",
        detail: "The Sylvia companion this client is paired with",
        control: { kind: "value", value: SYLVIA_PERSONA.name }
      },
      {
        id: "renderer",
        icon: "folder",
        title: "Renderer",
        detail: snapshot.modelUrl
          ? "three.js · three-vrm"
          : "Gradient and initials fallback"
      },
      {
        id: "model",
        icon: "folder",
        title: "Model",
        detail: sylviaModelFileName(snapshot.modelUrl)
      },
      {
        id: "voice",
        icon: "mic",
        title: "Voice",
        detail: "Lip-sync ready; TTS awaits gateway audio"
      },
      {
        id: "low-power",
        icon: "activity",
        title: "Low power",
        detail: `${fps} fps · DPR ${maxDpr}`,
        control: {
          kind: "toggle",
          on: snapshot.lowPower,
          label: "Low power rendering",
          action: "toggle-low-power"
        }
      }
    ]
  };
}
