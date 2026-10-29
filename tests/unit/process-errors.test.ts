import { describe, it, expect } from "vitest";
import { isProcessingUnavailable } from "../../src/features/uploads/process-errors";
describe("media worker failures", () => {
  it("reports host errors separately from invalid files", () => {
    for (const code of [
      "ENOENT",
      "EPERM",
      "EACCES",
      "ENOMEM",
      "ENOSPC",
      "EAGAIN",
      3221225477,
      -1073741819,
    ])
      expect(isProcessingUnavailable({ code })).toBe(true);
  });
  it("keeps decoder rejections and HEIC size-limit exits as file errors", () => {
    for (const error of [
      { code: 1 },
      { code: 2 },
      new Error("Invalid data"),
      null,
      {},
    ])
      expect(isProcessingUnavailable(error)).toBe(false);
  });
});
