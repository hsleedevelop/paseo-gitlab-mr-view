import type { AgentToolDefinition, PluginHookContext, PluginHookPayload, PluginHookResult } from "@getpaseo/plugin/server";
import type { PaseoApi } from "@getpaseo/client";

const MR_IID_KEY = "gitlab-mr.iid";
export const HOOK_TIMEOUT_MS = 5000;

export async function readIidFromMetadata(workspaceId: string, paseo: PaseoApi): Promise<number | null> {
  const ws = await paseo.workspaces.ref(workspaceId).refresh();
  const v = ws?.metadata?.[MR_IID_KEY];
  return typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null;
}

export function createAgentToolHook(deps: {
  readIid(workspaceId: string, paseo: PaseoApi): Promise<number | null>;
  makeTool(iid: number): AgentToolDefinition;
  timeoutMs: number;
}) {
  return async (
    { request }: PluginHookPayload<"agent.open.before">,
    { paseo }: PluginHookContext,
  ): Promise<PluginHookResult<"agent.open.before">> => {
    if (request.workspaceId === null) return request;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const iid = await Promise.race([
        deps.readIid(request.workspaceId, paseo),
        new Promise<null>((resolve) => {
          timer = setTimeout(() => resolve(null), deps.timeoutMs);
        }),
      ]);
      if (iid === null) return request;
      return { ...request, tools: [...request.tools, deps.makeTool(iid)] };
    } catch {
      return request;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  };
}
