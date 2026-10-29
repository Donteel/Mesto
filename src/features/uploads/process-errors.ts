// A worker/host failure is not evidence that the user's photo or video is bad.
// Non-zero decoder exits (including the HEIC size-limit exit 2) remain file errors.
export function isProcessingUnavailable(error: unknown) {
  if (typeof error !== "object" || error === null || !("code" in error))
    return false;
  return [
    "ENOENT",
    "EACCES",
    "EPERM",
    "ENOMEM",
    "ENOSPC",
    "EMFILE",
    "ENFILE",
    "EAGAIN",
    "EBUSY",
    3221225477,
    -1073741819,
  ].includes(error.code as string | number);
}
