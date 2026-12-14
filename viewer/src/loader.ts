const root = document.getElementById("loader");
const bar = document.getElementById("loader-bar");
const label = document.getElementById("loader-label");
const retry = document.getElementById("loader-retry");
const openBtn = document.getElementById("loader-open");
const fileInput = document.getElementById("loader-file") as HTMLInputElement | null;

let retryHandler = () => window.location.reload();
retry?.addEventListener("click", () => retryHandler());

export function onOpenVrmFile(handler: (file: File) => void) {
  openBtn?.addEventListener("click", () => fileInput?.click());
  fileInput?.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    handler(file);
  });
}

export function resetLoader(text = "Opening model") {
  if (!root) return;
  root.classList.remove("done");
  bar?.classList.remove("error");
  if (bar) bar.style.width = "0%";
  if (label) label.textContent = text;
  if (retry) retry.hidden = true;
  if (openBtn) openBtn.hidden = true;
}

export function setLoader(text: string, amount = 0) {
  if (!root || root.classList.contains("done")) return;
  if (label && text) label.textContent = text;
  if (bar) bar.style.width = `${Math.max(0, Math.min(1, amount)) * 100}%`;
}

export function finishLoader() {
  if (!root) return;
  setLoader("Ready", 1);
  root.classList.add("done");
}

export function failLoader(text: string, onRetry?: () => void) {
  if (!root) return;
  root.classList.remove("done");
  if (label) label.textContent = text;
  if (bar) bar.style.width = "100%";
  bar?.classList.add("error");
  retryHandler = onRetry ?? (() => window.location.reload());
  if (retry) retry.hidden = false;
  if (openBtn) openBtn.hidden = false;
}
