import type { PluginTheme } from "@getpaseo/plugin";
import { Pressable, Text } from "react-native";

export type ActionVariant = "primary" | "secondary" | "danger-text";

export function ActionButton({ theme, label, onPress, variant, disabled = false, accessibilityLabel }: {
  theme: PluginTheme;
  label: string;
  onPress(): void;
  variant: ActionVariant;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const { colors } = theme;
  const box =
    variant === "primary"
      ? { backgroundColor: colors.accent, borderColor: colors.accent }
      : variant === "secondary"
        ? { backgroundColor: colors.surface2, borderColor: colors.border }
        : null;
  const textColor = variant === "primary" ? colors.accentForeground : variant === "secondary" ? colors.foreground : colors.statusDanger;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        opacity: disabled ? 0.5 : 1,
        ...(box ? { ...box, borderWidth: 1, borderRadius: 7, paddingHorizontal: 12, paddingVertical: 6 } : { paddingVertical: 2 }),
      }}
    >
      <Text style={{ color: textColor, fontSize: 13, fontWeight: variant === "primary" ? "600" : "400" }}>{label}</Text>
    </Pressable>
  );
}
