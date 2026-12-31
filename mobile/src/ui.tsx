import { Image, type ImageProps } from "expo-image";
import { useState, type ComponentProps, type ReactNode } from "react";
import {
  ActivityIndicator,
  I18nManager,
  Platform,
  Pressable,
  StyleSheet,
  Text as NativeText,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { authMessages } from "@/features/auth/messages";
import { initials } from "@/features/catalog/presentation";
import { useApp } from "./app-state";
import { fonts } from "./fonts";
import { siteCookie, siteUrl } from "./site";
import { strings } from "./strings";
import { alpha, radius, useTheme } from "./theme";

export { fonts };

export const isRTL = () =>
  Platform.OS === "web"
    ? document.documentElement.dir === "rtl"
    : I18nManager.isRTL;

/** Keeps "+7" and "(12)" in this order between Hebrew words. */
export const ltr = (text: string) => `\u200e${text}\u200e`;

/** The side where reading starts; Android mirrors "left" by itself. */
const startAlign = () => (Platform.OS === "web" && isRTL() ? "right" : "left");

export function Text({
  size = 15,
  weight = "regular",
  tone = "foreground",
  style,
  ...props
}: TextProps & {
  size?: number;
  weight?: keyof typeof fonts;
  tone?: "foreground" | "soft" | "primary" | "onPrimary" | "danger";
}) {
  const { colors } = useTheme();
  const color = {
    foreground: colors.foreground,
    soft: alpha(colors.foreground, 0.7),
    primary: colors.primary,
    onPrimary: colors.primaryForeground,
    danger: colors.danger,
  }[tone];
  return (
    <NativeText
      {...props}
      style={[
        {
          color,
          fontFamily: fonts[weight],
          fontSize: size,
          lineHeight: Math.round(size * 1.4),
          textAlign: startAlign(),
        },
        style,
      ]}
    />
  );
}

const icons = {
  search: (
    <Path d="M16 10.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0ZM15 15l5 5" />
  ),
  feed: <Path d="M4 5h16v5H4zM4 14h16v5H4z" />,
  chat: <Path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />,
  user: (
    <>
      <Circle cx="12" cy="8" r="3.5" />
      <Path d="M5 21v-2a7 7 0 0 1 14 0v2" />
    </>
  ),
  pin: (
    <>
      <Path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Z" />
      <Circle cx="12" cy="9" r="2.5" />
    </>
  ),
  photo: (
    <>
      <Rect x="3" y="4" width="18" height="16" rx="3" />
      <Circle cx="9" cy="10" r="2" />
      <Path d="m21 16-5-5-9 9" />
    </>
  ),
  phone: (
    <Path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
  ),
  whatsapp: (
    <>
      <Path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4Z" />
      <Path
        d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a5 5 0 0 1-2.2-2.2l.8-1-1-2Z"
        strokeWidth="1.4"
      />
    </>
  ),
  arrow: <Path d="M5 12h14m-6-6 6 6-6 6" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  edit: (
    <Path d="m4 20 1-4.5L16.5 4a2 2 0 0 1 3 0l.5.5a2 2 0 0 1 0 3L8.5 19 4 20ZM14.5 6l3.5 3.5" />
  ),
  trash: (
    <Path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />
  ),
  clock: (
    <>
      <Circle cx="12" cy="12" r="8.5" />
      <Path d="M12 7.5V12l3 2" />
    </>
  ),
  eye: (
    <>
      <Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <Circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <Path d="M4 4l16 16M9.9 5.8A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.7 3.4M6.3 7.3A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.2-1M10 10a3 3 0 0 0 4 4" />
  ),
  bell: <Path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15ZM10 20.5h4" />,
  lock: (
    <>
      <Rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <Path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  info: (
    <>
      <Circle cx="12" cy="12" r="8.5" />
      <Path d="M12 11v5M12 8h.01" />
    </>
  ),
  document: (
    <Path d="M7 3.5h7l4.5 4.5v12.5h-11.5ZM14 3.5V8h4.5M10 13h5M10 16.5h5" />
  ),
  list: (
    <Path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />
  ),
  up: <Path d="m6 15 6-6 6 6" />,
  down: <Path d="m6 9 6 6 6-6" />,
  signOut: (
    <Path d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10M15 8l4 4-4 4M19 12H9.5" />
  ),
  share: <Path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6" />,
  close: <Path d="m6 6 12 12M6 18 18 6" />,
  back: <Path d="M15 5l-7 7 7 7" />,
  forward: <Path d="M9 5l7 7-7 7" />,
  heart: (
    <Path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20Z" />
  ),
  star: (
    <Path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8Z" />
  ),
  send: <Path d="M4 12 20 4l-5 16-3.5-6.5ZM11.5 13.5 20 4" />,
  play: <Path d="M8 5.5v13l11-6.5Z" />,
  block: (
    <>
      <Circle cx="12" cy="12" r="8.5" />
      <Path d="m6 6 12 12" />
    </>
  ),
  settings: (
    <>
      <Circle cx="12" cy="12" r="3" />
      <Path d="M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4A2 2 0 0 0 4 9.9l.2.1a2 2 0 0 1 1 1.7v.5a2 2 0 0 1-1 1.8l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.8v-.5a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2Z" />
    </>
  ),
  check: <Path d="m5 12.5 4.5 4.5L19 7.5" />,
};
export type IconName = keyof typeof icons;
const mirrored = new Set<IconName>([
  "back",
  "forward",
  "send",
  "arrow",
  "list",
  "signOut",
]);

export function Icon({
  name,
  size = 22,
  color,
  fill = "none",
}: {
  name: IconName;
  size?: number;
  color?: string;
  fill?: string;
}) {
  const { colors } = useTheme();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke={color ?? colors.foreground}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={
        mirrored.has(name) && isRTL()
          ? { transform: [{ scaleX: -1 }] }
          : undefined
      }
    >
      {icons[name]}
    </Svg>
  );
}

export function Logo({ size = 26 }: { size?: number }) {
  const { dark } = useTheme();
  return (
    <Svg
      width={size * 1.5}
      height={size}
      viewBox="0 0 96 64"
      fill={dark ? "#f4f4f1" : "#27272a"}
    >
      <Path d="M49 8a29 29 0 0 1 45 24v27a1 1 0 0 1-1 1H77a1 1 0 0 1-1-1V32a11 11 0 0 0-16-9A33 33 0 0 0 49 8Z" />
      <Path d="M2 59V31a29 29 0 0 1 58 0v28a1 1 0 0 1-1 1H43a1 1 0 0 1-1-1V31a11 11 0 0 0-22 0v28a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1Z" />
    </Svg>
  );
}

/** Any press: the finger gets an answer at once, by a ripple on Android. */
export function Tap({
  style,
  children,
  dim = true,
  ...props
}: Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** False keeps the full color while there is nothing to press. */
  dim?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={{ color: alpha(colors.primary, 0.14), foreground: true }}
      {...props}
      style={({ pressed }) => [
        { overflow: "hidden" },
        style,
        pressed && Platform.OS !== "android" && { opacity: 0.7 },
        props.disabled && dim && { opacity: 0.5 },
      ]}
    >
      {children}
    </Pressable>
  );
}

/** A round press area for one picture, as in a screen's header. */
export function IconButton({
  name,
  title,
  ...props
}: {
  name: IconName;
  /** Read aloud in place of the picture. */
  title: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Tap {...props} accessibilityLabel={title} style={ui.round}>
      <Icon name={name} />
    </Tap>
  );
}

export function Button({
  title,
  icon,
  kind = "primary",
  busy = false,
  small = false,
  style,
  ...props
}: Omit<PressableProps, "style" | "children"> & {
  title: string;
  icon?: ReactNode;
  kind?: "primary" | "outline" | "danger";
  busy?: boolean;
  /** The lower one of the cards. */
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const primary = kind === "primary";
  return (
    <Tap
      {...props}
      disabled={busy || props.disabled}
      style={[
        ui.button,
        primary
          ? { backgroundColor: colors.primary }
          : {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
            },
        small && ui.buttonSmall,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator
          color={primary ? colors.primaryForeground : colors.primary}
        />
      ) : (
        <>
          {icon}
          <Text
            size={small ? 14 : 15}
            weight="semibold"
            tone={
              primary
                ? "onPrimary"
                : kind === "danger"
                  ? "danger"
                  : "foreground"
            }
            numberOfLines={1}
            style={{ flexShrink: 1 }}
          >
            {title}
          </Text>
        </>
      )}
    </Tap>
  );
}

export function Field({
  label,
  hint,
  error,
  end,
  style,
  ...props
}: TextInputProps & {
  label?: string;
  hint?: string;
  error?: string | false;
  /** Drawn inside the field, after the text. */
  end?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label && (
        <Text size={14} weight="medium">
          {label}
        </Text>
      )}
      <View style={{ justifyContent: "center" }}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={alpha(colors.foreground, 0.6)}
          cursorColor={colors.primary}
          {...props}
          style={[
            ui.field,
            {
              backgroundColor: colors.surface,
              borderColor: error ? colors.danger : colors.border,
              color: colors.foreground,
              textAlign: isRTL() ? "right" : "left",
            },
            props.multiline && ui.area,
            end !== undefined && { paddingEnd: 52 },
            style,
          ]}
        />
        {end !== undefined && <View style={ui.fieldEnd}>{end}</View>}
      </View>
      {error ? (
        <Text size={13} tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : (
        hint && (
          <Text size={13} tone="soft">
            {hint}
          </Text>
        )
      )}
    </View>
  );
}

/** With an eye that shows what is typed. */
export function PasswordField(props: ComponentProps<typeof Field>) {
  const t = authMessages[useApp().locale];
  const [visible, setVisible] = useState(false);
  return (
    <Field
      {...props}
      autoCapitalize="none"
      autoCorrect={false}
      secureTextEntry={!visible}
      maxLength={72}
      style={{ textAlign: "left", writingDirection: "ltr" }}
      end={
        <Tap
          accessibilityLabel={visible ? t.hidePassword : t.showPassword}
          onPress={() => setVisible(!visible)}
          style={ui.round}
        >
          <Icon name={visible ? "eyeOff" : "eye"} />
        </Tap>
      }
    />
  );
}

/** A picture of the site; private chat photos are asked for with the sign-in. */
export function SiteImage({
  path,
  mine = false,
  ...props
}: Omit<ImageProps, "source"> & {
  path: string;
  /** A photo of the person's own page, which may not be public yet. */
  mine?: boolean;
}) {
  const { site, session } = useApp();
  const own = /^\/api\/account\/avatar\/([0-9a-f-]{36})$/.exec(path);
  const source: ImageProps["source"] =
    own && site && session
      ? {
          uri: `${site.config.supabaseUrl}/storage/v1/object/authenticated/account-avatars/${own[1]}.webp`,
          headers: {
            apikey: site.config.supabaseKey,
            Authorization: `Bearer ${session.access_token}`,
          },
          cacheKey: path,
        }
      : mine && site && session
        ? {
            uri: siteUrl(path),
            headers: { Cookie: siteCookie(site.config, session) },
            cacheKey: `mine:${path}`,
          }
        : { uri: siteUrl(path) };
  return (
    <Image
      accessible={false}
      contentFit="cover"
      transition={150}
      recyclingKey={path}
      {...props}
      source={source}
    />
  );
}

export function Avatar({
  name,
  path,
  size,
  mine = false,
  team = false,
}: {
  name: string;
  path: string | null;
  size: number;
  mine?: boolean;
  team?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        alignItems: "center",
        backgroundColor: colors.muted,
        borderRadius: size / 2,
        height: size,
        justifyContent: "center",
        overflow: "hidden",
        width: size,
      }}
    >
      {team ? (
        <Logo size={size * 0.36} />
      ) : path ? (
        <SiteImage mine={mine} path={path} style={StyleSheet.absoluteFill} />
      ) : (
        <Text size={size * 0.36} weight="medium" tone="primary">
          {initials(name)}
        </Text>
      )}
    </View>
  );
}

export function Chip({
  title,
  icon,
  selected = false,
  framed = false,
  onPress,
}: {
  title: string;
  icon?: IconName;
  /** White with a border, for a choice on the page's own background. */
  framed?: boolean;
  selected?: boolean;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const color = selected ? colors.primaryForeground : colors.foreground;
  const content = (
    <>
      {icon && <Icon name={icon} size={16} color={color} />}
      <Text
        size={14}
        weight={onPress ? "medium" : "regular"}
        numberOfLines={1}
        style={{ color, flexShrink: 1 }}
      >
        {title}
      </Text>
    </>
  );
  const box: ViewStyle = {
    alignItems: "center",
    backgroundColor: selected
      ? colors.primary
      : framed
        ? colors.surface
        : colors.muted,
    borderColor: selected ? colors.primary : colors.border,
    borderRadius: 999,
    borderWidth: framed ? 1 : 0,
    flexDirection: "row",
    gap: 6,
    maxWidth: "100%",
    minHeight: onPress ? 40 : 32,
    paddingHorizontal: onPress ? 14 : 12,
  };
  return onPress ? (
    <Tap
      onPress={onPress}
      accessibilityState={{ selected }}
      style={box}
      hitSlop={4}
    >
      {content}
    </Tap>
  ) : (
    <View style={box}>{content}</View>
  );
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.card,
          borderWidth: 1,
          padding: 16,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Loading() {
  const { colors } = useTheme();
  return (
    <View style={ui.center}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

export function Notice({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={ui.center}>
      <Text size={17} weight="medium" style={{ textAlign: "center" }}>
        {title}
      </Text>
      {action && <Button title={action} onPress={onAction} />}
    </View>
  );
}

export function Offline({ onRetry }: { onRetry: () => void }) {
  const t = strings[useApp().locale];
  return <Notice title={t.offline} action={t.retry} onAction={onRetry} />;
}

const ui = StyleSheet.create({
  round: {
    alignItems: "center",
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  button: {
    alignItems: "center",
    borderRadius: 14,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 20,
  },
  buttonSmall: {
    borderRadius: 12,
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 10,
  },
  center: {
    alignItems: "center",
    flexGrow: 1,
    gap: 20,
    justifyContent: "center",
    minHeight: 220,
    padding: 32,
  },
  area: { minHeight: 120, paddingTop: 12, textAlignVertical: "top" },
  fieldEnd: { end: 4, position: "absolute" },
  field: {
    borderRadius: 14,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
});
