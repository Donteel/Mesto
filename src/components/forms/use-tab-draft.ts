"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { z } from "zod";
import {
  createRecoveryStore,
  readRecovery,
  recoveryBase,
  sameJson,
} from "@/lib/form-recovery";

const store = createRecoveryStore(() => window.sessionStorage);
const serverSnapshot = () => null;

export function useTabDraft<T>(
  key: string,
  initial: T,
  schema: z.ZodType<T>,
  base = JSON.stringify(initial),
) {
  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(key, listener),
    [key],
  );
  const snapshot = useSyncExternalStore(
    subscribe,
    useCallback(() => store.read(key), [key]),
    serverSnapshot,
  );
  const baseKey = useMemo(() => recoveryBase(base), [base]);
  const recovered = useMemo(
    () => readRecovery(snapshot?.raw ?? null, schema, baseKey),
    [snapshot, schema, baseKey],
  );
  const setValue = (value: T, savedBase = base) =>
    store.write(
      key,
      sameJson(JSON.stringify(value), savedBase)
        ? null
        : JSON.stringify({
            version: 1,
            base: savedBase === base ? baseKey : recoveryBase(savedBase),
            value,
          }),
    );
  return {
    value: recovered && !recovered.conflict ? recovered.value : initial,
    conflict: Boolean(recovered?.conflict),
    unavailable: snapshot?.persistent === false,
    setValue,
    clear: () => store.write(key, null),
    restore: () => {
      if (recovered) setValue(recovered.value);
    },
  };
}
