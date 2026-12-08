import type { PluginTheme } from "@getpaseo/plugin";
import { Text, View } from "react-native";
import { type Tone, toneColor } from "../lib/status-style";

export function Badge({ theme, label, tone }: { theme: PluginTheme; label: string; tone: Tone }) {
  const color = toneColor(theme.colors, tone);
  return (
    <View style={{ borderWidth: 1, borderColor: color, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 }}>
      <Text style={{ color, fontSize: 12 }}>{label}</Text>
    </View>
  );
}
