import { z } from "zod";
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const workingDaySchema = z
  .object({ open: time, close: time })
  .strict()
  .refine((day) => day.open < day.close);
export const workingHoursSchema = z
  .array(workingDaySchema.nullable())
  .length(7)
  .nullable();
export type WorkingHours = z.infer<typeof workingHoursSchema>;
export const defaultHours = () =>
  [0, 1, 2, 3, 4, 5, 6].map((day) =>
    day < 5 ? { open: "09:00", close: "18:00" } : null,
  );
