import {
  type PluginWorkspacePanelProps,
  useRpc,
  useWorkspace,
  useWorkspaceLayout,
} from "@getpaseo/plugin/client";
import { FlatList, Loading } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { type Filter, type MrSummary, mrListRpc } from "../shared/contracts";
import { ErrorState } from "./ErrorState";
import { detailRegistry, detailTabIds } from "./lib/detail-registry";
import { relativeTime } from "./lib/time";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "mine", label: "내 MR" },
  { value: "review", label: "리뷰 요청됨" },
];

export function MrListPanel({ theme, layout, workspaceId }: PluginWorkspacePanelProps) {
  const cwd = useWorkspace(workspaceId, (w) => w.directory) ?? "";
  const workspaceLayout = useWorkspaceLayout(workspaceId);
  const list = useRpc(mrListRpc);
  const [filter, setFilter] = useState<Filter>("all");
  const query = useQuery({
    queryKey: ["mr.list", cwd, filter],
    queryFn: () => list({ cwd, filter }),
    staleTime: 30_000,
  });
  const { colors } = theme;
  const pad = layout.compact ? 12 : 16;

  const [openError, setOpenError] = useState<string | null>(null);
  const openDetail = (iid: number) => {
    setOpenError(null);
    try {
      const state = workspaceLayout.get();
      const existing = detailRegistry.findTab(detailTabIds(state.tabs), iid);
      if (existing) {
        workspaceLayout.focus(existing);
        return;
      }
      // The list lives in the Explorer; send the detail tab to the main pane.
      const main = state.panes.find((p) => p.kind === "main");
      // Queue before opening: the new tab claims the iid when it mounts, which may happen during open().
      detailRegistry.enqueue(workspaceId, iid);
      try {
        workspaceLayout.open(
          { panelId: "mr-detail" },
          { intent: "new", placement: main ? { type: "pane", paneId: main.id } : { type: "focused" } },
        );
      } catch (error) {
        detailRegistry.cancel(workspaceId, iid);
        throw error;
      }
    } catch (error) {
      setOpenError(`MR 탭을 열지 못했습니다: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const renderRow = ({ item }: { item: MrSummary }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`MR ${item.iid} ${item.title}`}
      onPress={() => openDetail(item.iid)}
      style={({ pressed }) => ({
        paddingHorizontal: pad,
        paddingVertical: 8,
        backgroundColor: pressed ? colors.surface1 : "transparent",
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      })}
    >
      <Text style={{ color: colors.foreground }} numberOfLines={2}>
        <Text style={{ color: colors.foregroundMuted }}>!{item.iid} </Text>
        {item.title}
      </Text>
      <Text style={{ color: colors.foregroundMuted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>
        {item.authorName} · {relativeTime(item.updatedAt, new Date())} · {item.sourceBranch}
      </Text>
    </Pressable>
  );

  const data = query.data;
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface0 }}>
      <View style={{ padding: pad, gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ color: colors.foregroundMuted, fontSize: 12, flexShrink: 1 }} numberOfLines={1}>
            {data?.ok ? data.projectPath : " "}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="새로고침"
            onPress={() => void query.refetch()}
            disabled={query.isFetching}
          >
            <Text style={{ color: query.isFetching ? colors.foregroundMuted : colors.accent }}>
              {query.isFetching ? "불러오는 중" : "새로고침"}
            </Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {FILTERS.map((f) => {
            const active = f.value === filter;
            return (
              <Pressable
                key={f.value}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setFilter(f.value)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 6,
                  backgroundColor: active ? colors.accent : colors.surface1,
                }}
              >
                <Text style={{ color: active ? colors.accentForeground : colors.foreground, fontSize: 12 }}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {openError ? <Text style={{ color: colors.statusDanger, fontSize: 12 }}>{openError}</Text> : null}
      </View>
      {query.isPending ? (
        <View style={{ padding: pad }}>
          <Loading />
        </View>
      ) : query.error ? (
        <View style={{ padding: pad }}>
          <ErrorState
            theme={theme}
            error={{ code: "UNKNOWN", message: String(query.error) }}
            onRetry={() => void query.refetch()}
          />
        </View>
      ) : data && !data.ok ? (
        <View style={{ padding: pad }}>
          <ErrorState theme={theme} error={data.error} onRetry={() => void query.refetch()} />
        </View>
      ) : data && data.items.length === 0 ? (
        <Text style={{ color: colors.foregroundMuted, padding: pad }}>열린 MR이 없습니다.</Text>
      ) : (
        <FlatList data={data?.ok ? data.items : []} keyExtractor={(m) => String(m.iid)} renderItem={renderRow} />
      )}
    </View>
  );
}
