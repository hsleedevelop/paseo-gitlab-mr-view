import { usePaseo, useWorkspace, useWorkspaces } from "@getpaseo/plugin/client";
import { useMemo } from "react";
import { MR_IID_KEY, type MrTarget, mrWorkspaceScore, needsIidBackfill, type WorkspaceLike } from "./mr-workspace";

export type MrRef = { iid: number; title: string; sourceBranch: string };
export type EnsuredWorkspace = { id: string; created: boolean; backfillFailed: boolean };

/** The MR's workspace (metadata match first, then branch match) and a way to get or create it. */
export function useMrWorkspace(workspaceId: string, cwd: string, mr: MrRef) {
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
  const label = `!${mr.iid} ${mr.title}`;

  const ensure = async (): Promise<EnsuredWorkspace> => {
    if (existing) {
      let backfillFailed = false;
      if (existingSnapshot && needsIidBackfill(existingSnapshot, mr.iid)) {
        try {
          await paseo.workspaces.ref(existing.id).setMetadata({ [MR_IID_KEY]: mr.iid });
        } catch {
          backfillFailed = true;
        }
      }
      return { id: existing.id, created: false, backfillFailed };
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
    return { id: created.id, created: true, backfillFailed: false };
  };

  // Prefix of every button's mutation key for this MR: `useIsMutating({ mutationKey })` sees them all,
  // so no button starts a second workspace while another is creating one.
  const mutationKey = ["gitlab-mr.workspace", projectId, mr.iid] as const;
  return { paseo, projectId, label, existing, ensure, mutationKey };
}
