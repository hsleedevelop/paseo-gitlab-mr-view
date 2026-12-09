import type { PluginTheme } from "@getpaseo/plugin";
import { openExternalUrl, type PluginWorkspacePanelProps } from "@getpaseo/plugin/client";
import { useState } from "react";
import { Text, View } from "react-native";
import type { MrDetail } from "../shared/contracts";
import { ApproveToggle } from "./ApproveToggle";
import { MrAgentButton } from "./MrAgentButton";
import { MrWorkspaceButton } from "./MrWorkspaceButton";
import { ciTone, stateTone, toneColor } from "./lib/status-style";
import { relativeTime } from "./lib/time";
import { ActionButton } from "./ui/ActionButton";
import { Badge } from "./ui/Badge";
import { Chip } from "./ui/Chip";
import { MetaCell } from "./ui/MetaCell";
import { Panel } from "./ui/Panel";

const STATE_LABEL = { opened: "열림", closed: "닫힘", locked: "잠김", merged: "머지됨" } as const;

type Props = {
  theme: PluginTheme;
  compact: boolean;
  workspaceId: string;
  cwd: string;
  navigation: PluginWorkspacePanelProps["navigation"];
  mr: MrDetail;
};

export function MrHeader({ theme, compact, workspaceId, cwd, navigation, mr }: Props) {
  const [linkError, setLinkError] = useState<string | null>(null);
  const { colors } = theme;
  const muted = { color: colors.foregroundMuted, fontSize: 13 };
  const names = (list: string[]) => (list.length ? list.join(", ") : "없음");
  const value = (text: string, empty: boolean) => (
    <Text style={{ color: empty ? colors.foregroundMuted : colors.foreground, fontSize: 13 }}>{text}</Text>
  );
  const now = new Date();

  return (
    <Panel theme={theme}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <Badge theme={theme} label={STATE_LABEL[mr.state]} tone={stateTone(mr.state)} />
        {mr.draft ? <Badge theme={theme} label="Draft" tone="warning" /> : null}
        <Text style={muted}>
          {mr.authorName} · {relativeTime(mr.createdAt, now)} 생성 · {relativeTime(mr.updatedAt, now)} 갱신
        </Text>
      </View>
      <Text style={{ color: colors.foreground, fontSize: compact ? 18 : 21, fontWeight: "600" }}>
        <Text style={{ color: colors.foregroundMuted, fontWeight: "500" }}>!{mr.iid} </Text>
        {mr.title}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
        <Chip theme={theme} label={mr.sourceBranch} />
        <Text style={muted}>→</Text>
        <Chip theme={theme} label={mr.targetBranch} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 8 }}>
        {mr.state === "opened" ? (
          <MrWorkspaceButton
            theme={theme}
            workspaceId={workspaceId}
            cwd={cwd}
            navigation={navigation}
            mr={{ iid: mr.iid, title: mr.title, sourceBranch: mr.sourceBranch }}
          />
        ) : null}
        <ApproveToggle theme={theme} cwd={cwd} mr={mr} />
        {mr.state === "opened" ? (
          <MrAgentButton
            theme={theme}
            workspaceId={workspaceId}
            cwd={cwd}
            navigation={navigation}
            mr={{ iid: mr.iid, title: mr.title, sourceBranch: mr.sourceBranch }}
          />
        ) : null}
        <ActionButton
          theme={theme}
          variant="secondary"
          label="GitLab에서 열기"
          onPress={() => {
            setLinkError(null);
            openExternalUrl(mr.webUrl).catch((error: unknown) =>
              setLinkError(`링크를 열지 못했습니다: ${error instanceof Error ? error.message : String(error)}`),
            );
          }}
        />
      </View>
      {linkError ? <Text style={{ color: colors.statusDanger, fontSize: 12 }}>{linkError}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <MetaCell theme={theme} label="CI" compact={compact}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: toneColor(colors, ciTone(mr.pipelineStatus)) }} />
            {value(mr.pipelineStatus ?? "없음", mr.pipelineStatus === null)}
          </View>
        </MetaCell>
        <MetaCell theme={theme} label="승인" compact={compact}>{value(names(mr.approvedBy), !mr.approvedBy.length)}</MetaCell>
        <MetaCell theme={theme} label="리뷰어" compact={compact}>{value(names(mr.reviewers), !mr.reviewers.length)}</MetaCell>
        <MetaCell theme={theme} label="담당자" compact={compact}>{value(names(mr.assignees), !mr.assignees.length)}</MetaCell>
        <MetaCell theme={theme} label="라벨" compact={compact}>{value(names(mr.labels), !mr.labels.length)}</MetaCell>
      </View>
    </Panel>
  );
}
