import type { PluginTheme } from "@getpaseo/plugin";
import { type PluginWorkspacePanelProps, usePaseo, useWorkspace, useWorkspaces } from "@getpaseo/plugin/client";
import { useIsMutating, useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { ActionButton } from "./ui/ActionButton";
import { openChangesFor, openDiffFor } from "./lib/changes-panel";
import { openMrDetailIn } from "./lib/detail-open";
import { workspaceLayoutOf } from "./lib/layout-source";
import { MR_IID_KEY, type MrTarget, mrWorkspaceScore, needsIidBackfill, type WorkspaceLike } from "./lib/mr-workspace";

type Props = {
  theme: PluginTheme;
  workspaceId: string;
  cwd: string;
  navigation: PluginWorkspacePanelProps["navigation"];
  mr: { iid: number; title: string; sourceBranch: string };
};

export function MrWorkspaceButton({ theme, workspaceId, cwd, navigation, mr }: Props) {
  const paseo = usePaseo();
  const projectId = useWorkspace(workspaceId, (w) => w.projectId) ?? "";
  const target: MrTarget = useMemo(
    () => ({ projectId, iid: mr.iid, sourceBranch: mr.sourceBranch }),
    [projectId, mr.iid, mr.sourceBranch],
  );
  // Same priority as pickMrWorkspace: metadata match first, then branch match.
  const query = useMemo(
    () => ({
      where: (w: WorkspaceLike) => mrWorkspaceScore(w, target) > 0,
      orderBy: (a: WorkspaceLike, b: WorkspaceLike) =>
        mrWorkspaceScore(b, target) - mrWorkspaceScore(a, target),
    }),
    [target],
  );
  const existing = useWorkspaces(query)[0] ?? null;
  const existingSnapshot = useWorkspace(existing?.id ?? "");
  const [notice, setNotice] = useState<string | null>(null);
  const label = `!${mr.iid} ${mr.title}`;

  const showChanges = (id: string) => {
    const changes = openChangesFor(() => workspaceLayoutOf(id));
    let detail = false;
    try {
      const layout = workspaceLayoutOf(id);
      detail = layout !== null && openMrDetailIn(layout, id, mr.iid);
    } catch {
      detail = false;
    }
    if (!changes || !detail) {
      setNotice(
        !changes && !detail
          ? "Changes와 MR 탭을 열지 못했습니다. 워크스페이스에서 직접 여세요"
          : !changes
            ? "Changes를 열지 못했습니다. 워크스페이스의 Changes 탭을 여세요"
            : "MR 탭을 열지 못했습니다. 워크스페이스의 MR 목록에서 여세요",
      );
    }
  };

  const go = (id: string) => {
    showChanges(id);
    if (navigation) navigation.openWorkspace({ workspaceId: id });
    else setNotice(`사이드바에서 '${label}' 워크스페이스를 여세요.`);
  };

  // Keyed so a remounted button (e.g. the tab revealed again mid-create) still sees the pending create.
  const mutationKey = ["gitlab-mr.workspace", projectId, mr.iid];
  const pending = useIsMutating({ mutationKey }) > 0;
  const open = useMutation({
    mutationKey,
    mutationFn: async () => {
      setNotice(null);
      if (existing) {
        if (existingSnapshot && needsIidBackfill(existingSnapshot, mr.iid)) {
          try {
            await paseo.workspaces.ref(existing.id).setMetadata({ [MR_IID_KEY]: mr.iid });
          } catch {
            setNotice("워크스페이스에 MR 정보를 기록하지 못했습니다");
          }
        }
        if (existing.id === workspaceId) {
          // Already here: the MR tab is on screen, so show the diff itself beside the Changes tree.
          const changes = openChangesFor(() => workspaceLayoutOf(workspaceId));
          if (!openDiffFor(() => workspaceLayoutOf(workspaceId))) {
            setNotice("Diff를 열지 못했습니다. Changes에서 파일을 여세요");
          } else if (!changes) {
            setNotice("Changes를 열지 못했습니다. 워크스페이스의 Changes 탭을 여세요");
          }
          return;
        }
        return go(existing.id);
      }
      const created = await paseo.workspaces.create({
        source: {
          kind: "worktree",
          cwd,
          projectId,
          action: "checkout",
          checkoutSource: { kind: "change_request", forge: "gitlab", number: mr.iid },
        },
        title: label,
        metadata: { [MR_IID_KEY]: mr.iid },
      });
      go(created.id);
    },
  });

  const { colors } = theme;
  const error = open.error ? (open.error instanceof Error ? open.error.message : String(open.error)) : null;
  return (
    <View style={{ gap: 4, alignItems: "flex-start" }}>
      <ActionButton
        theme={theme}
        variant="primary"
        label={pending ? "워크스페이스 준비 중…" : "변경사항 보기"}
        accessibilityLabel="변경사항 보기"
        disabled={pending || !projectId}
        onPress={() => open.mutate()}
      />
      {notice ? <Text style={{ color: colors.foregroundMuted, fontSize: 12 }}>{notice}</Text> : null}
      {error ? (
        <Text style={{ color: colors.statusDanger, fontSize: 12 }} numberOfLines={2}>
          워크스페이스를 열지 못했습니다: {error.replace(/\s+/g, " ").trim()}
        </Text>
      ) : null}
    </View>
  );
}
