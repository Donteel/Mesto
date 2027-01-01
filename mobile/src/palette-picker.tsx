import { StyleSheet, View } from "react-native";
import { palettes, type PaletteId } from "@/features/appearance/palettes";
import { useApp } from "./app-state";
import { paletteColors } from "./colors";
import { mix, useTheme } from "./theme";
import { Icon, Tap, Text } from "./ui";

export function PalettePicker({
  value,
  onChange,
}: {
  value: PaletteId;
  onChange: (value: PaletteId) => void;
}) {
  const { colors, dark } = useTheme();
  const { locale } = useApp();
  return (
    <View accessibilityRole="radiogroup" style={styles.palettes}>
      {palettes.map((item) => {
        const shade = paletteColors[item.id][dark ? "dark" : "light"];
        const selected = item.id === value;
        return (
          <Tap
            key={item.id}
            accessibilityRole="radio"
            accessibilityLabel={item.name[locale]}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(item.id)}
            style={[
              styles.palette,
              {
                backgroundColor: selected
                  ? mix(colors.primary, colors.surface, 0.08)
                  : colors.surface,
                borderColor: selected ? colors.primary : colors.border,
              },
            ]}
          >
            <View style={[styles.swatch, { backgroundColor: shade.primary }]}>
              {selected && (
                <Icon name="check" size={18} color={shade.primaryForeground} />
              )}
            </View>
            <Text size={13} numberOfLines={1}>
              {item.name[locale]}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  palette: {
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    flexBasis: "30%",
    flexGrow: 1,
    gap: 8,
    paddingHorizontal: 6,
    paddingVertical: 12,
  },
  palettes: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  swatch: {
    alignItems: "center",
    borderRadius: 16,
    height: 32,
    justifyContent: "center",
    width: 32,
  },
});
