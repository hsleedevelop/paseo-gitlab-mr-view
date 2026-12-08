import type { PluginTheme } from "@getpaseo/plugin";
import type { ReactNode } from "react";
import { Text, View } from "react-native";

export function MetaCell({ theme, label, children, compact }: {
  theme: PluginTheme;
  label: string;
  children: ReactNode;
  compact: boolean;
}) {
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface2,
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 7,
        gap: 2,
        ...(compact ? { width: "48%" } : { minWidth: 140, flexGrow: 1 }),
      }}
    >
      <Text style={{ color: theme.colors.foregroundMuted, fontSize: 12 }}>{label}</Text>
      {children}
    </View>
  );
}
