import { useState } from "react";
import { Pressable, View } from "react-native";
import { splitTextLinks } from "@/lib/text-links";
import { openLink } from "./links";
import { Text } from "./ui";

/** A text that opens in full by a press; web addresses in it work. */
export function LongText({
  children,
  more,
  less,
  limit = 280,
  links = false,
}: {
  children: string;
  more: string;
  less?: string;
  limit?: number;
  links?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const long =
    children.length > limit || children.split("\n").length > limit / 40;
  const lines = long && !open ? Math.round(limit / 45) : undefined;
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ textAlign: "auto" }} numberOfLines={lines}>
        {links
          ? splitTextLinks(children).map((part, index) =>
              part.href ? (
                <Text
                  key={index}
                  tone="primary"
                  accessibilityRole="link"
                  onPress={() => openLink(part.href!)}
                >
                  {part.text}
                </Text>
              ) : (
                part.text
              ),
            )
          : children}
      </Text>
      {long && (!open || less) && (
        <Pressable
          accessibilityRole="button"
          hitSlop={10}
          onPress={() => setOpen(!open)}
        >
          <Text weight="medium" tone="primary">
            {open ? less : more}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
