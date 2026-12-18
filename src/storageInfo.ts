// Small helpers to ask the browser how much storage the app may use.
// No libraries needed. Not used anywhere yet.
//
// "usage" = bytes this site uses now (caches, IndexedDB, ...).
// "quota" = roughly how many bytes the browser lets this site use.
// Both are estimates: browsers round or limit them on purpose.

export interface StorageInfo {
  usage: number | null;     // null = the browser could not tell us
  quota: number | null;
  persisted: boolean | null; // true = browser promised not to delete our data automatically
  supported: boolean;       // false = no navigator.storage at all (old browser)
}

export async function getStorageInfo(): Promise<StorageInfo> {
  const info: StorageInfo = { usage: null, quota: null, persisted: null, supported: false };
  // navigator.storage only exists in secure contexts (https or localhost).
  const storage = typeof navigator !== "undefined" ? navigator.storage : undefined;
  if (!storage) return info;
  info.supported = true;

  // Each call is wrapped separately so one failing does not hide the other.
  try {
    if (storage.estimate) {
      const est = await storage.estimate();
      info.usage = typeof est.usage === "number" ? est.usage : null;
      info.quota = typeof est.quota === "number" ? est.quota : null;
    }
  } catch {
    // leave as null
  }
  try {
    if (storage.persisted) info.persisted = await storage.persisted();
  } catch {
    // leave as null
  }
  return info;
}

// Asks the browser to keep our data even when disk space is low.
// The browser may say no (Chrome decides on its own, Firefox shows a prompt).
// Returns true only if persistence is granted; false if refused or unsupported.
export async function requestPersistence(): Promise<boolean> {
  try {
    const storage = typeof navigator !== "undefined" ? navigator.storage : undefined;
    if (!storage || !storage.persist) return false;
    if (storage.persisted && (await storage.persisted())) return true; // already granted
    return await storage.persist();
  } catch {
    return false;
  }
}
