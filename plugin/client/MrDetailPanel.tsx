import {
  type PluginWorkspacePanelProps,
  useRpc,
  useWorkspace,
} from "@getpaseo/plugin/client";
import { Loading, ScrollView } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect } from "react";
import { Text } from "react-native";
import { mrGetRpc } from "../shared/contracts";
import { ErrorState } from "./ErrorState";
import { DetailTabs } from "./DetailTabs";
import { MrHeader } from "./MrHeader";
import { MrOverview } from "./MrOverview";
import { MrReviewView } from "./MrReviewView";
import { type DetailView, detailRegistry, parseTabState, parseTabView } from "./lib/detail-registry";
import { useDiscussions } from "./lib/discussions-query";
import { useDrafts } from "./lib/drafts-query";

export function MrDetailPanel({ theme, layout, workspaceId, tab, revision, navigation }: PluginWorkspacePanelProps) {
  const cwd = useWorkspace(workspaceId, (w) => w.directory) ?? "";
  const persisted = parseTabState(tab.state);
  const claimed = persisted ?? detailRegistry.claim(workspaceId, tab.id);
  useEffect(() => {
    if (claimed === null) return;
    detailRegistry.register(tab.id, claimed);
    if (persisted === null) tab.setState({ iid: claimed, view: "overview" });
  }, [claimed, persisted, tab]);
  const iid = claimed ?? 0;
  const view = parseTabView(tab.state);
  const setView = (next: DetailView) => tab.setState({ iid, view: next });
  const get = useRpc(mrGetRpc);
  const query = useQuery({
    queryKey: ["mr.get", cwd, iid, revision],
    queryFn: () => get({ cwd, iid }),
    enabled: claimed !== null,
  });
  const discussions = useDiscussions(cwd, iid, revision);
  const threads = discussions.data?.ok === true ? discussions.data.threads : null;
  const counts = threads ? { unresolved: threads.filter((t) => t.resolvable && !t.resolved).length, total: threads.length } : null;
  const drafts = useDrafts(cwd, iid, revision);
  const pending = drafts.data?.ok === true ? drafts.data.drafts.length : null;
  const { colors } = theme;
  const pad = layout.compact ? 16 : 24;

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

  return body(
    <>
      <MrHeader theme={theme} compact={layout.compact} workspaceId={workspaceId} cwd={cwd} navigation={navigation} mr={mr} />
      <DetailTabs theme={theme} view={view} onChange={setView} counts={counts} pending={pending} />
      {view === "overview" ? (
        <MrOverview theme={theme} mr={mr} />
      ) : (
        <MrReviewView theme={theme} tabId={tab.id} cwd={cwd} revision={revision} mr={mr} />
      )}
    </>,
  );
}
