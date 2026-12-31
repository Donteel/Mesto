import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useApp } from "./app-state";
import { shortDate } from "./dates";
import { Sheet } from "./sheet";
import { strings } from "./strings";
import { useTheme } from "./theme";
import { Button, IconButton, Tap, Text } from "./ui";

const pad = (value: number) => String(value).padStart(2, "0");

/** A day up to today, chosen on a month's page. Empty is allowed. */
export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  /** 2026-12-31 or "" */
  value: string;
  onChange: (value: string) => void;
}) {
  const { colors } = useTheme();
  const { locale } = useApp();
  const t = strings[locale];
  const [open, setOpen] = useState(false);
  const now = new Date();
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const [year, month] = (value || today).split("-").map(Number);
  const [shown, setShown] = useState(year * 12 + month - 1);
  const first = new Date(Math.floor(shown / 12), shown % 12, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const name = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "he-IL", {
    month: "long",
    year: "numeric",
  }).format(first);
  const cells = [
    ...Array.from({ length: first.getDay() }, () => 0),
    ...Array.from({ length: days }, (_, index) => index + 1),
  ];
  const last = shown >= now.getFullYear() * 12 + now.getMonth();
  return (
    <View style={{ gap: 6 }}>
      <Text size={14} weight="medium">
        {label}
      </Text>
      <Tap
        onPress={() => {
          setShown(year * 12 + month - 1);
          setOpen(true);
        }}
        accessibilityLabel={`${label}: ${value ? shortDate(value) : ""}`}
        style={[
          styles.field,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text size={16} tone={value ? "foreground" : "soft"}>
          {value ? shortDate(value) : t.chooseDate}
        </Text>
      </Tap>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        bar={
          value !== "" && (
            <Button
              kind="outline"
              title={t.clear}
              onPress={() => {
                onChange("");
                setOpen(false);
              }}
            />
          )
        }
      >
        <View style={styles.head}>
          <IconButton
            name="back"
            title={t.earlier}
            onPress={() => setShown(shown - 1)}
          />
          <Text size={17} weight="semibold">
            {name}
          </Text>
          <View style={{ opacity: last ? 0 : 1 }}>
            <IconButton
              name="forward"
              title={t.later}
              onPress={() => !last && setShown(shown + 1)}
            />
          </View>
        </View>
        <View style={styles.month}>
          {t.weekdays.map((day) => (
            <View key={day} style={styles.day}>
              <Text size={13} tone="soft">
                {day}
              </Text>
            </View>
          ))}
          {cells.map((day, index) => {
            const id = `${first.getFullYear()}-${pad(first.getMonth() + 1)}-${pad(day)}`;
            if (!day) return <View key={`empty-${index}`} style={styles.day} />;
            const selected = id === value;
            return (
              <Tap
                key={id}
                disabled={id > today}
                accessibilityState={{ selected }}
                onPress={() => {
                  onChange(id);
                  setOpen(false);
                }}
                style={[
                  styles.day,
                  selected && { backgroundColor: colors.primary },
                ]}
              >
                <Text
                  size={16}
                  tone={
                    selected ? "onPrimary" : id > today ? "soft" : "foreground"
                  }
                  style={id > today && { opacity: 0.4 }}
                >
                  {String(day)}
                </Text>
              </Tap>
            );
          })}
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  day: {
    alignItems: "center",
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    width: `${100 / 7}%`,
  },
  field: {
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 50,
    paddingHorizontal: 14,
  },
  head: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  month: { flexDirection: "row", flexWrap: "wrap" },
});
