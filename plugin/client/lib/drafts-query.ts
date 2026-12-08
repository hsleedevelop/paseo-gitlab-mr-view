import { useRpc } from "@getpaseo/plugin/client";
import { useQuery } from "@tanstack/react-query";
import { mrDraftsRpc } from "../../shared/contracts";

export const draftsKey = (cwd: string, iid: number) => ["mr.drafts", cwd, iid] as const;

export function useDrafts(cwd: string, iid: number, revision: number | undefined) {
  const drafts = useRpc(mrDraftsRpc);
  return useQuery({
    queryKey: [...draftsKey(cwd, iid), revision],
    queryFn: () => drafts({ cwd, iid }),
    enabled: iid > 0 && cwd !== "",
  });
}
