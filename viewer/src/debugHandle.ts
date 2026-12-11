import { setMaterialBasesVisible } from "./setOutfit.ts";
import type { createStudio } from "./studio.ts";

type Studio = Awaited<ReturnType<typeof createStudio>>;

const baseOf = (name = "") =>
  name.replace(/\s*\(Instance\)\s*$/i, "").replace(/\s*\(Outline\)\s*$/i, "");

declare global {
  interface Window {
    sylvia: any;
  }
}

/**
 * Dev-only control surface (`window.sylvia`) used by the MCP server.
 * Never mounted in a production build.
 */
export function mountDebugHandle({ studio }: { studio: Studio }) {
  if (!import.meta.env.DEV) return;

  const materials = () => {
    const found: { name: string; material: string; visible: boolean }[] = [];
    studio.vrm.scene.traverse((object) => {
      const mesh = object as { material?: any };
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of mats) {
        if (!material?.name || /\(Outline\)$/i.test(material.name)) continue;
        if (found.some((entry) => entry.name === material.name)) continue;
        found.push({
          name: material.name,
          material: baseOf(material.name),
          visible: material.visible !== false,
        });
      }
    });
    return found;
  };

  window.sylvia = {
    studio,
    ready: true,
    materials,
    setVisible(names: string | string[], visible: boolean) {
      const wanted = ([] as string[]).concat(names ?? []);
      setMaterialBasesVisible(studio.vrm.scene, wanted, visible);
      return materials()
        .filter((entry) => wanted.includes(entry.material) || wanted.includes(entry.name))
        .map((entry) => entry.material);
    },
    play(clip: string) {
      return studio.playAnimation(clip, { loop: true });
    },
    pause(paused: boolean) {
      studio.setPaused(Boolean(paused));
      return Boolean(paused);
    },
    setControl(id: string, value: unknown) {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (!el) return null;
      if (el.type === "checkbox") el.checked = Boolean(value);
      else el.value = String(value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return el.type === "checkbox" ? el.checked : el.value;
    },
    ascii(patch: Record<string, any> = {}) {
      const map: Record<string, string> = {
        enabled: "ascii-mode",
        cell: "ascii-columns",
        color: "ascii-color",
        edges: "ascii-edges",
        autoLevels: "ascii-auto-levels",
        edge: "ascii-edge",
        exposure: "ascii-exposure",
        ramp: "ascii-ramp",
        invert: "ascii-invert",
        tall: "ascii-tall",
        dither: "ascii-dither",
        crt: "ascii-crt",
        vignette: "ascii-vignette",
      };
      for (const [key, id] of Object.entries(map)) {
        if (patch[key] != null) this.setControl(id, patch[key]);
      }
      return {
        enabled: (document.getElementById("ascii-mode") as HTMLInputElement | null)?.checked,
        cell: Number((document.getElementById("ascii-columns") as HTMLInputElement | null)?.value),
        color: (document.getElementById("ascii-color") as HTMLInputElement | null)?.checked,
        edges: (document.getElementById("ascii-edges") as HTMLInputElement | null)?.checked,
        autoLevels: (document.getElementById("ascii-auto-levels") as HTMLInputElement | null)?.checked,
        edge: Number((document.getElementById("ascii-edge") as HTMLInputElement | null)?.value),
        exposure: Number((document.getElementById("ascii-exposure") as HTMLInputElement | null)?.value),
        ramp: Number((document.getElementById("ascii-ramp") as HTMLInputElement | null)?.value),
        invert: (document.getElementById("ascii-invert") as HTMLInputElement | null)?.checked,
        tall: (document.getElementById("ascii-tall") as HTMLInputElement | null)?.checked,
        dither: (document.getElementById("ascii-dither") as HTMLInputElement | null)?.checked,
        crt: (document.getElementById("ascii-crt") as HTMLInputElement | null)?.checked,
        vignette: (document.getElementById("ascii-vignette") as HTMLInputElement | null)?.checked,
      };
    },
    look(name?: string) {
      const el = document.getElementById("grade-look") as HTMLSelectElement | null;
      if (name) this.setControl("grade-look", name);
      return el?.value ?? null;
    },
    camera(name?: string) {
      const el = document.getElementById("camera-preset") as HTMLSelectElement | null;
      if (name) this.setControl("camera-preset", name);
      return el?.value ?? null;
    },
    output(mode?: string) {
      const modes: Record<string, string | null> = { off: null, ascii: "ascii-mode", halftone: "halftone-mode", palette: "palette-mode", glyph: "glyph-mode" };
      if (mode != null && mode in modes) {
        for (const id of ["ascii-mode", "halftone-mode", "palette-mode", "glyph-mode"]) {
          this.setControl(id, modes[mode] === id);
        }
      }
      return {
        ascii: (document.getElementById("ascii-mode") as HTMLInputElement | null)?.checked,
        halftone: (document.getElementById("halftone-mode") as HTMLInputElement | null)?.checked,
        palette: (document.getElementById("palette-mode") as HTMLInputElement | null)?.checked,
        glyph: (document.getElementById("glyph-mode") as HTMLInputElement | null)?.checked,
      };
    },
    expression(name?: string | null, weight?: number, opts?: { duration?: number; durationMs?: number }) {
      if (name == null) {
        return {
          expressions: studio.listExpressions().map((n) => ({ name: n, weight: studio.getExpression(n) })),
        };
      }
      const duration = opts?.durationMs ?? opts?.duration ?? null;
      const ok = duration != null
        ? studio.triggerExpression(name, weight ?? 1, { duration })
        : studio.setExpression(name, weight ?? 1);
      const canonical = studio.listExpressions().includes(name) ? name : null;
      const sel = document.getElementById("expression-name") as HTMLSelectElement | null;
      if (canonical && sel) sel.value = canonical;
      const slider = document.getElementById("expression-weight") as HTMLInputElement | null;
      if (slider && weight != null) {
        slider.value = String(Math.max(0, Math.min(1, Number(weight) || 0)));
        slider.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return { ok, name, weight: studio.getExpression(name) };
    },
    releaseExpression(name: string) {
      const ok = studio.releaseExpression(name);
      return { ok, name, weight: studio.getExpression(name) };
    },
    companion(on?: boolean) {
      if (on != null) {
        document.querySelector(`[data-tab="${on ? "companion" : "stage"}"]`)?.dispatchEvent(new Event("click"));
      }
      const frame = document.getElementById("companion-frame");
      const rect = frame && !frame.hidden ? frame.getBoundingClientRect() : null;
      return {
        view: (document.querySelector(".tab-btn.is-active") as HTMLElement | null)?.dataset.tab ?? null,
        frameVisible: Boolean(frame && !frame.hidden),
        frame: rect ? { x: rect.x, y: rect.y, w: rect.width, h: rect.height } : null,
      };
    },
    speak(text?: string | null) {
      if (text != null) {
        const ta = document.getElementById("speech-text") as HTMLTextAreaElement | null;
        if (ta) ta.value = String(text);
        (document.getElementById("speech-speak") as HTMLElement | null)?.click();
      }
      return {
        speaking: studio.speaking,
        mouth: studio.mouthWeights,
        caption: document.getElementById("companion-caption")?.textContent ?? "",
      };
    },
    stopSpeaking() {
      (document.getElementById("speech-stop") as HTMLElement | null)?.click();
      return { speaking: studio.speaking, mouth: studio.mouthWeights };
    },
    wuwa(on?: boolean) {
      const el = document.getElementById("wuwa-mode") as HTMLInputElement | null;
      if (el && on != null) this.setControl("wuwa-mode", Boolean(on));
      return { enabled: el?.checked };
    },
    light(patch: Record<string, any> = {}) {
      if (patch.rig != null) this.setControl("light-rig", patch.rig);
      for (const [key, id] of Object.entries({
        key: "light-key",
        fill: "light-fill",
        rim: "light-rim",
        warmth: "light-warmth",
      })) {
        if (patch[key] != null) this.setControl(id, patch[key]);
      }
      if (patch.target != null) this.setControl("light-target", patch.target);
      if (patch.azimuth != null) this.setControl("light-azimuth", patch.azimuth);
      if (patch.elevation != null) this.setControl("light-elevation", patch.elevation);
      const read = (id: string) => document.getElementById(id) as HTMLInputElement | null;
      return {
        rig: read("light-rig")?.value,
        target: read("light-target")?.value,
        azimuth: Number(read("light-azimuth")?.value),
        elevation: Number(read("light-elevation")?.value),
        key: Number(read("light-key")?.value),
        fill: Number(read("light-fill")?.value),
        rim: Number(read("light-rim")?.value),
        warmth: Number(read("light-warmth")?.value),
      };
    },
    animations() {
      return [...document.querySelectorAll("#animation-select option")].map(
        (option) => (option as HTMLOptionElement).value
      ).filter(Boolean);
    },
    status() {
      const list = materials();
      return {
        ready: true,
        paused: studio.paused,
        clip:
          (document.getElementById("animation-select") as HTMLSelectElement | null)?.value ||
          studio.action?.getClip?.().name ||
          null,
        materials: list.length,
        hidden: list.filter((entry) => !entry.visible).length,
        outfit: studio.wardrobeCtl.getSelection(),
      };
    },
  };
}
