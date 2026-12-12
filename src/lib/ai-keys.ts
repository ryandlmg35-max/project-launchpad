const KEYS_STORAGE_KEY = "space-group-ai-keys-v1";

/**
 * Parses one or more API keys from user input or env vars.
 * Supports newline/comma/space separation AND concatenated Google keys (e.g. AQ....AQ.... or AIza...AIza...).
 */
export function parseApiKeysInput(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // Insert separator before glued Google key prefixes AQ. or AIza
  const normalized = trimmed
    .replace(/(?!^)(AQ\.[A-Za-z0-9_-]{10,})/g, "\n$1")
    .replace(/(?!^)(AIza[A-Za-z0-9_-]{10,})/g, "\n$1");

  const tokens = normalized
    .split(/[\s,;]+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 16);

  return [...new Set(tokens)];
}

export function maskApiKey(key: string): string {
  if (key.length <= 12) return "••••••••";
  return `${key.slice(0, 8)}••••${key.slice(-5)}`;
}

export function loadSavedApiKeys(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEYS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === "string" && x.length >= 16);
    }
    return [];
  } catch {
    return [];
  }
}

export function saveApiKeys(keys: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEYS_STORAGE_KEY, JSON.stringify(keys));
  } catch (err) {
    console.warn("[ai-keys] Failed to persist API keys locally:", err);
  }
}
