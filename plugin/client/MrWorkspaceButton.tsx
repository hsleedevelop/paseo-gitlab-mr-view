import type { PluginTheme } from "@getpaseo/plugin";
import { type PluginWorkspacePanelProps, usePaseo, useWorkspace, useWorkspaces } from "@getpaseo/plugin/client";
import { useIsMutating, useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { MR_IID_KEY, type MrTarget, mrWorkspaceScore, type WorkspaceLike } from "./lib/mr-workspace";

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
  const [notice, setNotice] = useState<string | null>(null);
  const label = `!${mr.iid} ${mr.title}`;

  const go = (id: string) => {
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
      if (existing?.id === workspaceId) {
        setNotice("이미 이 MR 브랜치 워크스페이스입니다.");
        return;
      }
      if (existing) return go(existing.id);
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="MR 워크스페이스 열기"
        accessibilityState={{ disabled: pending || !projectId }}
        disabled={pending || !projectId}
        onPress={() => open.mutate()}
      >
        <Text style={{ color: pending ? colors.foregroundMuted : colors.accent }}>
          {pending ? "워크스페이스 준비 중…" : existing && existing.id !== workspaceId ? "MR 워크스페이스로 이동" : "MR 워크스페이스 열기"}
        </Text>
      </Pressable>
      {notice ? <Text style={{ color: colors.foregroundMuted, fontSize: 12 }}>{notice}</Text> : null}
      {error ? (
        <Text style={{ color: colors.statusDanger, fontSize: 12 }} numberOfLines={2}>
          워크스페이스를 열지 못했습니다: {error.replace(/\s+/g, " ").trim()}
        </Text>
      ) : null}
    </View>
  );
}
