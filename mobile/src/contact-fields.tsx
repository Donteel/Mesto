import { profileMessages } from "@/features/profiles/messages";
import { useApp } from "./app-state";
import { Field, isRTL } from "./ui";

type Contacts = { phone: string; whatsapp: string };

export function ContactFields({
  value,
  errors,
  onChange,
}: {
  value: Contacts;
  errors: Partial<Contacts>;
  onChange: (value: Contacts) => void;
}) {
  const t = profileMessages[useApp().locale];
  return (["phone", "whatsapp"] as const).map((key) => (
    <Field
      key={key}
      label={t[key]}
      value={value[key]}
      onChangeText={(text) => onChange({ ...value, [key]: text })}
      placeholder="0501234567"
      keyboardType="phone-pad"
      autoComplete="tel"
      maxLength={40}
      error={errors[key]}
      testID={`page-${key}`}
      // Numbers read from left to right in Hebrew too.
      style={{
        textAlign: isRTL() ? "right" : "left",
        writingDirection: "ltr",
      }}
    />
  ));
}
