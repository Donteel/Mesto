import { StyleSheet } from "react-native";
import { useTheme } from "./theme";
import { Icon, Tap, Text } from "./ui";

export function OptionRow({
  title,
  selected = false,
  onPress,
}: {
  title: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Tap
      onPress={onPress}
      accessibilityState={{ selected }}
      style={[styles.row, { borderBottomColor: colors.border }]}
    >
      <Text
        size={16}
        weight={selected ? "medium" : "regular"}
        tone={selected ? "primary" : "foreground"}
        style={{ flex: 1 }}
      >
        {title}
      </Text>
      {selected && <Icon name="check" color={colors.primary} />}
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
});
