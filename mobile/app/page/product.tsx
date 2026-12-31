import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { productMessages } from "@/features/products/messages";
import {
  priceSchema,
  productImagePath,
  type ProductItem,
} from "@/features/products/schema";
import { ApiError, askSite } from "~/api";
import { useApp, useSite } from "~/app-state";
import { confirmed, useLeaveGuard } from "~/ask";
import { FormScreen } from "~/form-screen";
import { OwnGate } from "~/own-gate";
import {
  problemText,
  showSaved,
  useOwnRefresh,
  type OwnPage,
} from "~/own-page";
import { pickPhoto, type Picked } from "~/pick";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { toast } from "~/toast";
import { Button, Card, Field, Icon, SiteImage, Tap, Text } from "~/ui";

export default function Product() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const t = productMessages[useApp().locale];
  return (
    <>
      <Stack.Screen options={{ title: id ? t.edit : t.add }} />
      <OwnGate>
        {(own) => (
          <Form
            own={own}
            item={own.products.find((product) => product.id === id)}
          />
        )}
      </OwnGate>
    </>
  );
}

function Form({ own, item }: { own: OwnPage; item?: ProductItem }) {
  const router = useRouter();
  const site = useSite();
  const { colors } = useTheme();
  const { locale } = useApp();
  const refresh = useOwnRefresh();
  const t = productMessages[locale];
  const [first] = useState({
    name: item?.name ?? "",
    description: item?.description ?? "",
    price: item ? String(item.price_agorot / 100) : "",
  });
  const [form, setForm] = useState(first);
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const changed =
    photo !== null || JSON.stringify(form) !== JSON.stringify(first);
  useLeaveGuard(changed && !done);
  useEffect(() => {
    if (done) router.back();
  }, [done, router]);

  async function send(
    kind: "save" | "remove",
    fields: Parameters<typeof askSite>[2],
  ) {
    setBusy(kind);
    setError("");
    try {
      const answer = await askSite(site, "/api/products", {
        ...fields,
        intent: kind,
        revision: String(own.draft.revision),
        id: item?.id,
      });
      await showSaved(
        site.client,
        own.draft,
        "catalog",
        Number(answer.revision),
      );
      toast(kind === "save" ? t.saved : t.removed);
      setDone(true);
    } catch (reason) {
      const code = reason instanceof ApiError ? reason.code : "";
      setError(
        code === "photoRequired" || code === "limit" || code === "invalid"
          ? t[code]
          : problemText(reason, locale),
      );
    }
    await refresh();
    setBusy(null);
  }
  function save() {
    if (!photo && !item) return setError(t.photoRequired);
    if (!form.name.trim() || !priceSchema.safeParse(form.price).success)
      return setError(t.invalid);
    void send("save", {
      name: form.name.trim(),
      description: form.description.trim(),
      price: form.price.trim().replace(",", "."),
      file: photo?.upload,
    });
  }
  return (
    <FormScreen>
      <Card style={{ gap: 18 }}>
        <Tap
          accessibilityLabel={item || photo ? t.replace : t.photo}
          disabled={busy !== null}
          testID="product-photo"
          onPress={() =>
            void pickPhoto()
              .then((picked) => picked && setPhoto(picked))
              .catch(() => setError(t.damaged))
          }
          style={[
            styles.photo,
            { backgroundColor: colors.muted, borderColor: colors.border },
          ]}
        >
          {photo ? (
            <Image
              source={{ uri: photo.preview }}
              contentFit="contain"
              style={StyleSheet.absoluteFill}
            />
          ) : item ? (
            <SiteImage
              mine
              contentFit="contain"
              path={productImagePath(item.asset_id)}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View style={{ alignItems: "center", gap: 6 }}>
              <Icon name="photo" size={30} color={colors.primary} />
              <Text size={14}>{t.photo}</Text>
            </View>
          )}
        </Tap>
        <Field
          label={t.name}
          value={form.name}
          onChangeText={(name) => setForm({ ...form, name })}
          maxLength={120}
          testID="product-name"
        />
        <Field
          label={t.price}
          value={form.price}
          onChangeText={(price) => setForm({ ...form, price })}
          keyboardType="decimal-pad"
          maxLength={9}
          testID="product-price"
        />
        <Field
          label={t.description}
          value={form.description}
          onChangeText={(description) => setForm({ ...form, description })}
          multiline
          maxLength={2000}
        />
        {error !== "" && <Text tone="danger">{error}</Text>}
        <Button
          title={strings[locale].save}
          busy={busy === "save"}
          disabled={!changed || busy !== null}
          onPress={save}
          testID="product-save"
        />
        {item && (
          <Button
            kind="danger"
            title={t.remove}
            busy={busy === "remove"}
            disabled={busy !== null}
            onPress={() =>
              confirmed(
                t.confirm,
                t.remove,
                t.cancel,
                () => void send("remove", {}),
              )
            }
          />
        )}
      </Card>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  photo: {
    alignItems: "center",
    aspectRatio: 4 / 3,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: "center",
    overflow: "hidden",
    width: "100%",
  },
});
