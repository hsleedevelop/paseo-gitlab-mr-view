import type { PluginClientContext } from "@getpaseo/plugin/client";

type LayoutOf = PluginClientContext["workspaceLayout"];

/**
 * Hooks can't run inside a mutation, and the SDK exports no hook for another workspace's handle by id
 * at call time, so the client context's `workspaceLayout` is kept here when the plugin starts.
 */
let layoutOf: LayoutOf | null = null;

export function setLayoutSource(source: LayoutOf | null) {
  layoutOf = source;
}

export function workspaceLayoutOf(workspaceId: string): ReturnType<LayoutOf> | null {
  return layoutOf ? layoutOf(workspaceId) : null;
}
