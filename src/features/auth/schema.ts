import { z } from "zod";

export const authModes = ["login", "register", "forgot", "reset"] as const;
export type AuthMode = (typeof authModes)[number];
const email = z.string().trim().max(254).pipe(z.email());
const password = z
  .string()
  .min(10)
  .max(72)
  .refine((value) => new TextEncoder().encode(value).length <= 72);

export function authSchema(mode: AuthMode) {
  return z
    .object({
      email: mode === "reset" ? z.string().optional() : email,
      password:
        mode === "forgot"
          ? z.string().optional()
          : mode === "login"
            ? z.string().min(1).max(256)
            : password,
      confirmPassword: z.string().optional(),
    })
    .superRefine((value, context) => {
      // Registration shows the password instead of asking for it twice.
      if (mode === "reset" && value.password !== value.confirmPassword) {
        context.addIssue({
          code: "custom",
          path: ["confirmPassword"],
          message: "Passwords do not match",
        });
      }
    });
}

export type AuthState = {
  status: "idle" | "error" | "emailSent";
  error?:
    | "credentials"
    | "unavailable"
    | "rateLimited"
    | "expired"
    | "invalid"
    | "consent";
  fields?: Partial<Record<"email" | "password" | "confirmPassword", boolean>>;
};
