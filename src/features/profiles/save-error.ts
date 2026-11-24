import {
  unstable_isUnrecognizedActionError,
  unstable_rethrow,
} from "next/navigation";
import type { DraftState } from "./schema";

export function profileSaveError(error: unknown): DraftState {
  unstable_rethrow(error);
  return {
    status: "error",
    error: unstable_isUnrecognizedActionError(error)
      ? "outdated"
      : "unavailable",
  };
}
