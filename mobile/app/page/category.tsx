import { useState } from "react";
import { View } from "react-native";
import { profileMessages } from "@/features/profiles/messages";
import { useApp } from "~/app-state";
import { useLeaveGuard } from "~/ask";
import { CategoryList, useCategoryName } from "~/category-fields";
import { FormScreen } from "~/form-screen";
import { OwnGate } from "~/own-gate";
import { useSectionSave, type OwnPage } from "~/own-page";
import { Segmented } from "~/parts";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { Button, Chip } from "~/ui";

const EXTRAS = 2;

export default function Category() {
  const { locale } = useApp();
  return (
    <>
      <Stack.Screen options={{ title: profileMessages[locale].categoryCode }} />
      <OwnGate>{(own) => <Form own={own} />}</OwnGate>
    </>
  );
}

function Form({ own }: { own: OwnPage }) {
  const { locale } = useApp();
  const t = strings[locale];
  const p = profileMessages[locale];
  const name = useCategoryName();
  const { save, busy, done } = useSectionSave(own.draft, "catalog");
  const [first] = useState({
    categoryCode: own.draft.categoryCode,
    extraCategories: own.draft.extraCategories,
  });
  const [form, setForm] = useState(first);
  const [part, setPart] = useState<"main" | "extra">("main");
  const changed = JSON.stringify(form) !== JSON.stringify(first);
  useLeaveGuard(changed && !done);
  const { categoryCode, extraCategories: extras } = form;
  const drop = (code: string) =>
    setForm({ ...form, extraCategories: extras.filter((x) => x !== code) });
  function choose(code: string) {
    if (part === "main")
      setForm({
        categoryCode: code,
        extraCategories: extras.filter((x) => x !== code),
      });
    else if (extras.includes(code)) drop(code);
    else if (code !== categoryCode && extras.length < EXTRAS)
      setForm({ ...form, extraCategories: [...extras, code] });
  }
  return (
    <FormScreen>
      <Segmented
        label={p.categoryCode}
        value={part}
        onChange={setPart}
        options={[
          ["main", p.categoryCode],
          ["extra", `${t.extraCategories} · ${extras.length}/${EXTRAS}`],
        ]}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {part === "main"
          ? categoryCode !== "" && <Chip selected title={name(categoryCode)} />
          : extras.map((code) => (
              <Chip
                key={code}
                selected
                icon="close"
                title={name(code)}
                onPress={() => drop(code)}
              />
            ))}
      </View>
      <Button
        title={t.save}
        busy={busy}
        disabled={!changed || !categoryCode}
        onPress={() => void save(form)}
        testID="page-save"
      />
      <CategoryList
        chosen={part === "main" ? [categoryCode] : extras}
        onPress={choose}
      />
    </FormScreen>
  );
}
