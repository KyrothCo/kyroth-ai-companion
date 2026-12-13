export type HostConfig = {
  vrmUrl: string;
  modelFile: string;
  modelFiles: string[];
  wardrobeUrl: string;
  textureBaseUrl: string;
  animationBaseUrl: string;
  animationFiles: string[] | null;
};

type StudioLayout = {
  modelFile: string;
  modelFiles: string[];
  animationFiles: string[] | null;
};

const WEB: HostConfig = {
  vrmUrl: "",
  modelFile: "",
  modelFiles: [],
  wardrobeUrl: `/wardrobe.json?v=${Date.now()}`,
  textureBaseUrl: "/textures/",
  animationBaseUrl: "/animations/",
  animationFiles: null,
};

export function isTauri() {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function loadHostConfig(): Promise<HostConfig> {
  if (!isTauri()) {
    let modelFiles: string[] = [];
    let defaultModel = "";
    try {
      const response = await fetch(`/model/index.json?v=${Date.now()}`);
      if (response.ok) {
        const data = (await response.json()) as { files?: unknown; defaultModel?: unknown };
        modelFiles = Array.isArray(data.files)
          ? data.files.filter(
              (name): name is string =>
                typeof name === "string" && name.toLowerCase().endsWith(".vrm"),
            )
          : [];
        defaultModel = typeof data.defaultModel === "string" && modelFiles.includes(data.defaultModel)
          ? data.defaultModel
          : modelFiles[0] ?? "";
      }
    } catch {
      // Fall back to the model path declared by the wardrobe source.
    }
    if (!defaultModel) {
      const wardrobe = await fetch(`${WEB.wardrobeUrl}`).then((response) => response.json()) as { model?: string };
      defaultModel = wardrobe.model?.split("/").pop() ?? "";
      modelFiles = defaultModel ? [defaultModel] : [];
    }
    return {
      ...WEB,
      modelFile: defaultModel,
      modelFiles,
      vrmUrl: `/model/${encodeURIComponent(defaultModel)}`,
    };
  }
  const { invoke } = await import("@tauri-apps/api/core");
  const layout = await invoke<StudioLayout>("studio_layout");
  const base = "http://sylvia.localhost";
  return {
    vrmUrl: `${base}/model/${layout.modelFile}`,
    modelFile: layout.modelFile,
    modelFiles: layout.modelFiles,
    wardrobeUrl: `${base}/wardrobe.json`,
    textureBaseUrl: `${base}/textures/`,
    animationBaseUrl: `${base}/animations/`,
    animationFiles: layout.animationFiles,
  };
}
