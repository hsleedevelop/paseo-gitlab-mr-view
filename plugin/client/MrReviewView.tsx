import type { PluginTheme } from "@getpaseo/plugin";
import { useRpc } from "@getpaseo/plugin/client";
import { Loading, TextInput } from "@getpaseo/plugin/client/ui";
import { type ReactNode, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { mrCommentRpc, type MrDetail } from "../shared/contracts";
import { ErrorState } from "./ErrorState";
import { writeErrorText } from "./lib/write-error";
import { ThreadCard } from "./ThreadCard";
import { ActionButton } from "./ui/ActionButton";
import { Panel } from "./ui/Panel";
import { useDiscussions } from "./lib/discussions-query";
import { useDrafts } from "./lib/drafts-query";
import { PendingReviewCard } from "./PendingReviewCard";
import { draftKey, draftStore, useDraft } from "./lib/draft-store";
import { useReviewWrite } from "./lib/review-write";

type Props = {
  theme: PluginTheme;
  tabId: string;
  cwd: string;
  revision: number | undefined;
  mr: Pick<MrDetail, "iid" | "state" | "webUrl">;
};

export function MrReviewView({ theme, tabId, cwd, revision, mr }: Props) {
  const { colors } = theme;
  const [filter, setFilter] = useState<"unresolved" | "all">("unresolved");
  const discussions = useDiscussions(cwd, mr.iid, revision);
  const drafts = useDrafts(cwd, mr.iid, revision);
  const comment = useRpc(mrCommentRpc);
  const key = draftKey(tabId, "comment");
  const [draft, setDraft] = useDraft(key);
  const write = useReviewWrite({
    mutationKey: ["gitlab-mr.comment", cwd, mr.iid],
    call: (body: string) => comment({ cwd, iid: mr.iid, body }),
    draft: key,
    postedText: (body: string) => body,
    successMessage: "코멘트를 등록했습니다",
    cwd,
    iid: mr.iid,
  });
  const canWrite = mr.state === "opened";
  const submit = () => {
    if (write.isBusy()) return;
    const body = draftStore.get(key);
    if (body.trim() === "") return;
    write.run(body);
  };

  const filterButton = (target: "unresolved" | "all", label: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: filter === target }}
      onPress={() => setFilter(target)}
    >
      <Text style={{ color: filter === target ? colors.accent : colors.foregroundMuted, fontSize: 13, fontWeight: filter === target ? "600" : "400" }}>
        {label}
      </Text>
    </Pressable>
  );

  let list: ReactNode;
  if (discussions.isPending) list = <Loading />;
  else if (discussions.error) {
    list = <ErrorState theme={theme} error={{ code: "UNKNOWN", message: String(discussions.error) }} onRetry={() => void discussions.refetch()} />;
  } else if (!discussions.data.ok) {
    list = <ErrorState theme={theme} error={discussions.data.error} onRetry={() => void discussions.refetch()} />;
  } else {
    const threads = discussions.data.threads.filter((t) => filter === "all" || (t.resolvable && !t.resolved));
    list =
      threads.length === 0 ? (
        <Text style={{ color: colors.foregroundMuted }}>{filter === "all" ? "코멘트가 없습니다" : "미해결 스레드가 없습니다"}</Text>
      ) : (
        <View style={{ gap: 10 }}>
          {threads.map((thread) => (
            <ThreadCard
              key={thread.id}
              theme={theme}
              tabId={tabId}
              cwd={cwd}
              iid={mr.iid}
              mrWebUrl={mr.webUrl}
              thread={thread}
              canWrite={canWrite}
            />
          ))}
        </View>
      );
  }

  return (
    <View style={{ gap: 12 }}>
      {drafts.data?.ok ? (
        <PendingReviewCard theme={theme} cwd={cwd} iid={mr.iid} mrWebUrl={mr.webUrl} drafts={drafts.data.drafts} canWrite={canWrite} />
      ) : null}
      <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
        {filterButton("unresolved", "미해결")}
        {filterButton("all", "전체")}
        <Pressable accessibilityRole="button" accessibilityLabel="새로고침" onPress={() => void Promise.all([discussions.refetch(), drafts.refetch()])}>
          <Text style={{ color: colors.accent }}>{discussions.isFetching || drafts.isFetching ? "…" : "⟳"}</Text>
        </Pressable>
      </View>
      {list}
      {canWrite ? (
        <Panel theme={theme} gap={8}>
          <TextInput
            multiline
            value={draft}
            onChangeText={setDraft}
            placeholder="새 코멘트 입력…"
            placeholderTextColor={colors.foregroundMuted}
            style={{ color: colors.foreground, backgroundColor: colors.surface0, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 8, minHeight: 60 }}
          />
          <View style={{ flexDirection: "row" }}>
            <ActionButton
              theme={theme}
              variant="primary"
              label={write.pending ? "게시 중…" : "등록"}
              accessibilityLabel="등록"
              disabled={write.pending || draft.trim() === ""}
              onPress={submit}
            />
          </View>
          {write.lastError ? <Text style={{ color: colors.statusDanger, fontSize: 12 }}>{writeErrorText(write.lastError)}</Text> : null}
        </Panel>
      ) : null}
    </View>
  );
}
