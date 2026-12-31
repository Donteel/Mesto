import { useState } from "react";
import { locationMessages } from "@/features/locations/messages";
import type { ServiceArea } from "@/features/locations/schema";
import { hasServiceArea } from "@/features/profiles/onboarding";
import { useApp } from "~/app-state";
import { AreaFields } from "~/area-fields";
import { useLeaveGuard } from "~/ask";
import { FormScreen } from "~/form-screen";
import { OwnGate } from "~/own-gate";
import { useSectionSave, type OwnPage } from "~/own-page";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { Button, Text } from "~/ui";

export default function Area() {
  const { locale } = useApp();
  return (
    <>
      <Stack.Screen options={{ title: locationMessages[locale].areas }} />
      <OwnGate>{(own) => <Form own={own} />}</OwnGate>
    </>
  );
}

function Form({ own }: { own: OwnPage }) {
  const { locale } = useApp();
  const { save, busy, done } = useSectionSave(own.draft, "contacts");
  const [first] = useState<ServiceArea>({
    serviceCountry: own.draft.serviceCountry,
    serviceCities: own.draft.serviceCities,
    serviceRegions: own.draft.serviceRegions,
  });
  const [area, setArea] = useState(first);
  const changed = JSON.stringify(area) !== JSON.stringify(first);
  useLeaveGuard(changed && !done);
  const none = !hasServiceArea(area);
  return (
    <FormScreen>
      <AreaFields value={area} onChange={setArea} />
      {none && changed && (
        <Text tone="danger">{locationMessages[locale].choose}</Text>
      )}
      <Button
        title={strings[locale].save}
        busy={busy}
        disabled={!changed || none}
        onPress={() => void save(area)}
        testID="page-save"
      />
    </FormScreen>
  );
}
