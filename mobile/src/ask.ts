import { useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { Alert, Platform } from "react-native";
import { useApp } from "./app-state";
import { strings } from "./strings";

/** Asks before something that cannot be taken back. */
export function confirmed(
  title: string,
  yes: string,
  no: string,
  run: () => void,
  note?: string,
) {
  if (Platform.OS === "web") {
    if (window.confirm(note ? `${title}\n${note}` : title)) run();
    return;
  }
  Alert.alert(title, note, [
    { text: no, style: "cancel" },
    { text: yes, style: "destructive", onPress: run },
  ]);
}

/** A way back that would lose typed text asks first; a swipe too. */
export function useLeaveGuard(changed: boolean) {
  const t = strings[useApp().locale];
  const navigation = useNavigation();
  usePreventRemove(changed, ({ data }) =>
    confirmed(t.leave, t.leaveYes, t.cancel, () =>
      navigation.dispatch(data.action),
    ),
  );
}
