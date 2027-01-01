import { useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { hoursMessages } from "@/features/hours/messages";
import { defaultHours, type WorkingHours } from "@/features/hours/schema";
import { profileMessages } from "@/features/profiles/messages";
import { useApp } from "~/app-state";
import { useLeaveGuard } from "~/ask";
import { FormScreen } from "~/form-screen";
import { OptionRow } from "~/option-row";
import { OwnGate } from "~/own-gate";
import { useSectionSave, type OwnPage } from "~/own-page";
import { ListCard, SwitchRow, Toggle } from "~/parts";
import { Sheet } from "~/sheet";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { Button, ltr, Tap, Text } from "~/ui";

type Day = NonNullable<NonNullable<WorkingHours>[number]>;
const ROW = 52;
const quarters = Array.from(
  { length: 96 },
  (_, index) =>
    `${String(Math.floor(index / 4)).padStart(2, "0")}:${String((index % 4) * 15).padStart(2, "0")}`,
);

export default function HoursScreen() {
  const { locale } = useApp();
  return (
    <>
      <Stack.Screen options={{ title: hoursMessages[locale].title }} />
      <OwnGate>{(own) => <Form own={own} />}</OwnGate>
    </>
  );
}

function Form({ own }: { own: OwnPage }) {
  const { colors } = useTheme();
  const { locale } = useApp();
  const t = hoursMessages[locale];
  const { save, busy, done } = useSectionSave(own.draft, "hours");
  const [first] = useState({
    workingHours: own.draft.workingHours,
    byAppointment: own.draft.byAppointment,
  });
  const [form, setForm] = useState(first);
  const [asking, setAsking] = useState<{ day: number; end: keyof Day } | null>(
    null,
  );
  const changed = JSON.stringify(form) !== JSON.stringify(first);
  useLeaveGuard(changed && !done);
  const week = form.workingHours;
  const setWeek = (workingHours: WorkingHours) =>
    setForm({ ...form, workingHours });
  const setDay = (index: number, day: Day | null) => {
    if (week) setWeek(week.map((old, i) => (i === index ? day : old)));
  };
  const open = week?.filter((day) => day !== null) ?? [];
  const sample = open[0];
  const wrong = open.some((day) => day.open >= day.close);
  const uneven = open.some(
    (day) => day.open !== sample.open || day.close !== sample.close,
  );
  const asked = asking && week?.[asking.day];
  return (
    <FormScreen>
      <ListCard>
        {[
          <SwitchRow
            key="appointment"
            title={profileMessages[locale].byAppointment}
            value={form.byAppointment}
            onChange={(byAppointment) => setForm({ ...form, byAppointment })}
            testID="hours-appointment"
          />,
          <SwitchRow
            key="hours"
            title={t.enable}
            value={week !== null}
            onChange={(on) => setWeek(on ? defaultHours() : null)}
            testID="hours-enable"
          />,
        ]}
      </ListCard>
      {week && (
        <>
          <ListCard>
            {week.map((day, index) => (
              <View key={index} style={styles.day}>
                <Text size={15} numberOfLines={1} style={{ flex: 1 }}>
                  {t.days[index]}
                </Text>
                {day ? (
                  <View style={styles.times}>
                    {(["open", "close"] as const).map((end) => {
                      const late = end === "close" && day.open >= day.close;
                      return (
                        <Tap
                          key={end}
                          testID={`hours-${index}-${end}`}
                          accessibilityLabel={`${t.days[index]}: ${end === "open" ? t.from : t.to} ${day[end]}`}
                          onPress={() => setAsking({ day: index, end })}
                          style={[
                            styles.time,
                            {
                              backgroundColor: colors.background,
                              borderColor: late ? colors.danger : colors.border,
                            },
                          ]}
                        >
                          <Text
                            size={15}
                            weight="medium"
                            tone={late ? "danger" : "foreground"}
                          >
                            {day[end]}
                          </Text>
                        </Tap>
                      );
                    })}
                  </View>
                ) : (
                  <Text size={14} tone="soft">
                    {t.closed}
                  </Text>
                )}
                <Toggle
                  title={t.days[index]}
                  value={day !== null}
                  onChange={(on) =>
                    setDay(
                      index,
                      on
                        ? { ...(sample ?? { open: "09:00", close: "18:00" }) }
                        : null,
                    )
                  }
                />
              </View>
            ))}
          </ListCard>
          {wrong && <Text tone="danger">{t.error}</Text>}
          {uneven && sample.open < sample.close && (
            <Button
              kind="outline"
              title={t.applyAll(ltr(`${sample.open}–${sample.close}`))}
              onPress={() =>
                setWeek(week.map((day) => (day ? { ...sample } : null)))
              }
            />
          )}
          <Text size={13} tone="soft">
            {strings[locale].israelTime}
          </Text>
        </>
      )}
      <Button
        title={strings[locale].save}
        busy={busy}
        disabled={!changed || wrong}
        onPress={() => void save(form)}
        testID="page-save"
      />
      <Sheet
        open={Boolean(asked)}
        scroll={false}
        title={asking ? t.days[asking.day] : undefined}
        onClose={() => setAsking(null)}
      >
        {asking && asked && (
          <FlatList
            data={quarters}
            style={{ height: 320 }}
            keyExtractor={(time) => time}
            initialScrollIndex={Math.max(
              0,
              quarters.indexOf(asked[asking.end]),
            )}
            getItemLayout={(_, index) => ({
              index,
              length: ROW,
              offset: ROW * index,
            })}
            renderItem={({ item }) => (
              <OptionRow
                title={ltr(item)}
                selected={item === asked[asking.end]}
                onPress={() => {
                  setDay(asking.day, { ...asked, [asking.end]: item });
                  setAsking(null);
                }}
              />
            )}
          />
        )}
      </Sheet>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  day: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    minHeight: 60,
    paddingEnd: 10,
    paddingStart: 16,
  },
  time: {
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
    height: 42,
    justifyContent: "center",
    width: 62,
  },
  // From left to right in both languages, like the hours on the page.
  times: { direction: "ltr", flexDirection: "row", gap: 6 },
});
