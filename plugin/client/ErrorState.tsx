import type { PluginTheme } from "@getpaseo/plugin";
import { Pressable, Text, View } from "react-native";
import type { MrError } from "../shared/contracts";
import { COPY } from "./lib/error-copy";

const RETRYABLE = new Set<MrError["code"]>(["NETWORK", "UNKNOWN", "AUTH"]);

export function ErrorState({ error, onRetry, theme }: { error: MrError; onRetry(): void; theme: PluginTheme }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: theme.colors.statusDanger }}>{COPY[error.code]}</Text>
      {error.code === "UNKNOWN" || error.code === "NETWORK" ? (
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: 12 }} numberOfLines={4}>
          {error.message.replace(/\s+/g, " ").trim()}
        </Text>
      ) : null}
      {RETRYABLE.has(error.code) ? (
        <Pressable accessibilityRole="button" accessibilityLabel="다시 시도" onPress={onRetry}>
          <Text style={{ color: theme.colors.accent }}>다시 시도</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
