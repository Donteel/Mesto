import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { mix, useTheme } from "./theme";

// The site's drawings (src/features/services/view.tsx).
const icons: Record<string, ReactNode> = {
  repair: (
    <Path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />
  ),
  cleaning: (
    <>
      <Path d="M12 3v7" />
      <Path d="M7.5 10h9l1.5 11h-12z" />
      <Path d="M10 15v6M14 15v6" />
    </>
  ),
  moving: (
    <>
      <Path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
      <Circle cx="7" cy="18" r="2" />
      <Circle cx="17" cy="18" r="2" />
    </>
  ),
  appliances: (
    <>
      <Rect x="3" y="4" width="18" height="12" rx="2" />
      <Path d="M8 20h8M12 16v4" />
    </>
  ),
  beauty: (
    <>
      <Circle cx="6" cy="6" r="3" />
      <Circle cx="6" cy="18" r="3" />
      <Path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" />
    </>
  ),
  health: (
    <Path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z" />
  ),
  education: (
    <>
      <Path d="m2 9 10-5 10 5-10 5z" />
      <Path d="M6 11v5c3 2 9 2 12 0v-5" />
    </>
  ),
  kids: (
    <>
      <Circle cx="12" cy="7" r="3" />
      <Path d="M6 21v-2a6 6 0 0 1 12 0v2" />
    </>
  ),
  sport: (
    <>
      <Path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12" />
    </>
  ),
  events: (
    <>
      <Rect x="3" y="7" width="18" height="13" rx="2" />
      <Circle cx="12" cy="13.5" r="3.5" />
      <Path d="M8 7l1.5-3h5L16 7" />
    </>
  ),
  design: (
    <>
      <Path d="M12 22a10 10 0 1 1 10-10c0 3-3 3-5 3h-2a2 2 0 0 0-1 3.7A2 2 0 0 1 12 22z" />
      <Circle cx="7.5" cy="10.5" r="1" />
      <Circle cx="12" cy="7.5" r="1" />
      <Circle cx="16.5" cy="10.5" r="1" />
    </>
  ),
  business: (
    <>
      <Rect x="3" y="7" width="18" height="13" rx="2" />
      <Path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" />
    </>
  ),
  auto: (
    <>
      <Path d="M5 16V11l2-5h10l2 5v5" />
      <Path d="M3 16h18v3H3z" />
      <Circle cx="7.5" cy="13" r="1" />
      <Circle cx="16.5" cy="13" r="1" />
    </>
  ),
  pets: (
    <>
      <Circle cx="5" cy="10" r="2" />
      <Circle cx="9" cy="5.5" r="2" />
      <Circle cx="15" cy="5.5" r="2" />
      <Circle cx="19" cy="10" r="2" />
      <Path d="M8 18c0-3 2-6 4-6s4 3 4 6-2 3-4 3-4 0-4-3z" />
    </>
  ),
  other: (
    <>
      <Circle cx="5" cy="12" r="1.5" />
      <Circle cx="12" cy="12" r="1.5" />
      <Circle cx="19" cy="12" r="1.5" />
    </>
  ),
};

export function ServiceIcon({ name }: { name: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        alignItems: "center",
        backgroundColor: mix(colors.primary, colors.surface, 0.12),
        borderRadius: 10,
        height: 30,
        justifyContent: "center",
        width: 30,
      }}
    >
      <Svg
        width={17}
        height={17}
        viewBox="0 0 24 24"
        fill="none"
        stroke={colors.primary}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {icons[name] ?? icons.other}
      </Svg>
    </View>
  );
}
