import type { PluginTheme } from "@getpaseo/plugin";
import type { ReactNode } from "react";
import { View } from "react-native";
import { type Tone, toneColor } from "../lib/status-style";

/** A raised section: surface1 with a border; `accentEdge` adds a 3px tone bar on the left. */
export function Panel({ theme, children, accentEdge, padding = 14, gap = 10 }: {
  theme: PluginTheme;
  children: ReactNode;
  accentEdge?: Tone;
  padding?: number;
  gap?: number;
}) {
  const { colors } = theme;
  return (
    <View
      style={{
        backgroundColor: colors.surface1,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 10,
        overflow: "hidden",
        padding,
        gap,
        ...(accentEdge ? { borderLeftWidth: 3, borderLeftColor: toneColor(colors, accentEdge) } : {}),
      }}
    >
      {children}
    </View>
  );
}
