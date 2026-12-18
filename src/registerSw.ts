// registerSw.ts: registers the offline service worker (production builds only).
// import.meta.env.BASE_URL is the deploy base ("/" or "/gesture-looper/"), so this works on sub-paths.

export async function registerServiceWorker(): Promise<void> {
  if (!import.meta.env.PROD) return;
  if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
  try {
    const reg = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
    });
    console.log("[sw] registered, scope", reg.scope);
    reg.addEventListener("updatefound", () => {
      const worker = reg.installing;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigator.serviceWorker.controller) {
          console.log("[sw] new version downloaded; it activates when all tabs are closed. " +
            "Run window.applyLooperUpdate() to switch now (reloads the page).");
          (window as unknown as Record<string, unknown>).applyLooperUpdate = () => {
            navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
            worker.postMessage({ type: "SKIP_WAITING" });
          };
        }
      });
    });
  } catch (err) {
    console.warn("[sw] registration failed", err);
  }
  try {
    if (navigator.storage?.persist) {
      console.log("[storage] persistent:", await navigator.storage.persist());
    }
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      console.log(`[storage] using ${((e.usage ?? 0) / 1048576).toFixed(1)} MB of ${((e.quota ?? 0) / 1048576).toFixed(0)} MB`);
    }
  } catch (err) {
    console.warn("[storage] check failed", err);
  }
}
