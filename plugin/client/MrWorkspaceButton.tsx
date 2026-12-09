import type { PluginTheme } from "@getpaseo/plugin";
import type { PluginWorkspacePanelProps } from "@getpaseo/plugin/client";
import { useIsMutating, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Text, View } from "react-native";
import { ActionButton } from "./ui/ActionButton";
import { openChangesFor, openDiffFor } from "./lib/changes-panel";
import { openMrDetailIn } from "./lib/detail-open";
import { workspaceLayoutOf } from "./lib/layout-source";
import { useMrWorkspace } from "./lib/use-mr-workspace";

type Props = {
  theme: PluginTheme;
  workspaceId: string;
  cwd: string;
  navigation: PluginWorkspacePanelProps["navigation"];
  mr: { iid: number; title: string; sourceBranch: string };
};

export function MrWorkspaceButton({ theme, workspaceId, cwd, navigation, mr }: Props) {
  const ws = useMrWorkspace(workspaceId, cwd, mr);
  const { label } = ws;
  const [notice, setNotice] = useState<string | null>(null);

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
  const pending = useIsMutating({ mutationKey: [...ws.mutationKey, "changes"] }) > 0;
  const busy = useIsMutating({ mutationKey: [...ws.mutationKey] }) > 0;
  const open = useMutation({
    mutationKey: [...ws.mutationKey, "changes"],
    mutationFn: async () => {
      setNotice(null);
      const target = await ws.ensure();
      if (target.backfillFailed) setNotice("워크스페이스에 MR 정보를 기록하지 못했습니다");
      if (target.id === workspaceId) {
        // Already here: the MR tab is on screen, so show the diff itself beside the Changes tree.
        const changes = openChangesFor(() => workspaceLayoutOf(workspaceId));
        if (!openDiffFor(() => workspaceLayoutOf(workspaceId))) {
          setNotice("Diff를 열지 못했습니다. Changes에서 파일을 여세요");
        } else if (!changes) {
          setNotice("Changes를 열지 못했습니다. 워크스페이스의 Changes 탭을 여세요");
        }
        return;
      }
      go(target.id);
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
        disabled={busy || !ws.projectId}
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
