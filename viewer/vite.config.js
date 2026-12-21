import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const dir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(dir, "..");

export default defineConfig({
  root: dir,
  resolve: {
    alias: {
      "@textures": path.resolve(repoRoot, "textures"),
    },
  },
  base: "./",
  server: {
    port: 3000,
    strictPort: true,
    host: "0.0.0.0",
    allowedHosts: true,
    hmr: process.env.DISABLE_HMR !== "true",
    watch: process.env.DISABLE_HMR === "true" ? null : { ignored: ["**/out/**"] },
    fs: {
      allow: [repoRoot],
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/_ref/**"],
    },
  },
  plugins: [
    {
      name: "copy-textures-build",
      writeBundle() {
        const src = path.join(repoRoot, "textures");
        const dest = path.join(dir, "dist", "textures");
        if (fs.existsSync(src)) fs.cpSync(src, dest, { recursive: true });
        const modelSrc = path.join(repoRoot, "model");
        const modelDest = path.join(dir, "dist", "model");
        if (fs.existsSync(modelSrc)) fs.cpSync(modelSrc, modelDest, { recursive: true });
        for (const file of ["wardrobe.json", "syltoon.json", "ascii.json"]) {
          const fileSrc = path.join(repoRoot, file);
          if (fs.existsSync(fileSrc)) fs.copyFileSync(fileSrc, path.join(dir, "dist", file));
        }
      },
    },
    {
      name: "serve-vrm-assets",
      configureServer(server) {
        attachAssetMiddleware(server.middlewares);
      },
      configurePreviewServer(server) {
        attachAssetMiddleware(server.middlewares);
      },
    },
  ],
});

function serveAnimationsIndex(repoRoot, res, next) {
  const animDir = path.join(repoRoot, "animations");
  if (!fs.existsSync(animDir)) {
    next();
    return;
  }
  try {
    const files = fs
      .readdirSync(animDir)
      .filter((f) => f.toLowerCase().endsWith(".vrma"))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ files }));
  } catch {
    next();
  }
}

function serveModelsIndex(repoRoot, res, next) {
  const modelDir = path.join(repoRoot, "model");
  if (!fs.existsSync(modelDir)) {
    next();
    return;
  }
  try {
    const files = fs
      .readdirSync(modelDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".vrm"))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const wardrobe = JSON.parse(fs.readFileSync(path.join(repoRoot, "wardrobe.json"), "utf8"));
    const configuredModel = path.basename(wardrobe.model ?? "");
    const defaultModel = files.includes(configuredModel) ? configuredModel : files[0];
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ files, defaultModel }));
  } catch {
    next();
  }
}

function attachAssetMiddleware(middlewares) {
  middlewares.use((req, res, next) => {
    const raw = req.url?.split("?")[0] ?? "";
    if (raw === "/model/index.json") {
      serveModelsIndex(repoRoot, res, next);
      return;
    }
    if (raw === "/animations/index.json") {
      serveAnimationsIndex(repoRoot, res, next);
      return;
    }
    if (
      raw !== "/wardrobe.json" &&
      raw !== "/syltoon.json" &&
      raw !== "/ascii.json" &&
      !raw.startsWith("/model/") &&
      !raw.startsWith("/animations/") &&
      !raw.startsWith("/textures/")
    ) {
      next();
      return;
    }
    const rel = decodeURIComponent(raw.slice(1));
    const filePath = path.resolve(repoRoot, rel);
    const rootWithSep = repoRoot + path.sep;
    if (filePath !== repoRoot && !filePath.startsWith(rootWithSep)) {
      res.statusCode = 403;
      res.end();
      return;
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.statusCode = 404;
      res.end();
      return;
    }
    const stat = fs.statSync(filePath);
    res.setHeader("Content-Length", stat.size);
    if (raw.endsWith(".json")) {
      res.setHeader("Cache-Control", "no-cache");
    } else {
      res.setHeader("Cache-Control", "public, max-age=60");
    }
    if (raw.endsWith(".vrm") || raw.endsWith(".vrma")) {
      res.setHeader("Content-Type", "model/gltf-binary");
    } else if (raw.endsWith(".webp")) {
      res.setHeader("Content-Type", "image/webp");
    } else if (raw.endsWith(".png")) {
      res.setHeader("Content-Type", "image/png");
    } else if (raw.endsWith(".jpg") || raw.endsWith(".jpeg")) {
      res.setHeader("Content-Type", "image/jpeg");
    } else if (raw.endsWith(".json")) {
      res.setHeader("Content-Type", "application/json");
    }
    fs.createReadStream(filePath).pipe(res);
  });
}
