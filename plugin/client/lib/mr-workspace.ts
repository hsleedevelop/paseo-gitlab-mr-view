import type { PluginWorkspaceSnapshot } from "@getpaseo/plugin";

export const MR_IID_KEY = "gitlab-mr.iid";

export type WorkspaceLike = Pick<PluginWorkspaceSnapshot, "id" | "projectId" | "branch" | "archivingAt" | "metadata">;
export type MrTarget = { projectId: string; iid: number; sourceBranch: string };
export type MrWorkspacePick = { kind: "current" } | { kind: "existing"; id: string } | { kind: "none" };

/** 2: created for this MR (metadata), 1: on the MR's source branch, 0: not this MR's workspace. */
export function mrWorkspaceScore(w: WorkspaceLike, t: MrTarget): 0 | 1 | 2 {
  if (w.projectId !== t.projectId || w.archivingAt !== null) return 0;
  if (w.metadata[MR_IID_KEY] === t.iid) return 2;
  if (w.branch === t.sourceBranch) return 1;
  return 0;
}

/** True when the workspace is not yet recorded as this MR's (no metadata, or another iid). */
export function needsIidBackfill(w: WorkspaceLike, iid: number): boolean {
  return w.metadata[MR_IID_KEY] !== iid;
}

export function pickMrWorkspace(ws: readonly WorkspaceLike[], t: MrTarget, currentId: string): MrWorkspacePick {
  let best: WorkspaceLike | null = null;
  let bestScore = 0;
  for (const w of ws) {
    const score = mrWorkspaceScore(w, t);
    if (score > bestScore) {
      best = w;
      bestScore = score;
    }
  }
  if (!best) return { kind: "none" };
  return best.id === currentId ? { kind: "current" } : { kind: "existing", id: best.id };
}
