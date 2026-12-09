import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import { MR_IID_KEY } from "./mr-workspace";

export const MR_AGENT_PROVIDER = "claude";

export type AgentLike = Pick<PluginAgentSnapshot, "id" | "workspaceId" | "status" | "background" | "createdAt" | "metadata">;
export type ModelLike = { id: string; isDefault?: boolean; isSelectable?: boolean };

/** An agent this plugin opened for the MR in that workspace, still usable. */
export function isMrAgent(a: AgentLike, workspaceId: string, iid: number): boolean {
  return a.workspaceId === workspaceId && !a.background && a.status !== "closed" && a.metadata[MR_IID_KEY] === iid;
}

/** Newest first. */
export function byNewest(a: AgentLike, b: AgentLike): number {
  return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;
}

/** `provider/model` for the provider's default model, else its first selectable one. */
export function defaultModelSelection(provider: string, models: readonly ModelLike[] | undefined): string | null {
  const usable = (models ?? []).filter((m) => m.isSelectable !== false);
  const model = usable.find((m) => m.isDefault) ?? usable[0];
  return model ? `${provider}/${model.id}` : null;
}
