import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** "+972533331957" -> "053-333-1957"; other numbers are returned unchanged. */
export function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("972")
    ? `0${digits.slice(3)}`
    : digits.startsWith("0")
      ? digits
      : null;
  if (!local) return phone;
  if (/^05\d{8}$/.test(local) || /^07\d{8}$/.test(local))
    return `${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`;
  if (/^0[2-9]\d{7}$/.test(local))
    return `${local.slice(0, 2)}-${local.slice(2, 5)}-${local.slice(5)}`;
  return phone;
}
