import { View } from "react-native";
import { formatPrice } from "@/features/catalog/price";
import { productImagePath } from "@/features/products/schema";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { useApp } from "./app-state";
import { useTheme } from "./theme";
import { SiteImage, Text } from "./ui";

export function ProductLine({
  product,
}: {
  product: { asset_id: string; name: string; price_agorot: number };
}) {
  const { colors } = useTheme();
  const { locale } = useApp();
  return (
    <View
      style={{
        alignItems: "center",
        backgroundColor: colors.background,
        borderRadius: 14,
        flexDirection: "row",
        gap: 10,
        padding: 8,
      }}
    >
      <SiteImage
        path={withThumbWidth(productImagePath(product.asset_id), 192)}
        style={{ borderRadius: 10, height: 48, width: 48 }}
      />
      <View style={{ flexShrink: 1 }}>
        <Text size={14} weight="medium" numberOfLines={2}>
          {product.name}
        </Text>
        <Text size={14} weight="semibold" tone="primary">
          {formatPrice(product.price_agorot / 100, locale)}
        </Text>
      </View>
    </View>
  );
}
