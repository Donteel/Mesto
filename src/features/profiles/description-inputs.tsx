import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { profileMessages } from "./messages";

const inputs = {
  ru: { name: "description", dir: "ltr" },
  he: { name: "descriptionExtra", dir: "rtl" },
} as const;
export type DescriptionInput = (typeof inputs)[Locale]["name"];

/** "About" in Russian and in Hebrew; the interface language comes first. */
export function DescriptionInputs({
  locale,
  values,
  onChange,
  rows,
  labelClass,
  inputClass,
  invalid,
  errorFor,
}: {
  locale: Locale;
  values: Record<DescriptionInput, string>;
  onChange: (name: DescriptionInput, value: string) => void;
  rows: number;
  labelClass: string;
  inputClass: string;
  invalid: (name: DescriptionInput) => boolean;
  /** Message with the id `<name>-error`, shown under the field. */
  errorFor?: (name: DescriptionInput) => ReactNode;
}) {
  const t = profileMessages[locale];
  const order: Locale[] = locale === "he" ? ["he", "ru"] : ["ru", "he"];
  return order.map((language) => {
    const { name, dir } = inputs[language];
    const error = errorFor?.(name);
    return (
      <div key={name}>
        <label htmlFor={name} className={labelClass}>
          {t[name]}
        </label>
        <textarea
          id={name}
          name={name}
          value={values[name]}
          onChange={(event) => onChange(name, event.target.value)}
          rows={rows}
          maxLength={3000}
          dir={values[name] ? "auto" : dir}
          className={inputClass}
          aria-invalid={invalid(name)}
          aria-describedby={error ? `${name}-error` : undefined}
        />
        {error}
      </div>
    );
  });
}
