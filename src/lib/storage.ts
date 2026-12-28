const volatileStore = new Map<string, string>();

export function readJamStorage(key: string): string | null {
  try {
    if (typeof window !== "undefined") {
      const stored = window.localStorage.getItem(key);
      if (stored !== null) return stored;
    }
  } catch { /* Fall back to in-memory state when browser storage is restricted. */ }
  return volatileStore.get(key) ?? null;
}
export function writeJamStorage(key: string, value: string): boolean {
  volatileStore.set(key, value);
  if (typeof window === "undefined") return false;
  try { window.localStorage.setItem(key, value); return true; } catch { return false; }
}
export function removeJamStorage(key: string): boolean {
  volatileStore.delete(key);
  if (typeof window === "undefined") return false;
  try { window.localStorage.removeItem(key); return true; } catch { return false; }
}
