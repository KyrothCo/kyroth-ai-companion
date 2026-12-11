export function formatLoadError(err: unknown) {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === "object") {
    const e = err as { message?: string; type?: string; target?: { src?: string; responseURL?: string } };
    if (e.type === "error" && e.target) {
      const url = e.target.src ?? e.target.responseURL;
      if (url) return `Network or decode failed: ${url}`;
    }
    if (e.message) return e.message;
  }
  return String(err);
}
