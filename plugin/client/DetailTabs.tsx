import type { PluginTheme } from "@getpaseo/plugin";
import { Pressable, Text, View } from "react-native";
import type { DetailView } from "./lib/detail-registry";
import { Badge } from "./ui/Badge";

type Props = {
  theme: PluginTheme;
  view: DetailView;
  onChange(view: DetailView): void;
  counts: { unresolved: number; total: number } | null;
  pending: number | null;
};

export function DetailTabs({ theme, view, onChange, counts, pending }: Props) {
  const { colors } = theme;
  const tab = (target: DetailView, label: string, extra?: React.ReactNode) => {
    const on = view === target;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: on }}
        onPress={() => onChange(target)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingHorizontal: 12,
          paddingVertical: 8,
          marginBottom: -1,
          borderBottomWidth: 2,
          borderBottomColor: on ? colors.accent : "transparent",
        }}
      >
        <Text style={{ color: on ? colors.foreground : colors.foregroundMuted, fontWeight: on ? "600" : "400" }}>{label}</Text>
        {extra}
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.border }}>
      {tab("overview", "개요")}
      {tab(
        "review",
        "리뷰",
        <>
          {counts !== null ? <Badge theme={theme} label={`전체 ${counts.total} · 미해결 ${counts.unresolved}`} tone="muted" /> : null}
          {pending ? <Badge theme={theme} label={`보류 ${pending}`} tone="warning" /> : null}
        </>,
      )}
    </View>
  );
}
