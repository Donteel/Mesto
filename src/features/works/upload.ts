import type { WorkItem } from "./schema";

export type WorksReply = {
  status: number;
  data: { error?: string; revision?: number; works?: WorkItem[] };
};

/**
 * Sends a form to the works API and reports how much of the file has gone up.
 * fetch() has no upload progress, so this uses XMLHttpRequest.
 * `onProgress` gets 0..1 while sending and 1 once the server is processing.
 */
export function sendWorkForm(
  url: string,
  method: "POST" | "PATCH",
  form: FormData,
  onProgress?: (share: number) => void,
): Promise<WorksReply> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, url);
    request.responseType = "json";
    if (onProgress) {
      request.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total)
          onProgress(Math.min(1, event.loaded / event.total));
      };
      request.upload.onload = () => onProgress(1);
    }
    request.onload = () =>
      resolve({
        status: request.status,
        data:
          request.response && typeof request.response === "object"
            ? request.response
            : {},
      });
    request.onerror = () => reject(new Error("Network error"));
    request.onabort = () => reject(new Error("Aborted"));
    request.send(form);
  });
}
