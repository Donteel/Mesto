import { ScrollView, type ScrollViewProps } from "react-native";

/** The iPhone itself settles a sideways row against the swipe back. */
export function SideScroll(props: ScrollViewProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} {...props} />
  );
}
