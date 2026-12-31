import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { formatPrice } from "@/features/catalog/price";
import { productMessages } from "@/features/products/messages";
import { MAX_PRODUCTS, productImagePath } from "@/features/products/schema";
import { useApp } from "~/app-state";
import { FormScreen } from "~/form-screen";
import { OwnGate } from "~/own-gate";
import { ListCard } from "~/parts";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { Button, Icon, SiteImage, Tap, Text } from "~/ui";

export default function Products() {
  const router = useRouter();
  const { colors } = useTheme();
  const { locale } = useApp();
  const t = productMessages[locale];
  return (
    <>
      <Stack.Screen options={{ title: strings[locale].services }} />
      <OwnGate>
        {({ products }) => (
          <FormScreen>
            {products.length < MAX_PRODUCTS ? (
              <Button
                title={t.add}
                icon={<Icon name="plus" color={colors.primaryForeground} />}
                onPress={() => router.push("/page/product")}
                testID="product-add"
              />
            ) : (
              <Text tone="soft">{t.limit}</Text>
            )}
            {products.length > 0 && (
              <ListCard>
                {products.map((item) => (
                  <Tap
                    key={item.id}
                    accessibilityLabel={`${t.edit}: ${item.name}`}
                    onPress={() =>
                      router.push({
                        pathname: "/page/product",
                        params: { id: item.id },
                      })
                    }
                    style={styles.row}
                  >
                    <SiteImage
                      mine
                      path={productImagePath(item.asset_id)}
                      style={[styles.photo, { backgroundColor: colors.muted }]}
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text weight="medium" numberOfLines={2}>
                        {item.name}
                      </Text>
                      <Text weight="semibold" tone="primary">
                        {formatPrice(item.price_agorot / 100, locale)}
                      </Text>
                    </View>
                    <Icon name="edit" size={18} color={colors.primary} />
                  </Tap>
                ))}
              </ListCard>
            )}
          </FormScreen>
        )}
      </OwnGate>
    </>
  );
}

const styles = StyleSheet.create({
  photo: { borderRadius: 12, height: 64, width: 64 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
    minHeight: 88,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});
