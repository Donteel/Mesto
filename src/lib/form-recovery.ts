import { z } from "zod";

type StorageAccess = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Snapshot = { raw: string | null; persistent: boolean };
const envelope = z.object({
  version: z.literal(1),
  base: z.string().max(120000),
  value: z.unknown(),
});

// A compact change detector, not an authorization or integrity check. Server
// revisions remain authoritative. Avoid duplicating whole product catalogues
// (including JSON escaping) in every recovery record.
export function recoveryBase(value: string) {
  let first = 2166136261;
  let second = 5381;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    first = Math.imul(first ^ code, 16777619);
    second = Math.imul(second, 33) ^ code;
  }
  return `${value.length}:${first >>> 0}:${second >>> 0}`;
}

// Whether two JSON texts hold the same data. A recovered value has the key
// order of its schema, so comparing plain text would keep a saved draft
// forever and lock the form as soon as the saved version changes elsewhere.
export function sameJson(first: string, second: string) {
  if (first === second) return true;
  try {
    return (
      JSON.stringify(JSON.parse(first), sortKeys) ===
      JSON.stringify(JSON.parse(second), sortKeys)
    );
  } catch {
    return false;
  }
}

function sortKeys(_key: string, value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)),
      )
    : value;
}

export function readRecovery<T>(
  raw: string | null,
  schema: z.ZodType<T>,
  base: string,
) {
  if (!raw || raw.length > 262144) return null;
  try {
    const parsed = envelope.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    const value = schema.safeParse(parsed.data.value);
    return value.success
      ? { value: value.data, conflict: parsed.data.base !== base }
      : null;
  } catch {
    return null;
  }
}

// sessionStorage is scoped to this tab. Keys include the account ID; no tokens,
// passwords, signed media URLs or File objects are written here.
export function createRecoveryStore(storage: () => StorageAccess) {
  const snapshots = new Map<string, Snapshot>();
  const listeners = new Map<string, Set<() => void>>();
  return {
    read(key: string): Snapshot {
      let snapshot = snapshots.get(key);
      if (!snapshot) {
        try {
          snapshot = { raw: storage().getItem(key), persistent: true };
        } catch {
          snapshot = { raw: null, persistent: false };
        }
        snapshots.set(key, snapshot);
      }
      return snapshot;
    },
    write(key: string, raw: string | null) {
      let persistent = true;
      try {
        if (raw === null) storage().removeItem(key);
        else storage().setItem(key, raw);
      } catch {
        persistent = false;
      }
      snapshots.set(key, { raw, persistent });
      listeners.get(key)?.forEach((listener) => listener());
    },
    subscribe(key: string, listener: () => void) {
      const group = listeners.get(key) ?? new Set();
      listeners.set(key, group);
      group.add(listener);
      return () => {
        group.delete(listener);
      };
    },
  };
}
