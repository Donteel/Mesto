import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { paletteForColor } from "@/features/appearance/palettes";
import { productMessages } from "@/features/products/messages";
import { productImagePath, type ProductItem } from "@/features/products/schema";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { useApp } from "~/app-state";
import { useAccount, useMaster, type Master } from "~/data";
import { formatPrice } from "@/features/catalog/price";
import { PaletteScope } from "~/palette-scope";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { Button, Loading, Notice, Offline, SiteImage, Tap, Text } from "~/ui";
import { openShots } from "~/viewer";

/** One service of a master, on the whole screen. */
export default function ServiceScreen() {
  const { slug, id } = useLocalSearchParams<{ slug: string; id: string }>();
  const { locale } = useApp();
  const master = useMaster(slug);
  const mine = useAccount().data?.page?.slug;
  if (master.isPending) return <Loading />;
  if (master.isError && !master.data)
    return <Offline onRetry={() => void master.refetch()} />;
  const item = master.data?.products.find((one) => one.id === id);
  if (!master.data || !item) return <Notice title={strings[locale].notFound} />;
  return (
    <PaletteScope palette={paletteForColor(master.data.theme_color).id}>
      <Service
        master={master.data}
        item={item}
        own={mine === master.data.slug}
      />
    </PaletteScope>
  );
}

function Service({
  master,
  item,
  own,
}: {
  master: Master;
  item: ProductItem;
  own: boolean;
}) {
  const { colors } = useTheme();
  const { locale, session } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const t = productMessages[locale];
  const photo = productImagePath(item.asset_id);
  return (
    <View style={{ backgroundColor: colors.background, flex: 1 }}>
      <Stack.Screen
        options={{
          headerStyle: { backgroundColor: colors.background },
          title: master.display_name,
        }}
      />
      <ScrollView
        testID="service"
        contentContainerStyle={[
          styles.body,
          { paddingBottom: own ? insets.bottom + 24 : 24 },
        ]}
      >
        <Tap
          accessibilityLabel={item.name}
          testID="service-photo"
          onPress={() => openShots([{ path: photo }], 0)}
          style={{ borderRadius: 16 }}
        >
          <SiteImage
            path={withThumbWidth(photo, 960)}
            contentFit="contain"
            style={[styles.photo, { backgroundColor: colors.muted }]}
          />
        </Tap>
        <Text size={20} weight="semibold">
          {item.name}
        </Text>
        <Text size={19} weight="semibold" tone="primary">
          {formatPrice(item.price_agorot / 100, locale)}
        </Text>
        {item.description.trim() !== "" && (
          <Text>{item.description.trim()}</Text>
        )}
      </ScrollView>
      {!own && (
        <View
          style={[
            styles.bar,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: insets.bottom + 10,
            },
          ]}
        >
          <Button
            title={t.contact}
            testID="ask-product"
            onPress={() =>
              router.push({
                pathname: session ? "/messages/new" : "/login",
                params: { to: master.slug, product: item.id },
              })
            }
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  body: { gap: 14, padding: 16 },
  photo: { aspectRatio: 4 / 3, borderRadius: 16 },
});
