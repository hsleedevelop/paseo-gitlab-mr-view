import type { PluginTheme } from "@getpaseo/plugin";
import { type PluginWorkspacePanelProps, useAgents } from "@getpaseo/plugin/client";
import { useIsMutating, useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { ActionButton } from "./ui/ActionButton";
import { workspaceLayoutOf } from "./lib/layout-source";
import { type AgentLike, byNewest, defaultModelSelection, isMrAgent, MR_AGENT_PROVIDER } from "./lib/mr-agent";
import { MR_IID_KEY } from "./lib/mr-workspace";
import { type MrRef, useMrWorkspace } from "./lib/use-mr-workspace";

const AGENT_PANEL_ID = "paseo/agent";

type Props = {
  theme: PluginTheme;
  workspaceId: string;
  cwd: string;
  navigation: PluginWorkspacePanelProps["navigation"];
  mr: MrRef;
};

/** Opens this MR's agent in its workspace, creating the workspace and an idle Claude agent when missing. */
export function MrAgentButton({ theme, workspaceId, cwd, navigation, mr }: Props) {
  const ws = useMrWorkspace(workspaceId, cwd, mr);
  const existingWsId = ws.existing?.id ?? "";
  const query = useMemo(
    () => ({ where: (a: AgentLike) => isMrAgent(a, existingWsId, mr.iid), orderBy: byNewest }),
    [existingWsId, mr.iid],
  );
  const existingAgentId = useAgents(query)[0]?.id ?? null;
  const [notice, setNotice] = useState<string | null>(null);

  const show = (wsId: string, agentId: string) => {
    if (navigation) return navigation.openAgent({ agentId });
    try {
      workspaceLayoutOf(wsId)?.open({ panelId: AGENT_PANEL_ID, params: { agentId } });
    } catch {
      // Falls through to the notice below.
    }
    if (wsId !== workspaceId) setNotice(`사이드바에서 '${ws.label}' 워크스페이스를 여세요.`);
  };

  const pending = useIsMutating({ mutationKey: [...ws.mutationKey, "agent"] }) > 0;
  const busy = useIsMutating({ mutationKey: [...ws.mutationKey] }) > 0;
  const open = useMutation({
    mutationKey: [...ws.mutationKey, "agent"],
    mutationFn: async () => {
      setNotice(null);
      const target = await ws.ensure();
      if (target.backfillFailed) setNotice("워크스페이스에 MR 정보를 기록하지 못했습니다");
      if (existingAgentId && target.id === existingWsId) return show(target.id, existingAgentId);
      const { models, error } = await ws.paseo.providers.listModels(MR_AGENT_PROVIDER);
      const provider = defaultModelSelection(MR_AGENT_PROVIDER, models);
      if (!provider) throw new Error(error ?? "Claude 모델을 찾지 못했습니다");
      const agent = await ws.paseo.workspaces.ref(target.id).agents.create({
        config: { provider },
        title: ws.label,
        metadata: { [MR_IID_KEY]: mr.iid },
      });
      show(target.id, agent.id);
    },
  });

  const { colors } = theme;
  const error = open.error ? (open.error instanceof Error ? open.error.message : String(open.error)) : null;
  return (
    <View style={{ gap: 4, alignItems: "flex-start" }}>
      <ActionButton
        theme={theme}
        variant="secondary"
        label={pending ? "agent 준비 중…" : "agent 열기"}
        accessibilityLabel="agent 열기"
        disabled={busy || !ws.projectId}
        onPress={() => open.mutate()}
      />
      {notice ? <Text style={{ color: colors.foregroundMuted, fontSize: 12 }}>{notice}</Text> : null}
      {error ? (
        <Text style={{ color: colors.statusDanger, fontSize: 12 }} numberOfLines={2}>
          agent를 열지 못했습니다: {error.replace(/\s+/g, " ").trim()}
        </Text>
      ) : null}
    </View>
  );
}
