import type { PluginTheme } from "@getpaseo/plugin";
import { useRpc } from "@getpaseo/plugin/client";
import { Markdown } from "@getpaseo/plugin/client/ui";
import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { Text, View } from "react-native";
import { type DraftNote, mrDraftDeleteRpc, mrDraftsPublishRpc, mrDraftsRpc, type WriteResult } from "../shared/contracts";
import { discussionsKey } from "./lib/discussions-query";
import { draftsKey } from "./lib/drafts-query";
import { absolutizeLinks } from "./lib/links";
import { isDeletedLine, positionText } from "./lib/position-label";
import { ActionButton } from "./ui/ActionButton";
import { Badge } from "./ui/Badge";
import { Chip } from "./ui/Chip";
import { Panel } from "./ui/Panel";
import { useReviewWrite } from "./lib/review-write";
import { writeErrorText } from "./lib/write-error";

type Props = {
  theme: PluginTheme;
  cwd: string;
  iid: number;
  mrWebUrl: string;
  drafts: readonly DraftNote[];
  canWrite: boolean;
};

export function PendingReviewCard({ theme, cwd, iid, mrWebUrl, drafts, canWrite }: Props) {
  const { colors } = theme;
  const publish = useRpc(mrDraftsPublishRpc);
  const fetchDrafts = useRpc(mrDraftsRpc);
  const queryClient = useQueryClient();
  const deleting = useIsMutating({ mutationKey: ["gitlab-mr.draftDelete", cwd, iid] }) > 0;
  const write = useReviewWrite({
    mutationKey: ["gitlab-mr.draftsPublish", cwd, iid],
    // bulk_publish publishes every draft of the user: only go ahead if the list on screen is current.
    call: async (): Promise<WriteResult> => {
      const fresh = await fetchDrafts({ cwd, iid });
      if (!fresh.ok) return fresh;
      const shown = new Set(drafts.map((d) => d.id));
      if (fresh.drafts.length !== shown.size || fresh.drafts.some((d) => !shown.has(d.id))) {
        await queryClient.invalidateQueries({ queryKey: draftsKey(cwd, iid) });
        return { ok: false, error: { code: "UNKNOWN", message: "보류 중 리뷰가 바뀌었습니다. 확인 후 다시 게시하세요" } };
      }
      return publish({ cwd, iid });
    },
    invalidateKeys: [draftsKey(cwd, iid), discussionsKey(cwd, iid)],
    successMessage: "리뷰를 게시했습니다",
    cwd,
    iid,
  });
  if (drafts.length === 0) return null;

  return (
    <Panel theme={theme} accentEdge="warning" gap={8}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Text style={{ color: colors.foreground, fontWeight: "600" }}>보류 중 리뷰 · {drafts.length}</Text>
        {canWrite ? (
          <ActionButton
            theme={theme}
            variant="primary"
            label={write.pending ? "게시 중…" : "리뷰 게시"}
            accessibilityLabel={`리뷰 게시 (${drafts.length})`}
            disabled={write.pending || deleting}
            onPress={() => {
              if (write.isBusy() || queryClient.isMutating({ mutationKey: ["gitlab-mr.draftDelete", cwd, iid] }) > 0) return;
              write.run(undefined);
            }}
          />
        ) : null}
      </View>
      <Text style={{ color: colors.foregroundMuted, fontSize: 12 }}>아직 다른 사람에게 보이지 않습니다. 게시하면 공개됩니다.</Text>
      {canWrite && write.lastError ? <Text style={{ color: colors.statusDanger, fontSize: 12 }}>{writeErrorText(write.lastError)}</Text> : null}
      {drafts.map((draft) => (
        <DraftItem key={draft.id} theme={theme} cwd={cwd} iid={iid} mrWebUrl={mrWebUrl} draft={draft} canWrite={canWrite} />
      ))}
    </Panel>
  );
}

type ItemProps = Omit<Props, "drafts"> & { draft: DraftNote };

function DraftItem({ theme, cwd, iid, mrWebUrl, draft, canWrite }: ItemProps) {
  const { colors } = theme;
  const del = useRpc(mrDraftDeleteRpc);
  const queryClient = useQueryClient();
  const publishing = useIsMutating({ mutationKey: ["gitlab-mr.draftsPublish", cwd, iid] }) > 0;
  const write = useReviewWrite({
    mutationKey: ["gitlab-mr.draftDelete", cwd, iid, draft.id],
    call: async () => {
      const result = await del({ cwd, iid, draftId: draft.id });
      // Already gone on the server: drop the stale item.
      if (!result.ok && result.error.code === "NOT_FOUND") await queryClient.invalidateQueries({ queryKey: draftsKey(cwd, iid) });
      return result;
    },
    invalidateKeys: [draftsKey(cwd, iid)],
    successMessage: "초안을 삭제했습니다",
    cwd,
    iid,
  });
  const position = positionText(draft.position);
  return (
    <View style={{ gap: 4, paddingTop: 8, borderTopWidth: 1, borderColor: colors.border }}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, flexShrink: 1 }}>
          {position ? <Chip theme={theme} label={position} /> : <Text style={{ color: colors.foregroundMuted, fontSize: 13 }}>일반</Text>}
          {isDeletedLine(draft.position) ? <Badge theme={theme} label="삭제된 줄" tone="danger" /> : null}
        </View>
        {canWrite ? (
          <ActionButton
            theme={theme}
            variant="danger-text"
            label={write.pending ? "삭제 중…" : "삭제"}
            accessibilityLabel="삭제"
            disabled={write.pending || publishing}
            onPress={() => {
              if (write.isBusy() || queryClient.isMutating({ mutationKey: ["gitlab-mr.draftsPublish", cwd, iid] }) > 0) return;
              write.run(undefined);
            }}
          />
        ) : null}
      </View>
      <Markdown>{absolutizeLinks(draft.body, mrWebUrl)}</Markdown>
      {write.lastError ? <Text style={{ color: colors.statusDanger, fontSize: 12 }}>{writeErrorText(write.lastError)}</Text> : null}
    </View>
  );
}
