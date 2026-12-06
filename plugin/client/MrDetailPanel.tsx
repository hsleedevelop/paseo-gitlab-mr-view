import {
  type PluginWorkspacePanelProps,
  useRpc,
  useWorkspace,
} from "@getpaseo/plugin/client";
import { ExternalLink, Loading, Markdown, ScrollView } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { mrGetRpc } from "../shared/contracts";
import { ErrorState } from "./ErrorState";
import { MrWorkspaceButton } from "./MrWorkspaceButton";
import { detailRegistry, parseTabState } from "./lib/detail-registry";
import { absolutizeLinks } from "./lib/links";
import { relativeTime } from "./lib/time";

const STATE_LABEL = { opened: "열림", closed: "닫힘", locked: "잠김", merged: "머지됨" } as const;

export function MrDetailPanel({ theme, layout, workspaceId, tab, revision, navigation }: PluginWorkspacePanelProps) {
  const cwd = useWorkspace(workspaceId, (w) => w.directory) ?? "";
  const persisted = parseTabState(tab.state);
  const claimed = persisted ?? detailRegistry.claim(workspaceId, tab.id);
  useEffect(() => {
    if (claimed === null) return;
    detailRegistry.register(tab.id, claimed);
    if (persisted === null) tab.setState({ iid: claimed });
  }, [claimed, persisted, tab]);
  const iid = claimed ?? 0;
  const [linkError, setLinkError] = useState<string | null>(null);
  const get = useRpc(mrGetRpc);
  const query = useQuery({
    queryKey: ["mr.get", cwd, iid, revision],
    queryFn: () => get({ cwd, iid }),
    enabled: claimed !== null,
  });
  const { colors } = theme;
  const pad = layout.compact ? 16 : 24;
  const muted = { color: colors.foregroundMuted, fontSize: 13 };

  const body = (content: ReactNode) => (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface0 }} contentContainerStyle={{ padding: pad, gap: 12 }}>
      {content}
    </ScrollView>
  );

  if (claimed === null) return body(<Text style={{ color: colors.foregroundMuted }}>표시할 MR이 없습니다. 오른쪽 MR 목록에서 선택하세요.</Text>);
  if (query.isPending) return body(<Loading />);
  const retry = () => void query.refetch();
  if (query.error) return body(<ErrorState theme={theme} error={{ code: "UNKNOWN", message: String(query.error) }} onRetry={retry} />);
  if (!query.data.ok) return body(<ErrorState theme={theme} error={query.data.error} onRetry={retry} />);

  const mr = query.data.mr;
  const row = (label: string, value: string) => (
    <Text style={{ color: colors.foreground }}>
      <Text style={muted}>{label} </Text>
      {value}
    </Text>
  );
  const names = (list: string[], empty: string) => (list.length ? list.join(", ") : empty);

  return body(
    <>
      <View style={{ gap: 4 }}>
        <Text style={{ color: colors.foreground, fontSize: layout.compact ? 18 : 22, fontWeight: "600" }}>
          <Text style={{ color: colors.foregroundMuted }}>!{mr.iid} </Text>
          {mr.title}
        </Text>
        <Text style={muted}>
          {STATE_LABEL[mr.state]}
          {" · "}{mr.authorName} · {relativeTime(mr.createdAt, new Date())} 생성 · {relativeTime(mr.updatedAt, new Date())} 갱신
        </Text>
        <Text style={{ color: colors.foreground, fontFamily: "monospace", fontSize: 13 }}>
          {mr.sourceBranch} → {mr.targetBranch}
        </Text>
        {mr.state === "opened" ? (
          <MrWorkspaceButton
            theme={theme}
            workspaceId={workspaceId}
            cwd={cwd}
            navigation={navigation}
            mr={{ iid: mr.iid, title: mr.title, sourceBranch: mr.sourceBranch }}
          />
        ) : null}
      </View>
      <View style={{ gap: 4, paddingVertical: 8, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border }}>
        {row("CI", mr.pipelineStatus ?? "없음")}
        {row("승인", names(mr.approvedBy, "없음"))}
        {row("리뷰어", names(mr.reviewers, "없음"))}
        {row("담당자", names(mr.assignees, "없음"))}
        {row("라벨", names(mr.labels, "없음"))}
      </View>
      {mr.description ? <Markdown>{absolutizeLinks(mr.description, mr.webUrl)}</Markdown> : <Text style={muted}>설명 없음</Text>}
      <ExternalLink
        href={mr.webUrl}
        accessibilityLabel="GitLab에서 열기"
        onError={(error) => setLinkError(`링크를 열지 못했습니다: ${error instanceof Error ? error.message : String(error)}`)}
      >
        GitLab에서 열기
      </ExternalLink>
      {linkError ? <Text style={{ color: colors.statusDanger, fontSize: 12 }}>{linkError}</Text> : null}
    </>,
  );
}
