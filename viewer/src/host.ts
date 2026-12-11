export type HostConfig = {
  vrmUrl: string;
  wardrobeUrl: string;
  textureBaseUrl: string;
  animationBaseUrl: string;
  animationFiles: string[] | null;
};

type StudioLayout = {
  modelFile: string;
  animationFiles: string[] | null;
};

const WEB: HostConfig = {
  vrmUrl: "/model/Sylvia.vrm",
  wardrobeUrl: `/wardrobe.json?v=${Date.now()}`,
  textureBaseUrl: "/textures/",
  animationBaseUrl: "/animations/",
  animationFiles: null,
};

export function isTauri() {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function loadHostConfig(): Promise<HostConfig> {
  if (!isTauri()) return WEB;
  const { invoke } = await import("@tauri-apps/api/core");
  const layout = await invoke<StudioLayout>("studio_layout");
  const base = "http://sylvia.localhost";
  return {
    vrmUrl: `${base}/model/${layout.modelFile}`,
    wardrobeUrl: `${base}/wardrobe.json`,
    textureBaseUrl: `${base}/textures/`,
    animationBaseUrl: `${base}/animations/`,
    animationFiles: layout.animationFiles,
  };
}
