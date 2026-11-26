import sharp from "sharp";
import type { ThumbWidth } from "./thumb-width";

export { parseThumbWidth } from "./thumb-width";

// Published photos live in private Supabase Storage, and fetching one costs
// the server one or two extra round trips per image before the first byte.
// This process-local cache keeps recently served published images (and their
// downscaled thumbnails) in memory, so a repeat view only needs the routes'
// publication check. Asset ids are never reused, so cached bytes stay valid.
//
// Only published assets are cached here; drafts seen by their owner always go
// to Storage, and the routes recheck publication on every request.

const MAX_CACHE_BYTES = 64 * 1024 * 1024;

type State = {
  bytes: Map<string, Buffer>;
  size: number;
  pending: Map<string, Promise<Buffer | null>>;
};

const globalState = globalThis as typeof globalThis & {
  __mestoMediaMemory?: State;
};
function state(): State {
  globalState.__mestoMediaMemory ??= {
    bytes: new Map(),
    size: 0,
    pending: new Map(),
  };
  return globalState.__mestoMediaMemory;
}

export function resetMediaMemory() {
  delete globalState.__mestoMediaMemory;
}

function getBytes(key: string) {
  const { bytes } = state();
  const hit = bytes.get(key);
  if (hit) {
    bytes.delete(key);
    bytes.set(key, hit);
  }
  return hit;
}

function setBytes(key: string, value: Buffer) {
  const current = state();
  if (value.length > MAX_CACHE_BYTES / 8) return;
  const previous = current.bytes.get(key);
  if (previous) {
    current.size -= previous.length;
    current.bytes.delete(key);
  }
  current.bytes.set(key, value);
  current.size += value.length;
  while (current.size > MAX_CACHE_BYTES) {
    const [oldKey, oldValue] = current.bytes.entries().next().value!;
    current.bytes.delete(oldKey);
    current.size -= oldValue.length;
  }
}

async function once(key: string, load: () => Promise<Buffer | null>) {
  const hit = getBytes(key);
  if (hit) return hit;
  const { pending } = state();
  const running = pending.get(key);
  if (running) return running;
  const task = load()
    .then((value) => {
      if (value) setBytes(key, value);
      return value;
    })
    .finally(() => pending.delete(key));
  pending.set(key, task);
  return task;
}

/**
 * A published image, at full size or downscaled to `width`. `load` downloads
 * the original from Storage and is called only on a cache miss.
 */
export async function publishedImage(
  key: string,
  width: ThumbWidth | null,
  load: () => Promise<Buffer | null>,
): Promise<Buffer | null> {
  if (!width) return once(key, load);
  return once(`${key}@${width}`, async () => {
    const original = await once(key, load);
    if (!original) return null;
    return thumbnail(original, width);
  });
}

export async function thumbnail(original: Buffer, width: number) {
  try {
    const small = await sharp(original, { failOn: "none" })
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 78, effort: 4 })
      .toBuffer();
    return small.length < original.length ? small : original;
  } catch {
    // A file sharp cannot read is still served as stored.
    return original;
  }
}
