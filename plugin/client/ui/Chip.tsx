import type { PluginTheme } from "@getpaseo/plugin";
import { Text, View } from "react-native";

/** A code-ish token: branch name, file:line. */
export function Chip({ theme, label }: { theme: PluginTheme; label: string }) {
  return (
    <View style={{ backgroundColor: theme.colors.surface2, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
      <Text style={{ color: theme.colors.foreground, fontFamily: "monospace", fontSize: 12 }}>{label}</Text>
    </View>
  );
}
