import type * as THREE from "three";

/** Load a texture, retrying transient network failures (e.g. a flaky dev proxy). */
export async function loadTexture(loader: THREE.TextureLoader, url: string, attempts = 3) {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await loader.loadAsync(url);
    } catch (err) {
      lastError = err;
      if (attempt < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}
