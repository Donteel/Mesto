import { z } from "zod";
import { newsIdSchema, newsRevisionSchema } from "./schema";
const metadata = z.object({
  newsId: newsIdSchema,
  revision: z.coerce.number().pipe(newsRevisionSchema),
});
export function newsImageInput(form: FormData) {
  const allowed = ["file", "newsId", "revision"];
  if (
    [...form.keys()].some((key) => !allowed.includes(key)) ||
    allowed.some((key) => form.getAll(key).length !== 1)
  )
    throw new Error("invalidFile");
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) throw new Error("invalidFile");
  return { ...metadata.parse(Object.fromEntries(form)), file };
}
