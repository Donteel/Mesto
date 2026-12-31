import { useState } from "react";
import { profileMessages } from "@/features/profiles/messages";
import { normalizePhone } from "@/features/profiles/schema";
import { setupMessages } from "@/features/profiles/setup-messages";
import { useApp } from "~/app-state";
import { useLeaveGuard } from "~/ask";
import { ContactFields } from "~/contact-fields";
import { FormScreen } from "~/form-screen";
import { OwnGate } from "~/own-gate";
import { useSectionSave, type OwnPage } from "~/own-page";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { Button, Card } from "~/ui";

export default function Contacts() {
  const { locale } = useApp();
  return (
    <>
      <Stack.Screen
        options={{ title: setupMessages[locale].sections.contacts }}
      />
      <OwnGate>{(own) => <Form own={own} />}</OwnGate>
    </>
  );
}

function Form({ own }: { own: OwnPage }) {
  const { locale } = useApp();
  const t = strings[locale];
  const p = profileMessages[locale];
  const { save, busy, done } = useSectionSave(own.draft, "contacts");
  const [first] = useState({
    phone: own.draft.phone,
    whatsapp: own.draft.whatsapp,
  });
  const [form, setForm] = useState(first);
  const [asked, setAsked] = useState(false);
  const changed =
    form.phone !== first.phone || form.whatsapp !== first.whatsapp;
  useLeaveGuard(changed && !done);
  const wrong = (value: string) =>
    normalizePhone(value) === undefined ? p.phoneInvalid : undefined;
  const none =
    Boolean(own.draft.publishedSlug) &&
    Boolean(first.phone || first.whatsapp) &&
    !form.phone.trim() &&
    !form.whatsapp.trim();
  const errors = {
    phone: wrong(form.phone) ?? (none ? t.contactNeeded : undefined),
    whatsapp: wrong(form.whatsapp),
  };
  return (
    <FormScreen>
      <Card style={{ gap: 18 }}>
        <ContactFields
          value={form}
          onChange={setForm}
          errors={asked ? errors : {}}
        />
        <Button
          title={t.save}
          busy={busy}
          disabled={!changed}
          testID="page-save"
          onPress={() => {
            setAsked(true);
            if (!errors.phone && !errors.whatsapp) void save(form);
          }}
        />
      </Card>
    </FormScreen>
  );
}
