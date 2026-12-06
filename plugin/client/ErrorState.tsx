import type { PluginTheme } from "@getpaseo/plugin";
import { Pressable, Text, View } from "react-native";
import type { MrError } from "../shared/contracts";

const COPY: Record<MrError["code"], string> = {
  NO_DIRECTORY: "이 워크스페이스에는 저장소가 없습니다.",
  NOT_GITLAB: "이 저장소의 git remote가 glab에 등록된 GitLab 프로젝트를 가리키지 않습니다.",
  GLAB_NOT_FOUND: "glab을 찾을 수 없습니다. `brew install glab` 후 다시 시도하세요.",
  AUTH: "GitLab 인증에 실패했습니다. 터미널에서 `glab auth status`를 확인하세요.",
  NETWORK: "GitLab에 연결하지 못했습니다.",
  UNKNOWN: "MR 정보를 불러오지 못했습니다.",
};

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
