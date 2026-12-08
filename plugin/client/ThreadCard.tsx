import type { PluginTheme } from "@getpaseo/plugin";
import { useRpc } from "@getpaseo/plugin/client";
import { ExternalLink, Markdown, TextInput } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { mrReplyRpc, mrResolveRpc, type Thread } from "../shared/contracts";
import { isDeletedLine, positionText } from "./lib/position-label";
import { ActionButton } from "./ui/ActionButton";
import { Badge } from "./ui/Badge";
import { Chip } from "./ui/Chip";
import { Panel } from "./ui/Panel";
import { writeErrorText } from "./lib/write-error";
import { draftKey, draftStore, useDraft } from "./lib/draft-store";
import { absolutizeLinks } from "./lib/links";
import { useReviewWrite } from "./lib/review-write";
import { relativeTime } from "./lib/time";

type Props = {
  theme: PluginTheme;
  tabId: string;
  cwd: string;
  iid: number;
  mrWebUrl: string;
  thread: Thread;
  canWrite: boolean;
};

export function ThreadCard({ theme, tabId, cwd, iid, mrWebUrl, thread, canWrite }: Props) {
  const { colors } = theme;
  const reply = useRpc(mrReplyRpc);
  const resolve = useRpc(mrResolveRpc);
  const key = draftKey(tabId, thread.id);
  const [draft, setDraft] = useDraft(key);
  const [open, setOpen] = useState(draft !== "");
  const [linkError, setLinkError] = useState<string | null>(null);
  const replyWrite = useReviewWrite({
    mutationKey: ["gitlab-mr.reply", cwd, iid, thread.id],
    call: (body: string) => reply({ cwd, iid, discussionId: thread.id, body }),
    draft: key,
    postedText: (body: string) => body,
    successMessage: "답글을 등록했습니다",
    cwd,
    iid,
  });
  const resolveWrite = useReviewWrite({
    mutationKey: ["gitlab-mr.resolve", cwd, iid, thread.id],
    call: (resolved: boolean) => resolve({ cwd, iid, discussionId: thread.id, resolved }),
    successMessage: "스레드 상태를 바꿨습니다",
    cwd,
    iid,
  });

  const muted = { color: colors.foregroundMuted, fontSize: 13 };
  const first = thread.notes[0];
  const now = new Date();
  const action = (label: string, onPress: () => void, disabled = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}>
      <Text style={{ color: disabled ? colors.foregroundMuted : colors.accent, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
  const submitReply = () => {
    if (replyWrite.isBusy()) return;
    const body = draftStore.get(key);
    if (body.trim() === "") return;
    replyWrite.run(body);
  };
  const toggleResolve = () => {
    if (resolveWrite.isBusy()) return;
    resolveWrite.run(!thread.resolved);
  };
  const writeError = replyWrite.lastError ?? resolveWrite.lastError;

  const position = positionText(thread.position);
  const divider = { borderTopWidth: 1, borderColor: colors.border };

  return (
    <View style={{ opacity: thread.resolved ? 0.6 : 1 }}>
      <Panel theme={theme} padding={0} gap={0}>
        <View
          style={{
            backgroundColor: colors.surface2,
            paddingHorizontal: 12,
            paddingVertical: 8,
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, flexShrink: 1 }}>
            {position ? <Chip theme={theme} label={position} /> : <Text style={muted}>일반 코멘트</Text>}
            {isDeletedLine(thread.position) ? <Badge theme={theme} label="삭제된 줄" tone="danger" /> : null}
            {thread.resolved ? <Badge theme={theme} label="해결됨" tone="success" /> : null}
          </View>
          {first ? (
            <Text style={muted}>
              {first.authorName} · {relativeTime(first.createdAt, now)}
            </Text>
          ) : null}
        </View>
        {thread.notes.map((note, index) => (
          <View
            key={note.id}
            style={{ gap: 2, paddingVertical: 10, paddingRight: 12, paddingLeft: index === 0 ? 12 : 28, ...(index === 0 ? {} : divider) }}
          >
            {index === 0 ? null : (
              <Text style={muted}>
                {note.authorName} · {relativeTime(note.createdAt, now)}
              </Text>
            )}
            <Markdown>{absolutizeLinks(note.body, mrWebUrl)}</Markdown>
          </View>
        ))}
        <View style={{ ...divider, paddingHorizontal: 12, paddingVertical: 8, gap: 8 }}>
          <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
            {canWrite ? action("답글", () => setOpen((v) => !v)) : null}
            {canWrite && thread.resolvable
              ? action(
                  resolveWrite.pending ? "처리 중…" : thread.resolved ? "Unresolve" : "Resolve",
                  toggleResolve,
                  resolveWrite.pending,
                )
              : null}
            {thread.kind === "inline" ? (
              <ExternalLink
                href={thread.webUrl}
                accessibilityLabel="웹에서 보기"
                onError={(error) => setLinkError(`링크를 열지 못했습니다: ${error instanceof Error ? error.message : String(error)}`)}
              >
                웹에서 보기
              </ExternalLink>
            ) : null}
          </View>
          {canWrite && open ? (
            <View style={{ gap: 8 }}>
              <TextInput
                multiline
                value={draft}
                onChangeText={setDraft}
                placeholder="답글 입력…"
                placeholderTextColor={colors.foregroundMuted}
                style={{ color: colors.foreground, backgroundColor: colors.surface0, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 8, minHeight: 60 }}
              />
              <View style={{ flexDirection: "row" }}>
                <ActionButton
                  theme={theme}
                  variant="primary"
                  label={replyWrite.pending ? "게시 중…" : "답글 등록"}
                  accessibilityLabel="답글 등록"
                  disabled={replyWrite.pending || draft.trim() === ""}
                  onPress={submitReply}
                />
              </View>
            </View>
          ) : null}
          {writeError ? <Text style={{ color: colors.statusDanger, fontSize: 12 }}>{writeErrorText(writeError)}</Text> : null}
          {linkError ? <Text style={{ color: colors.statusDanger, fontSize: 12 }}>{linkError}</Text> : null}
        </View>
      </Panel>
    </View>
  );
}
