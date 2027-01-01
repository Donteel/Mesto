import type { ReactNode } from "react";
import {
  StyleSheet,
  Switch,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { alpha, mix, radius, useTheme } from "./theme";
import { Icon, Tap, Text, type IconName } from "./ui";

/** Heading of a block with what can be done about the whole block. */
export function SectionTitle({
  title,
  count,
  action,
}: {
  title: string;
  count?: number;
  action?: ReactNode;
}) {
  return (
    <View style={styles.title}>
      <Text
        size={21}
        weight="semibold"
        accessibilityRole="header"
        style={{ flexShrink: 1, letterSpacing: -0.3 }}
      >
        {title}
        {count !== undefined && (
          <Text size={21} tone="soft">{` ${count}`}</Text>
        )}
      </Text>
      {action}
    </View>
  );
}

/** «Все · 13 ›» next to a heading. */
export function TextLink({
  title,
  arrow = false,
  onPress,
  testID,
}: {
  title: string;
  arrow?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Tap onPress={onPress} testID={testID} style={styles.link} hitSlop={6}>
      <Text weight="semibold" tone="primary">
        {title}
      </Text>
      {arrow && <Icon name="forward" size={16} color={colors.primary} />}
    </Tap>
  );
}

/** A small fact on a master's card. */
export function Tag({
  title,
  icon,
  open = false,
}: {
  title: string;
  icon?: IconName;
  /** Green: the master works right now. */
  open?: boolean;
}) {
  const { colors, dark } = useTheme();
  const color = open
    ? dark
      ? "#bbf7d0"
      : "#166534"
    : mix(colors.foreground, colors.surface, 0.82);
  return (
    <View
      style={[
        styles.tag,
        {
          backgroundColor: open
            ? dark
              ? mix("#16a34a", colors.surface, 0.26)
              : "#dcfce7"
            : colors.muted,
        },
      ]}
    >
      {icon && <Icon name={icon} size={14} color={color} />}
      <Text
        size={13}
        weight="medium"
        numberOfLines={1}
        style={{ color, flexShrink: 1 }}
      >
        {title}
      </Text>
    </View>
  );
}

/** Rows in one frame, with lines between them. */
export function ListCard({
  children,
  style,
}: {
  children: ReactNode[];
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const rows = children.flat().filter(Boolean);
  return (
    <View
      style={[
        styles.list,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
    >
      {rows.map((row, index) => (
        <View
          key={index}
          style={
            index > 0 && {
              borderTopColor: colors.border,
              borderTopWidth: StyleSheet.hairlineWidth,
            }
          }
        >
          {row}
        </View>
      ))}
    </View>
  );
}

export function Row({
  title,
  note,
  icon,
  danger = false,
  busy = false,
  forward = true,
  onPress,
  testID,
}: {
  title: string;
  /** What is chosen or written there now. */
  note?: string | null;
  icon?: IconName;
  danger?: boolean;
  busy?: boolean;
  forward?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  const color = danger ? colors.danger : colors.primary;
  return (
    <Tap onPress={onPress} disabled={busy} testID={testID} style={styles.row}>
      {icon && (
        <View
          style={[
            styles.tile,
            { backgroundColor: mix(color, colors.surface, 0.1) },
          ]}
        >
          <Icon name={icon} size={18} color={color} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text size={16} tone={danger ? "danger" : "foreground"}>
          {title}
        </Text>
        {Boolean(note) && (
          <Text size={13} tone="soft" numberOfLines={2}>
            {note}
          </Text>
        )}
      </View>
      {forward && (
        <Icon
          name="forward"
          size={18}
          color={mix(colors.foreground, colors.surface, 0.5)}
        />
      )}
    </Tap>
  );
}

export function Toggle({
  title,
  value,
  disabled = false,
  onChange,
  testID,
}: {
  /** Read aloud with the switch. */
  title: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
  testID?: string;
}) {
  const { colors, dark } = useTheme();
  return (
    <Switch
      accessibilityLabel={title}
      value={value}
      disabled={disabled}
      onValueChange={onChange}
      testID={testID}
      trackColor={{
        false: mix(colors.foreground, colors.surface, 0.25),
        true: colors.primary,
      }}
      thumbColor={
        value
          ? colors.primaryForeground
          : dark
            ? mix(colors.foreground, colors.surface, 0.7)
            : "#ffffff"
      }
    />
  );
}

export function SwitchRow({
  title,
  value,
  disabled = false,
  onChange,
  testID,
}: {
  title: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
  testID?: string;
}) {
  return (
    <View style={styles.row}>
      <Text size={16} style={{ flex: 1 }}>
        {title}
      </Text>
      <Toggle
        title={title}
        value={value}
        disabled={disabled}
        onChange={onChange}
        testID={testID}
      />
    </View>
  );
}

/** One of two or three. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.segments, { backgroundColor: colors.muted }]}
    >
      {options.map(([id, title]) => {
        const selected = id === value;
        return (
          <Tap
            key={id}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={title}
            onPress={() => !selected && onChange(id)}
            style={[
              styles.segment,
              selected && {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text
              size={14}
              weight={selected ? "semibold" : "medium"}
              tone={selected ? "primary" : "foreground"}
              numberOfLines={2}
              style={{ textAlign: "center" }}
            >
              {title}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}

/** Tabs with a line under the chosen one. */
export function TabButton({
  title,
  selected,
  onPress,
}: {
  title: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Tap
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={styles.tab}
    >
      <Text
        size={16}
        weight="semibold"
        tone={selected ? "primary" : "foreground"}
        style={
          !selected && { color: mix(colors.foreground, colors.surface, 0.62) }
        }
      >
        {title}
      </Text>
      {selected && (
        <View style={[styles.tabLine, { backgroundColor: colors.primary }]} />
      )}
    </Tap>
  );
}

/** Dark pill over photos and under players. */
export const shade = alpha("#000000", 0.45);

const styles = StyleSheet.create({
  link: {
    alignItems: "center",
    borderRadius: 10,
    flexDirection: "row",
    gap: 2,
    minHeight: 44,
  },
  list: {
    borderRadius: radius.card,
    borderWidth: 1,
    overflow: "hidden",
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  segment: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: 11,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 42,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  segments: { borderRadius: radius.control, flexDirection: "row", padding: 3 },
  tab: {
    borderTopEndRadius: 12,
    borderTopStartRadius: 12,
    justifyContent: "center",
    minHeight: 46,
    paddingHorizontal: 14,
  },
  tabLine: {
    borderTopEndRadius: 3,
    borderTopStartRadius: 3,
    bottom: 0,
    end: 12,
    height: 3,
    position: "absolute",
    start: 12,
  },
  tag: {
    alignItems: "center",
    borderRadius: radius.pill,
    flexDirection: "row",
    gap: 5,
    maxWidth: "100%",
    minHeight: 26,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  tile: {
    alignItems: "center",
    borderRadius: 10,
    height: 34,
    justifyContent: "center",
    width: 34,
  },
  title: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    minHeight: 32,
  },
});
